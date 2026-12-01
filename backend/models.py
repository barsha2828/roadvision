from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, Field, FiniteFloat, field_validator

DamageCode = Literal["D00", "D10", "D20", "D40"]
ReportStatus = Literal["verified", "partially_rejected", "rejected", "pending"]

DAMAGE_NAMES = {
    "D00": "Longitudinal Crack",
    "D10": "Transverse Crack",
    "D20": "Alligator Crack",
    "D40": "Pothole",
}

Latitude = Annotated[FiniteFloat, Field(ge=-90, le=90)]
Longitude = Annotated[FiniteFloat, Field(ge=-180, le=180)]


class DuplicateCheck(BaseModel):
    latitude: Latitude
    longitude: Longitude
    class_codes: list[DamageCode] = Field(default_factory=list, max_length=4)


class ReviewedDetection(BaseModel):
    class_code: DamageCode
    confidence: Annotated[FiniteFloat, Field(ge=0, le=1)]
    bbox: tuple[FiniteFloat, FiniteFloat, FiniteFloat, FiniteFloat]
    verification_status: Literal["confirmed", "rejected"]

    @field_validator("bbox")
    @classmethod
    def validate_box(cls, box):
        x1, y1, x2, y2 = box
        if not (0 <= x1 < x2 <= 1 and 0 <= y1 < y2 <= 1):
            raise ValueError("Use normalized coordinates [x1, y1, x2, y2] with positive area")
        # PostgreSQL stores the coordinates as single-precision floats.
        if x2 - x1 < 1e-7 or y2 - y1 < 1e-7:
            raise ValueError("Bounding box is too small")
        return box


class NewReport(BaseModel):
    detection_id: str = Field(pattern=r"^det_[0-9a-f]{32}$")
    latitude: Latitude
    longitude: Longitude
    address_label: str = Field(default="", max_length=500)
    notes: str = Field(default="", max_length=4000)
    timestamp: AwareDatetime | None = None
    detections: list[ReviewedDetection] = Field(max_length=300)

    @field_validator("address_label", "notes")
    @classmethod
    def validate_text(cls, value):
        if "\x00" in value:
            raise ValueError("Text cannot contain null characters")
        return value
