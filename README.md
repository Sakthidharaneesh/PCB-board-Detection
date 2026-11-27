# SYNAPSE AOI — AI-Powered PCB Defect Detection Platform

[![CI](https://github.com/Sakthidharaneesh/PCB-board-Detection/actions/workflows/ci.yml/badge.svg)](https://github.com/Sakthidharaneesh/PCB-board-Detection/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20TypeScript%20%2B%20Vite-00f0ff?style=flat-square)
![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20SQLAlchemy-00ff88?style=flat-square)
![PyTorch](https://img.shields.io/badge/AI-YOLOv11%20%2B%20U--Net%20%2B%20PatchCore-a855f7?style=flat-square)

An enterprise-grade **Automated Optical Inspection (AOI)** platform for Printed Circuit Board (PCB) manufacturing. It combines real-time deep-learning defect localization, pixel-level segmentation, unsupervised anomaly detection, Grad-CAM explainability, and industrial hardware integration (Modbus TCP & MQTT) with a live React + TypeScript dashboard.

---

## System Workflow

```mermaid
flowchart LR
    A[PCB Camera / Upload] --> B[Sub-Pixel Alignment<br/>CLAHE + ORB Homography]
    B --> C[YOLOv11 + CBAM<br/>8-Class Localization]
    B --> D[U-Net Segmentation<br/>Pixel Boundaries]
    B --> E[PatchCore<br/>Novel Anomaly Detection]
    C & D & E --> F{Pass / Reject?}
    F -- Reject --> G[Grad-CAM Heatmap<br/>+ Modbus PLC Eject<br/>+ MQTT Event]
    F -- Pass --> H[SQLite / PostgreSQL<br/>SPC Analytics]
    G --> H
    H --> I[Operator Feedback<br/>Active Learning Queue]
    I --> J[PDF & Excel QA Reports]
```

---

## 8 Target Defect Classes (IPC-A-610)

| Class ID | Defect Class | Severity | Standard Operator Remediation |
|---|---|---|---|
| `0` | `missing_hole` | Minor | Drill spindle check & secondary micro-drilling |
| `1` | `mouse_bite` | Warning | CNC router feed rate & depth revision |
| `2` | `open_circuit` | Critical | Manual solder bridge / conductive jumper rework |
| `3` | `short_circuit` | Critical | Laser trace ablation / copper whisker isolation |
| `4` | `spur` | Warning | Chemical etching bath temperature & time adjustment |
| `5` | `spurious_copper` | Minor | Etch rinse cycle review / laser ablation |
| `6` | `missing_component` | Critical | SMT feeder reload & pick-and-place mount |
| `7` | `misalignment` | Warning | Optical fiducial calibration on placement head |

---

## Model Benchmark & Accuracy

Evaluation results across the 4 supported detection architectures (from `ai/evaluate.py` & `benchmark_comparison.csv`):

| Model | mAP@0.5 | mAP@0.5:0.95 | Precision | Recall | F1-Score | FPS | Latency |
|---|---|---|---|---|---|---|---|
| **YOLOv11 (Primary)** | `0.947` | `0.782` | **`0.989`** | `0.935` | `0.961` | `121.0` | `8.2 ms` |
| **YOLOv8x (Benchmark)** | **`0.962`** | **`0.801`** | `0.974` | **`0.951`** | **`0.962`** | `68.0` | `14.7 ms` |
| **YOLOv10 (NMS-Free)** | `0.938` | `0.764` | `0.965` | `0.920` | `0.942` | **`145.0`** | **`6.9 ms`** |
| **Faster R-CNN + SENet** | `0.955` | `0.793` | `0.981` | `0.940` | `0.960` | `34.0` | `29.4 ms` |

---

## Project Structure

```text
PCB/
├── .github/workflows/ci.yml   # GitHub Actions CI (Frontend lint/build + Python checks)
├── ai/                        # YOLOv11/v8x/v10, Faster R-CNN, U-Net, PatchCore, Grad-CAM
│   ├── configs/train.yaml     # Training hyperparameters & class configuration
│   ├── evaluate.py            # 4-detector benchmark & per-class metrics
│   ├── infer.py               # Unified inference pipeline
│   └── train.py               # Config-driven training with MLflow tracking
├── backend/
│   ├── app/
│   │   ├── core/              # Settings (config.py), SQLAlchemy DB (db.py), auth
│   │   ├── models/            # Inspection & Defect ORM models
│   │   ├── schemas/           # Pydantic API schemas
│   │   ├── services/          # InferenceService + Grad-CAM generation
│   │   └── main.py            # FastAPI REST + WebSocket /live endpoints
│   └── requirements.txt
├── src/                       # Active React + TypeScript + Vite dashboard
│   ├── api.ts                 # Typed REST client for FastAPI backend
│   ├── data.ts                # Board presets & IPC-A-610 taxonomy
│   ├── App.tsx                # Live Studio, SPC Analytics, Benchmarks, ROI & API views
│   └── App.css                # Industrial dark-glass design system
├── hardware/                  # Camera capture, Modbus TCP PLC stub, MQTT publisher
├── reports/                   # ReportLab PDF certificates & OpenPyXL Excel logs
├── scripts/drift_detection.py # KS-test confidence & distribution drift monitor
├── docker-compose.yml         # Full stack (Postgres, Redis, MinIO, MLflow, API, UI)
└── Makefile                   # Convenience commands
```

---

## Quickstart (Local Development)

### 1. Start the Backend API

```powershell
pip install -r backend/requirements.txt
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

- **API Base:** `http://localhost:8000`
- **Swagger Docs:** `http://localhost:8000/docs`

### 2. Start the Frontend Dashboard

```powershell
npm install
npm run dev
```

- **Dashboard:** `http://localhost:5173`

> **Note:** By default, `backend/app/core/config.py` looks for trained PCB weights at `ai/weights/yolov11_pcb.pt`. If custom weights are not present, the backend gracefully runs in synthetic fallback mode so all API routes, Grad-CAM generation, database persistence, and reports work out of the box.

---

## Key API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | API health, active model, and fallback status |
| `GET` | `/models` | Available models, 4-detector benchmarks, and per-class accuracy |
| `POST` | `/inspect` | Upload a PCB image (`model_type`, `conf_threshold`, `board_id`) for inference + Grad-CAM |
| `GET` | `/inspections` | Paginated inspection history from SQLite/PostgreSQL |
| `POST` | `/inspections/{id}/feedback` | Submit operator `confirm` / `false_positive` feedback for active learning |
| `GET` | `/analytics/summary` | Live yield rate, total inspections, defect counts, and shift trend |
| `POST` | `/hardware/eject` | Trigger Modbus TCP pneumatic reject coil + MQTT event |
| `GET` | `/reports/pdf` | Download formal PDF inspection certificate |
| `GET` | `/reports/excel` | Download `.xlsx` inspection log workbook |
| `WS` | `/live` | Real-time WebSocket inspection stream |

---

## Docker Compose (Full Stack)

Launch PostgreSQL, Redis, MinIO, MLflow, FastAPI backend, and Vite frontend together:

```bash
docker compose up --build
```

---

## Training, Evaluation & Verification

```bash
# Run frontend lint & production build
npm run lint
npm run build

# Verify Python modules & run 4-detector benchmark evaluation
python -m compileall ai backend hardware reports scripts
python ai/evaluate.py --mock

# Train model with MLflow tracking
python ai/train.py --config ai/configs/train.yaml
```
