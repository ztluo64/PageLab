"""PageLab REST API."""

from fastapi import FastAPI, HTTPException
from fastapi.responses import Response

from app.core.simulator import (
    simulate,
    compare,
    sensitivity
)

from app.experiments.presets import (
    list_experiments,
    get_experiment
)

from app.schemas.requests import (
    SimulationRequest,
    ComparisonRequest,
    SensitivityRequest,
    ExportRequest
)

from app.services.exporter import (
    export_json,
    export_csv
)


app = FastAPI(
    title="PageLab API",
    description=(
        "Interactive Page Replacement Laboratory. "
        "Deterministic FIFO, LRU and Clock simulation "
        "with reproducible experiment traces."
    ),
    version="1.0.0"
)


@app.get("/")
def root():
    return {
        "service": "PageLab",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/api/health"
    }


@app.get("/api/health", tags=["System"])
def health():
    return {
        "status": "ok",
        "service": "PageLab",
        "version": "1.0.0",
        "device": "cpu"
    }


@app.get("/api/algorithms", tags=["Algorithms"])
def algorithms():
    return {
        "algorithms": [
            {
                "id": "FIFO",
                "name": "First-In First-Out",
                "name_zh": "先进先出",
                "description": "淘汰最早装入内存的页面。",
                "hit_behavior": "命中时保持队列顺序不变。",
                "state_fields": ["queue"]
            },
            {
                "id": "LRU",
                "name": "Least Recently Used",
                "name_zh": "最近最少使用",
                "description": "淘汰距离最近一次访问最久的页面。",
                "hit_behavior": "命中时更新最近访问时间。",
                "state_fields": ["last_used"]
            },
            {
                "id": "CLOCK",
                "name": "Clock / Second Chance",
                "name_zh": "时钟置换",
                "description": "循环扫描引用位并选择淘汰页面。",
                "hit_behavior": "引用位置为 1，指针保持不变。",
                "state_fields": [
                    "reference_bits",
                    "pointer"
                ],
                "initial_pointer": 0,
                "initial_reference_bit": 0,
                "load_reference_bit": 1
            }
        ],

        "constraints": {
            "min_frames": 2,
            "max_frames": 5,
            "min_references": 1,
            "max_references": 30,
            "min_page_number": 0,
            "max_page_number": 9007199254740991,
            "initial_frames": "empty",
            "frame_index_base": 0,
            "step_index_base": 1
        }
    }


@app.post("/api/simulate", tags=["Simulation"])
def simulate_endpoint(request: SimulationRequest):
    return simulate(
        algorithm=request.algorithm,
        references=request.references,
        frame_count=request.frame_count
    )


@app.post("/api/compare", tags=["Simulation"])
def compare_endpoint(request: ComparisonRequest):
    return {
        "input": request.model_dump(),
        "results": compare(
            references=request.references,
            frame_count=request.frame_count
        )
    }


@app.post("/api/sensitivity", tags=["Simulation"])
def sensitivity_endpoint(request: SensitivityRequest):
    return {
        "input": request.model_dump(),
        "results": sensitivity(
            references=request.references
        )
    }


@app.get("/api/experiments", tags=["Experiments"])
def experiments():
    return {
        "experiments": list_experiments()
    }


@app.get(
    "/api/experiments/{experiment_id}",
    tags=["Experiments"]
)
def experiment_detail(experiment_id: str):
    experiment = get_experiment(experiment_id)

    if experiment is None:
        raise HTTPException(
            status_code=404,
            detail="Experiment not found."
        )

    return experiment


@app.post("/api/export", tags=["Export"])
def export_endpoint(request: ExportRequest):

    result = simulate(
        algorithm=request.algorithm,
        references=request.references,
        frame_count=request.frame_count
    )

    filename = (
        f"pagelab_{request.algorithm.lower()}"
        f"_{request.frame_count}frames"
    )

    if request.format == "csv":
        content = export_csv(result)
        media_type = "text/csv"
    else:
        content = export_json(result)
        media_type = "application/json"

    return Response(
        content=content.encode("utf-8"),
        media_type=media_type,
        headers={
            "Content-Disposition": (
                f'attachment; filename="{filename}.{request.format}"'
            )
        }
    )
