"""Validated API request models."""

from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field
)


Algorithm = Literal["FIFO", "LRU", "CLOCK"]

PageNumber = Annotated[
    int,
    Field(strict=True, ge=0, le=9007199254740991)
]

FrameCount = Annotated[
    int,
    Field(strict=True, ge=2, le=5)
]

ReferenceString = Annotated[
    list[PageNumber],
    Field(min_length=1, max_length=30)
]


class StrictRequest(BaseModel):
    model_config = ConfigDict(
        strict=True,
        extra="forbid"
    )


class SimulationRequest(StrictRequest):
    algorithm: Algorithm
    references: ReferenceString
    frame_count: FrameCount


class ComparisonRequest(StrictRequest):
    references: ReferenceString
    frame_count: FrameCount


class SensitivityRequest(StrictRequest):
    references: ReferenceString


class ExportRequest(SimulationRequest):
    format: Literal["json", "csv"] = "json"
