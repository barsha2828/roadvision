import logging
import os
from pathlib import Path
from time import perf_counter
from uuid import UUID, uuid4

import psycopg
from fastapi import FastAPI, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image

from . import database, detector
from .models import DamageCode, DuplicateCheck, NewReport, ReportStatus

logger = logging.getLogger(__name__)
ROOT = Path(__file__).resolve().parents[1]
WEIGHTS = Path(os.environ.get("ROADVISION_MODEL_PATH", ROOT / "model/weights/best.pt"))
UPLOADS = Path(os.environ.get("ROADVISION_UPLOAD_DIR", ROOT / "storage/uploads"))
UPLOADS.mkdir(parents=True, exist_ok=True)
origins = os.environ.get(
    "ROADVISION_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)

app = FastAPI(title="RoadVision API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins.split(",") if origin.strip()],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)
app.mount("/uploads", StaticFiles(directory=UPLOADS), name="uploads")


@app.exception_handler(psycopg.Error)
def database_error(request: Request, exc: psycopg.Error):
    logger.error("RoadVision database request failed", exc_info=exc)
    return JSONResponse(status_code=503, content={"detail": "RoadVision database unavailable"})


def report_image_url(report, request: Request):
    path = report["image_url"]
    if path.startswith("/uploads/"):
        report["image_url"] = str(request.url_for("uploads", path=path.removeprefix("/uploads/")))
    return report


@app.get("/api/health")
def health():
    with database.connect() as connection:
        connection.execute("SELECT 1 FROM reports LIMIT 1")
    return {"status": "ok"}


@app.post("/api/detect")
def run_detection(image: UploadFile, request: Request):
    start = perf_counter()
    content = image.file.read(detector.MAX_IMAGE_BYTES + 1)
    if len(content) > detector.MAX_IMAGE_BYTES:
        raise HTTPException(413, "Image exceeds 10 MiB")
    try:
        photo = detector.decode_image(content)
    except detector.InvalidImage as exc:
        raise HTTPException(415, str(exc)) from exc

    try:
        detections = detector.detect(photo, WEIGHTS)
    except detector.ModelUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc

    detection_id = f"det_{uuid4().hex}"
    filename = f"{detection_id}.jpg"
    photo.save(UPLOADS / filename, format="JPEG", quality=92)
    return {
        "detection_id": detection_id,
        "image_width": photo.width,
        "image_height": photo.height,
        "image_url": str(request.url_for("uploads", path=filename)),
        "processing_time_ms": round((perf_counter() - start) * 1000),
        "detections": detections,
    }


@app.post("/api/reports/check-duplicate")
def check_duplicate(payload: DuplicateCheck):
    with database.connect() as connection:
        match = database.nearest_duplicate(
            connection, payload.latitude, payload.longitude, payload.class_codes,
        )
    return {
        "is_potential_duplicate": match is not None,
        "duplicate_of_id": match["id"] if match else None,
        "distance_meters": match["distance_meters"] if match else None,
        "address_label": match["address_label"] if match else None,
    }


@app.post("/api/reports", status_code=201)
def submit_report(payload: NewReport, request: Request):
    filename = f"{payload.detection_id}.jpg"
    try:
        with Image.open(UPLOADS / filename) as image:
            width, height = image.size
    except FileNotFoundError as exc:
        raise HTTPException(404, "Upload and analyse the image before submitting its report") from exc

    # The current frontend sends its browser preview as image_url. Resolve the
    # stored JPEG by detection_id so the report works on other devices.
    with database.connect() as connection:
        report = database.save_report(connection, payload, f"/uploads/{filename}", width, height)
    return report_image_url(report, request)


@app.get("/api/reports")
def get_reports(request: Request, class_code: DamageCode | None = None,
                status: ReportStatus | None = None):
    with database.connect() as connection:
        reports = database.list_reports(connection, class_code, status)
    return {"reports": [report_image_url(report, request) for report in reports]}


@app.delete("/api/reports/{report_id}", status_code=204)
def delete_report(report_id: UUID):
    if os.environ.get("ROADVISION_ENABLE_DELETE", "false").lower() != "true":
        raise HTTPException(403, "Report deletion is disabled")
    with database.connect() as connection:
        if database.delete_report(connection, report_id) is None:
            raise HTTPException(404, "Report not found")
