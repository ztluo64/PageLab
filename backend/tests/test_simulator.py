import random

import pytest

from app.core.simulator import (
    simulate,
    compare,
    sensitivity
)


ALGORITHMS = ["FIFO", "LRU", "CLOCK"]

BELADY = [
    1, 2, 3, 4, 1, 2,
    5, 1, 2, 3, 4, 5
]


@pytest.mark.parametrize("algorithm", ALGORITHMS)
def test_single_page(algorithm):
    result = simulate(
        algorithm,
        [1, 1, 1, 1],
        3
    )

    summary = result["summary"]

    assert summary["total_faults"] == 1
    assert summary["total_hits"] == 3
    assert summary["total_replacements"] == 0


@pytest.mark.parametrize("algorithm", ALGORITHMS)
def test_all_distinct_pages(algorithm):
    result = simulate(
        algorithm,
        [1, 2, 3, 4, 5],
        3
    )

    assert result["summary"]["total_faults"] == 5
    assert result["summary"]["total_replacements"] == 2


@pytest.mark.parametrize("algorithm", ALGORITHMS)
def test_page_zero(algorithm):
    result = simulate(
        algorithm,
        [0, 1, 0, 2],
        2
    )

    assert result["summary"]["total_faults"] == 3
    assert result["summary"]["total_hits"] == 1


def test_fifo_hit_does_not_refresh():
    result = simulate(
        "FIFO",
        [1, 2, 3, 1, 4],
        3
    )

    last = result["steps"][-1]

    assert last["evicted_page"] == 1
    assert last["frames_after"] == [4, 2, 3]


def test_lru_hit_refreshes_timestamp():
    result = simulate(
        "LRU",
        [1, 2, 3, 1, 4],
        3
    )

    last = result["steps"][-1]

    assert last["evicted_page"] == 2
    assert last["frames_after"] == [1, 4, 3]


def test_clock_second_chance():
    result = simulate(
        "CLOCK",
        [1, 2, 3, 4],
        3
    )

    last = result["steps"][-1]

    assert last["evicted_page"] == 1
    assert last["frames_after"] == [4, 2, 3]

    assert [
        event["frame"]
        for event in last["clock_scan"]
    ] == [0, 1, 2, 0]

    assert last["policy_state_after"] == {
        "reference_bits": [1, 0, 0],
        "pointer": 1
    }


def test_clock_hit_does_not_move_pointer():
    result = simulate(
        "CLOCK",
        [1, 2, 1],
        3
    )

    last = result["steps"][-1]

    assert last["hit"]
    assert last["policy_state_after"]["pointer"] == 2
    assert last["clock_scan"] == []


@pytest.mark.parametrize(
    "algorithm,expected",
    [
        ("FIFO", [12, 9, 10, 5]),
        ("LRU", [12, 10, 8, 5]),
        ("CLOCK", [12, 9, 10, 5])
    ]
)
def test_belady_reference(algorithm, expected):
    actual = [
        simulate(
            algorithm,
            BELADY,
            n
        )["summary"]["total_faults"]
        for n in range(2, 6)
    ]

    assert actual == expected


@pytest.mark.parametrize(
    "algorithm,references,frames",
    [
        ("UNKNOWN", [1], 3),
        ("FIFO", [], 3),
        ("FIFO", [-1], 3),
        ("FIFO", [1.5], 3),
        ("FIFO", [True], 3),
        ("FIFO", [1], 1),
        ("FIFO", [1], 6),
        ("FIFO", [1], 2.5),
        ("FIFO", [1], True),
        ("FIFO", [1] * 31, 3)
    ]
)
def test_invalid_inputs(
    algorithm,
    references,
    frames
):
    with pytest.raises(ValueError):
        simulate(
            algorithm,
            references,
            frames
        )


@pytest.mark.parametrize("algorithm", ALGORITHMS)
def test_trace_invariants(algorithm):
    rng = random.Random(777)

    for frame_count in range(2, 6):
        for _ in range(50):

            references = [
                rng.randrange(8)
                for _ in range(30)
            ]

            result = simulate(
                algorithm,
                references,
                frame_count
            )

            previous = [None] * frame_count
            hits = 0
            faults = 0

            for s in result["steps"]:
                assert s["frames_before"] == previous

                after = s["frames_after"]
                target = s["target_frame"]

                assert len(after) == frame_count
                assert after[target] == s["page"]

                pages = [
                    p for p in after
                    if p is not None
                ]

                assert len(pages) == len(set(pages))

                assert s["hit"] == (
                    s["page"] in previous
                )

                assert s["hit"] != s["fault"]

                if s["hit"]:
                    hits += 1
                    assert previous == after
                    assert s["evicted_page"] is None
                else:
                    faults += 1
                    assert s["evicted_page"] == previous[target]

                    for i in range(frame_count):
                        if i != target:
                            assert previous[i] == after[i]

                assert s["cumulative_hits"] == hits
                assert s["cumulative_faults"] == faults

                previous = after

            assert hits + faults == len(references)
            assert hits == result["summary"]["total_hits"]
            assert faults == result["summary"]["total_faults"]


def test_comparison():
    results = compare(BELADY, 3)

    assert set(results) == set(ALGORITHMS)
    assert results["FIFO"]["summary"]["total_faults"] == 9
    assert results["LRU"]["summary"]["total_faults"] == 10


def test_sensitivity():
    results = sensitivity(BELADY)

    assert [
        r["frame_count"] for r in results
    ] == [2, 3, 4, 5]

    assert (
        results[1]["algorithms"]["FIFO"]["total_faults"]
        <
        results[2]["algorithms"]["FIFO"]["total_faults"]
    )


def test_deterministic_replay():
    for algorithm in ALGORITHMS:
        first = simulate(algorithm, BELADY, 3)
        second = simulate(algorithm, BELADY, 3)

        assert first == second
