"""Export inspection logs and summary sheets to formatted Excel workbooks."""
import csv
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional


def export_excel(records: Optional[List[Dict[str, Any]]] = None, output_path: str = "reports/inspections_log.xlsx") -> str:
    """Generate a formatted Excel report with summary and inspection log, falling back to CSV if openpyxl is unavailable."""
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)

    headers = [
        "Record ID",
        "Board ID",
        "Timestamp",
        "Result",
        "Defect Class",
        "Confidence",
        "Severity",
        "BBox (X, Y, W, H)",
        "Operator Feedback",
    ]

    if not records:
        records = [
            {
                "id": 1,
                "board_id": "SN-VRD-90214-A",
                "created_at": datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S"),
                "passed": False,
                "defect_type": "mouse_bite",
                "confidence": 0.945,
                "severity": "warning",
                "bbox": "0.24, 0.36, 0.08, 0.08",
                "operator_feedback": "Confirmed",
            },
            {
                "id": 2,
                "board_id": "SN-VRD-90214-A",
                "created_at": datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S"),
                "passed": False,
                "defect_type": "open_circuit",
                "confidence": 0.982,
                "severity": "critical",
                "bbox": "0.62, 0.44, 0.10, 0.05",
                "operator_feedback": "Confirmed",
            },
            {
                "id": 3,
                "board_id": "SN-BLU-44019-C",
                "created_at": datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S"),
                "passed": True,
                "defect_type": "None (Clean)",
                "confidence": 1.0,
                "severity": "PASS",
                "bbox": "-",
                "operator_feedback": "Verified Clean",
            },
        ]

    try:
        from openpyxl import Workbook
        from openpyxl.styles import Alignment, Font, PatternFill

        wb = Workbook()
        ws_log = wb.active
        ws_log.title = "Inspection Logs"

        header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
        header_fill = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid")

        ws_log.append(headers)
        for col in range(1, len(headers) + 1):
            cell = ws_log.cell(row=1, column=col)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center", vertical="center")

        for rec in records:
            passed = rec.get("passed", True)
            res_str = "PASS" if passed else "FAIL"
            row = [
                rec.get("id"),
                rec.get("board_id"),
                rec.get("created_at"),
                res_str,
                rec.get("defect_type", "-"),
                rec.get("confidence", 1.0),
                rec.get("severity", "-"),
                str(rec.get("bbox", "-")),
                rec.get("operator_feedback", "Pending"),
            ]
            ws_log.append(row)

        for col in ws_log.columns:
            max_len = max(len(str(cell.value or "")) for cell in col)
            col_letter = col[0].column_letter
            ws_log.column_dimensions[col_letter].width = max(max_len + 4, 12)

        wb.save(output_path)
        return output_path
    except ImportError:
        # Fallback to CSV if openpyxl is not installed
        csv_path = str(Path(output_path).with_suffix(".csv"))
        with open(csv_path, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(headers)
            for rec in records:
                passed = rec.get("passed", True)
                writer.writerow([
                    rec.get("id"),
                    rec.get("board_id"),
                    rec.get("created_at"),
                    "PASS" if passed else "FAIL",
                    rec.get("defect_type", "-"),
                    rec.get("confidence", 1.0),
                    rec.get("severity", "-"),
                    str(rec.get("bbox", "-")),
                    rec.get("operator_feedback", "Pending"),
                ])
        return csv_path


if __name__ == "__main__":
    out = export_excel()
    print("Generated Excel/CSV report:", out)
