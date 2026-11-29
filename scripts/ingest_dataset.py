import argparse
import os
import random
import shutil
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

import psycopg2
from PIL import Image
from psycopg2.extras import execute_values

VALID_CODES = {"D00", "D10", "D20", "D40"}
YOLO_CLASS_MAP = {0: "D00", 1: "D10", 2: "D20", 3: "D40"}

CORRIDORS = [
    ("Bull Temple Road, Basavanagudi", 12.9410, 77.5655),
    ("DVG Road, Basavanagudi", 12.9428, 77.5681),
    ("Jayanagar 4th Block Main Road", 12.9299, 77.5838),
    ("100 Feet Road, Indiranagar", 12.9719, 77.6412),
    ("80 Feet Road, Koramangala", 12.9352, 77.6245),
    ("Sampige Road, Malleswaram", 13.0031, 77.5643),
    ("Bannerghatta Main Road", 12.8996, 77.5997),
    ("Outer Ring Road, Bellandur", 12.9279, 77.6762),
]

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}


def parse_voc_xml(xml_path):
    detections = []
    tree = ET.parse(xml_path)
    root = tree.getroot()
    for obj in root.findall("object"):
        name = obj.findtext("name", "").strip()
        if name not in VALID_CODES:
            continue
        box = obj.find("bndbox")
        if box is None:
            continue
        x1 = float(box.findtext("xmin", "0"))
        y1 = float(box.findtext("ymin", "0"))
        x2 = float(box.findtext("xmax", "0"))
        y2 = float(box.findtext("ymax", "0"))
        if x2 > x1 and y2 > y1:
            detections.append((name, x1, y1, x2, y2))
    return detections


def parse_yolo_txt(txt_path, width, height):
    detections = []
    with open(txt_path, "r", encoding="utf-8") as f:
        for line in f:
            parts = line.strip().split()
            if len(parts) < 5:
                continue
            cls_id = int(float(parts[0]))
            code = YOLO_CLASS_MAP.get(cls_id)
            if not code:
                continue
            xc, yc, bw, bh = map(float, parts[1:5])
            x1 = max(0.0, (xc - bw / 2.0) * width)
            y1 = max(0.0, (yc - bh / 2.0) * height)
            x2 = min(float(width), (xc + bw / 2.0) * width)
            y2 = min(float(height), (yc + bh / 2.0) * height)
            if x2 > x1 and y2 > y1:
                detections.append((code, round(x1, 2), round(y1, 2), round(x2, 2), round(y2, 2)))
    return detections


def index_annotations(dataset_dir):
    xml_map = {}
    txt_map = {}
    for path in Path(dataset_dir).rglob("*"):
        if not path.is_file():
            continue
        suffix = path.suffix.lower()
        if suffix == ".xml":
            xml_map[path.stem] = path
        elif suffix == ".txt" and path.stem.lower() not in {"classes", "readme"}:
            txt_map[path.stem] = path
    return xml_map, txt_map


def collect_samples(dataset_dir, limit):
    xml_map, txt_map = index_annotations(dataset_dir)
    image_paths = [
        p for p in Path(dataset_dir).rglob("*")
        if p.is_file() and p.suffix.lower() in IMAGE_EXTENSIONS
    ]
    random.shuffle(image_paths)

    samples = []
    for img_path in image_paths:
        if len(samples) >= limit:
            break
        stem = img_path.stem
        xml_path = xml_map.get(stem)
        txt_path = txt_map.get(stem)
        if not xml_path and not txt_path:
            continue

        try:
            with Image.open(img_path) as im:
                width, height = im.size
        except Exception:
            continue

        if xml_path:
            dets = parse_voc_xml(xml_path)
        else:
            dets = parse_yolo_txt(txt_path, width, height)

        if not dets:
            continue

        samples.append((img_path, width, height, dets))

    return samples


