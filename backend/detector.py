import logging
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from threading import Lock

from PIL import Image, ImageOps, UnidentifiedImageError

from .models import DAMAGE_NAMES

logger = logging.getLogger(__name__)
model_lock = Lock()
CLASS_CODES = {
    "longitudinal_crack": "D00",
    "transverse_crack": "D10",
    "alligator_crack": "D20",
    "pothole": "D40",
}
IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_IMAGE_PIXELS = 24_000_000


class InvalidImage(ValueError):
    pass


class ModelUnavailable(RuntimeError):
    pass


def decode_image(content: bytes) -> Image.Image:
    try:
        with Image.open(BytesIO(content)) as source:
            if source.format not in IMAGE_FORMATS:
                raise InvalidImage("Upload a JPEG, PNG, or WebP image")
            if source.width * source.height > MAX_IMAGE_PIXELS:
                raise InvalidImage("Image exceeds 24 megapixels")
            return ImageOps.exif_transpose(source).convert("RGB")
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError) as exc:
        raise InvalidImage("Could not read the image") from exc


@lru_cache(maxsize=1)
def load_model(weights: Path):
    if not weights.is_file():
        raise ModelUnavailable("Road-damage model weights are missing")
    try:
        from ultralytics import YOLO

        model = YOLO(str(weights), task="detect")
    except Exception as exc:
        logger.exception("Could not load the RoadVision model")
        raise ModelUnavailable("Could not load the road-damage model") from exc
    if set(model.names.values()) != set(CLASS_CODES):
        raise ModelUnavailable("Expected the repository's four-class RoadVision model")
    return model


def detect(image: Image.Image, weights: Path) -> list[dict]:
    with model_lock:
        model = load_model(weights)
        result = model.predict(image, device="cpu", verbose=False)[0]
        if result.boxes is None:
            return []
        boxes = result.boxes.xyxyn.tolist()
        classes = result.boxes.cls.tolist()
        scores = result.boxes.conf.tolist()

    detections = []
    for box, class_index, confidence in zip(boxes, classes, scores, strict=True):
        x1, y1, x2, y2 = (max(0.0, min(1.0, coordinate)) for coordinate in box)
        if x2 - x1 < 1e-7 or y2 - y1 < 1e-7:
            continue
        code = CLASS_CODES[result.names[int(class_index)]]
        detections.append({
            "id": f"box_{len(detections) + 1}",
            "class_code": code,
            "class_name": DAMAGE_NAMES[code],
            "confidence": confidence,
            "bbox": [x1, y1, x2, y2],
        })
    return detections
