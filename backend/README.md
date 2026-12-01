# RoadVision backend

FastAPI serves the React app, runs the team's four-class YOLOv8 model on uploaded photos, and stores geotagged reports in the existing PostgreSQL + PostGIS database.

## Set up the database

Run these from the repository root for a fresh local database. Install PostgreSQL 17 or newer with PostGIS and use a current `psql` client (the supplied dump uses `\restrict`). Skip the commands if Aviral's database is already loaded.

```bash
createdb roadvision
psql -X -v ON_ERROR_STOP=1 -d roadvision -f database/schema.sql
psql -X -v ON_ERROR_STOP=1 -d roadvision -f database/migration_dataset_meta.sql
psql -X -v ON_ERROR_STOP=1 -d roadvision -c "ALTER FUNCTION public.sync_report_location_and_timestamp() SET search_path TO pg_catalog, public"
psql -X -v ON_ERROR_STOP=1 -d roadvision -f database/seed_bulk_500.sql
psql -X -v ON_ERROR_STOP=1 -d roadvision -f database/stats_demo.sql
```

The dump clears the session search path. The `ALTER FUNCTION` command keeps the schema's location trigger able to find PostGIS during that import. The seed dump contains 505 report records. Seed image URLs only display photos if the corresponding image files are available under `storage/uploads/raw/`.

## Run the API

From the repository root with Python 3.10 or newer:

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt -r backend/requirements-ml.txt
python -m uvicorn backend.main:app --reload
```

On Windows PowerShell, activate with `.\.venv\Scripts\Activate.ps1` in place of the `source` command. CPU-only Linux installs can install PyTorch first with `python -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu` to avoid the default GPU packages. For a map-only demo, install just `backend/requirements.txt`.

The API defaults to the local `roadvision` database and repository weights at `model/weights/best.pt`. Set `DATABASE_URL` if your connection uses a different database, username, or password. For example, in PowerShell:

```powershell
$env:DATABASE_URL = "postgresql://postgres:YOUR_PASSWORD@localhost:5432/roadvision"
python -m uvicorn backend.main:app --reload
```

Open [API docs](http://127.0.0.1:8000/docs) or [database health](http://127.0.0.1:8000/api/health).

## Connect React

Put these values in the `.env` beside the frontend's `package.json` and restart Vite:

```dotenv
VITE_USE_MOCK_API=false
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Start React with `npm install` and `npm run dev`. Use a JPEG, PNG, or WebP photo in the real API demo. The frontend's built-in sample cards use SVG mock data. Its current pre-submit location hint uses a 60 m frontend calculation. The saved report uses the backend's 25 m PostGIS result.

| Endpoint | Behavior |
| --- | --- |
| `GET /api/health` | Checks the database connection and reports table. |
| `POST /api/detect` | Accepts an `image` upload up to 10 MiB, runs YOLOv8, and returns normalized boxes and a stored image URL. |
| `POST /api/reports` | Stores the review and GPS location in one transaction. A retry with the same detection ID returns the saved report. A submission with zero boxes is pending. |
| `GET /api/reports` | Returns the reports with detections, optionally filtered by `class_code` and `status`. |
| `POST /api/reports/check-duplicate` | Checks `latitude` and `longitude` with optional `class_codes`. Report submission checks for the closest open or in-review report with a matching confirmed class within 25 m. |
| `DELETE /api/reports/{report_id}` | Supports the history screen in the local demo when `ROADVISION_ENABLE_DELETE=true` is set before starting the API. |

Uploaded images are saved in `storage/uploads/` by default. `ROADVISION_UPLOAD_DIR`, `ROADVISION_MODEL_PATH`, and `ROADVISION_CORS_ORIGINS` can override the storage directory, weights path, and comma-separated frontend origins.