def ingest(dataset_dir, storage_dir, dsn, limit, source_name, duplicate_ratio):
    random.seed(42)
    storage_path = Path(storage_dir)
    storage_path.mkdir(parents=True, exist_ok=True)

    samples = collect_samples(dataset_dir, limit)
    if not samples:
        raise RuntimeError(f"No matching labeled images found in {dataset_dir}")

    report_rows = []
    detection_rows = []
    placed_points = []
    now = datetime.now(timezone.utc)

    for idx, (img_path, width, height, dets) in enumerate(samples):
        report_id = str(uuid.uuid4())
        filename = f"{source_name}_{idx:05d}{img_path.suffix.lower()}"
        dest_file = storage_path / filename
        shutil.copy2(img_path, dest_file)

        if placed_points and random.random() < duplicate_ratio:
            base_label, base_lat, base_lon = random.choice(placed_points)
            lat = round(base_lat + random.uniform(-0.00012, 0.00012), 6)
            lon = round(base_lon + random.uniform(-0.00012, 0.00012), 6)
            address_label = base_label
        else:
            address_label, c_lat, c_lon = random.choice(CORRIDORS)
            lat = round(c_lat + random.uniform(-0.0075, 0.0075), 6)
            lon = round(c_lon + random.uniform(-0.0075, 0.0075), 6)
            placed_points.append((address_label, lat, lon))

        verification_status = random.choices(
            ["confirmed", "pending", "rejected"], weights=[0.80, 0.15, 0.05]
        )[0]
        report_status = random.choices(
            ["open", "in_review", "resolved"], weights=[0.65, 0.20, 0.15]
        )[0]
        created_at = now - timedelta(days=random.randint(0, 30), minutes=random.randint(0, 1440))
        gps_accuracy = round(random.uniform(3.5, 14.0), 1)
        image_url = f"/uploads/raw/{filename}"

        report_rows.append((
            report_id,
            image_url,
            None,
            lat,
            lon,
            gps_accuracy,
            address_label,
            verification_status,
            report_status,
            None,
            source_name,
            width,
            height,
            created_at,
        ))

        for code, x1, y1, x2, y2 in dets:
            confidence = round(random.uniform(0.68, 0.96), 2)
            detection_rows.append((
                str(uuid.uuid4()),
                report_id,
                code,
                confidence,
                x1,
                y1,
                x2,
                y2,
                verification_status != "rejected",
            ))

    conn = psycopg2.connect(dsn)
    try:
        with conn:
            with conn.cursor() as cur:
                execute_values(
                    cur,
                    """
                    INSERT INTO reports (
                        report_id, image_url, annotated_image_url, latitude, longitude,
                        gps_accuracy_m, address_label, verification_status, report_status,
                        user_notes, dataset_source, image_width, image_height, created_at
                    ) VALUES %s
                    """,
                    report_rows,
                    page_size=250,
                )
                execute_values(
                    cur,
                    """
                    INSERT INTO detections (
                        detection_id, report_id, damage_code, confidence,
                        bbox_x1, bbox_y1, bbox_x2, bbox_y2, user_confirmed
                    ) VALUES %s
                    """,
                    detection_rows,
                    page_size=500,
                )
    finally:
        conn.close()

    print(f"Inserted {len(report_rows)} reports and {len(detection_rows)} detections from {dataset_dir}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--dataset-dir", required=True)
    parser.add_argument("--storage-dir", default="storage/uploads/raw")
    parser.add_argument("--dsn", default=os.environ.get("DATABASE_URL", "dbname=roadvision"))
    parser.add_argument("--limit", type=int, default=500)
    parser.add_argument("--source", default="rdd2022_india")
    parser.add_argument("--duplicate-ratio", type=float, default=0.10)
    args = parser.parse_args()

    ingest(
        args.dataset_dir,
        args.storage_dir,
        args.dsn,
        args.limit,
        args.source,
        args.duplicate_ratio,
    )
