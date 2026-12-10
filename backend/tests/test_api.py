import asyncio
import csv
import io
import json

import httpx
import pytest

from app.main import app
from app.core.simulator import simulate
from app.experiments.presets import list_experiments


BELADY = [
    1, 2, 3, 4, 1, 2,
    5, 1, 2, 3, 4, 5
]


PAYLOAD = {
    "algorithm": "FIFO",
    "references": BELADY,
    "frame_count": 3
}


def request(method, path, **kwargs):

    async def execute():
        transport = httpx.ASGITransport(app=app)

        async with httpx.AsyncClient(
            transport=transport,
            base_url="http://testserver"
        ) as client:
            return await client.request(
                method,
                path,
                **kwargs
            )

    return asyncio.run(execute())


def test_health():
    response = request("GET", "/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["device"] == "cpu"


def test_algorithms():
    response = request("GET", "/api/algorithms")

    assert response.status_code == 200

    data = response.json()

    assert {
        item["id"]
        for item in data["algorithms"]
    } == {"FIFO", "LRU", "CLOCK"}

    assert data["constraints"]["max_frames"] == 5


@pytest.mark.parametrize(
    "algorithm",
    ["FIFO", "LRU", "CLOCK"]
)
def test_simulation_matches_core(algorithm):
    payload = {
        **PAYLOAD,
        "algorithm": algorithm
    }

    response = request(
        "POST",
        "/api/simulate",
        json=payload
    )

    assert response.status_code == 200

    expected = simulate(
        algorithm,
        BELADY,
        3
    )

    assert response.json() == expected


def test_comparison():
    response = request(
        "POST",
        "/api/compare",
        json={
            "references": BELADY,
            "frame_count": 3
        }
    )

    assert response.status_code == 200

    results = response.json()["results"]

    assert results["FIFO"]["summary"]["total_faults"] == 9
    assert results["LRU"]["summary"]["total_faults"] == 10
    assert results["CLOCK"]["summary"]["total_faults"] == 9


def test_sensitivity():
    response = request(
        "POST",
        "/api/sensitivity",
        json={"references": BELADY}
    )

    assert response.status_code == 200

    results = response.json()["results"]

    assert len(results) == 4

    assert [
        row["algorithms"]["FIFO"]["total_faults"]
        for row in results
    ] == [12, 9, 10, 5]


def test_experiment_list():
    response = request("GET", "/api/experiments")

    assert response.status_code == 200

    experiments = response.json()["experiments"]

    assert len(experiments) == 7

    assert {
        e["id"] for e in experiments
    } == {
        "E01", "E02", "E03", "E04",
        "E05", "E06", "E07"
    }


def test_all_presets_can_run():
    for experiment in list_experiments():
        for algorithm in experiment["algorithms"]:

            response = request(
                "POST",
                "/api/simulate",
                json={
                    "algorithm": algorithm,
                    "references": experiment["references"],
                    "frame_count": experiment["frame_count"]
                }
            )

            assert response.status_code == 200

            assert len(
                response.json()["steps"]
            ) == len(experiment["references"])


def test_presets_are_independent():
    experiments = list_experiments()
    experiments[0]["references"].clear()

    assert list_experiments()[0]["references"]


def test_experiment_detail():
    response = request(
        "GET",
        "/api/experiments/E04"
    )

    assert response.status_code == 200
    assert response.json()["references"] == BELADY


def test_experiment_not_found():
    response = request(
        "GET",
        "/api/experiments/E999"
    )

    assert response.status_code == 404


def test_json_export():
    response = request(
        "POST",
        "/api/export",
        json={
            **PAYLOAD,
            "format": "json"
        }
    )

    assert response.status_code == 200

    assert "attachment" in (
        response.headers["content-disposition"]
    )

    assert json.loads(response.content) == simulate(
        "FIFO",
        BELADY,
        3
    )


def test_csv_export():
    response = request(
        "POST",
        "/api/export",
        json={
            **PAYLOAD,
            "format": "csv"
        }
    )

    assert response.status_code == 200

    content = response.content.decode("utf-8-sig")

    rows = list(csv.DictReader(io.StringIO(content)))

    assert len(rows) == len(BELADY)

    assert int(rows[-1]["cumulative_faults"]) == 9

    expected = simulate("FIFO", BELADY, 3)

    for row, step in zip(rows, expected["steps"]):
        assert int(row["page"]) == step["page"]
        assert row["event"] == step["event"]

        assert json.loads(
            row["frames_after"]
        ) == step["frames_after"]


@pytest.mark.parametrize(
    "changes",
    [
        {"algorithm": "UNKNOWN"},
        {"frame_count": 1},
        {"frame_count": 6},
        {"frame_count": True},
        {"frame_count": "3"},
        {"references": []},
        {"references": [-1]},
        {"references": [1.5]},
        {"references": [True]},
        {"references": ["1"]},
        {"references": [1] * 31},
        {"references": [9007199254740992]},
        {"unexpected_field": 123}
    ]
)
def test_invalid_requests(changes):
    response = request(
        "POST",
        "/api/simulate",
        json={
            **PAYLOAD,
            **changes
        }
    )

    assert response.status_code == 422


def test_invalid_export_format():
    response = request(
        "POST",
        "/api/export",
        json={
            **PAYLOAD,
            "format": "xml"
        }
    )

    assert response.status_code == 422


def test_openapi():
    response = request("GET", "/openapi.json")

    assert response.status_code == 200

    paths = response.json()["paths"]

    assert "/api/simulate" in paths
    assert "/api/compare" in paths
    assert "/api/sensitivity" in paths
    assert "/api/export" in paths
