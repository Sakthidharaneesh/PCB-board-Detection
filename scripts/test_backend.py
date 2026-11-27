"""Automated Backend Verification Suite for PCB Defect Detection API."""
from pathlib import Path
import sys

# Ensure root is in sys.path
ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

print("=" * 60)
print("       FASTAPI BACKEND VERIFICATION SUITE       ")
print("=" * 60)

# 1. GET /health
r = client.get("/health")
assert r.status_code == 200, f"Health check failed: {r.status_code}"
print(f"[1] GET /health                      -> {r.status_code} OK | {r.json()}")

# 2. POST /auth/login
r = client.post("/auth/login", json={"username": "qa_inspector_lead"})
assert r.status_code == 200, f"Login failed: {r.status_code}"
token = r.json().get("access_token")
print(f"[2] POST /auth/login                 -> {r.status_code} OK | Token: {token[:18]}...")

# 3. POST /inspect (Multipart image upload)
img_path = Path("public/pcb_clean_board.png")
if not img_path.exists():
    img_path = Path("public/pcb_blue_board.png")

with open(img_path, "rb") as f:
    r = client.post("/inspect?board_id=SN-VRD-90214-A", files={"file": ("board.png", f, "image/png")})

assert r.status_code == 200, f"Inspection failed: {r.status_code}"
inspect_res = r.json()
insp_id = inspect_res.get("id", 1)
defects_count = len(inspect_res.get("defects", []))
gradcam_url = inspect_res.get("gradcam_url")
print(f"[3] POST /inspect                    -> {r.status_code} OK | ID: {insp_id} | Defects: {defects_count} | GradCAM: {gradcam_url}")

# 4. GET /inspections (History list)
r = client.get("/inspections")
assert r.status_code == 200, f"List inspections failed: {r.status_code}"
print(f"[4] GET /inspections                 -> {r.status_code} OK | Total Records: {len(r.json())}")

# 5. GET /inspections/{id} (Single detail)
r = client.get(f"/inspections/{insp_id}")
assert r.status_code == 200, f"Get inspection detail failed: {r.status_code}"
print(f"[5] GET /inspections/{insp_id}               -> {r.status_code} OK | Board: {r.json().get('board_id')}")

# 6. POST /inspections/{id}/feedback (Active Learning)
first_defect_id = inspect_res.get("defects", [{}])[0].get("id", 1) if defects_count > 0 else 1
r = client.post(f"/inspections/{insp_id}/feedback", json={"defect_id": first_defect_id, "decision": "CONFIRMED_TRUE_POSITIVE"})
assert r.status_code == 200, f"Feedback submission failed: {r.status_code}"
print(f"[6] POST /inspections/{insp_id}/feedback      -> {r.status_code} OK | {r.json()}")

# 7. GET /analytics/summary (Yield and defect breakdown)
r = client.get("/analytics/summary")
assert r.status_code == 200, f"Analytics failed: {r.status_code}"
summary = r.json()
print(f"[7] GET /analytics/summary           -> {r.status_code} OK | Yield: {summary.get('yield_rate')}% | Total: {summary.get('total_inspections')}")

# 8. GET /reports/pdf (Download PDF certificate)
r = client.get("/reports/pdf")
assert r.status_code == 200, f"PDF report failed: {r.status_code}"
print(f"[8] GET /reports/pdf                 -> {r.status_code} OK | Content-Type: {r.headers.get('content-type')} | Size: {len(r.content)} bytes")

# 9. GET /reports/excel (Download Excel/CSV log)
r = client.get("/reports/excel")
assert r.status_code == 200, f"Excel report failed: {r.status_code}"
print(f"[9] GET /reports/excel               -> {r.status_code} OK | Content-Type: {r.headers.get('content-type')} | Size: {len(r.content)} bytes")

# 10. WebSocket /live (Real-time inspection stream)
with client.websocket_connect("/live") as ws:
    connect_msg = ws.receive_json()
    print(f"[10] WS /live (Connection)           -> Event: {connect_msg.get('event')} | Msg: {connect_msg.get('message')}")
    ws.send_json({"image_path": str(img_path)})
    live_res = ws.receive_json()
    print(f"[10] WS /live (Streamed Detection)   -> Event: {live_res.get('event')} | Detected: {len(live_res.get('detections', []))} defects")

print("=" * 60)
print("     ALL 10 BACKEND SERVICES VERIFIED SUCCESSFULLY!     ")
print("=" * 60)
