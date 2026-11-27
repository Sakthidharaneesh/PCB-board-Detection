"""Generate formal printable PCB batch inspection report and quality certificates."""
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional


def generate_pdf(
    output_path: str = "reports/inspection_report.pdf",
    batch_id: str = "BATCH-2026-A109",
    counts: Optional[Dict[str, int]] = None,
    total_inspected: int = 150,
    passed_count: int = 142,
    inspector: str = "AOI Station 04",
) -> str:
    """Generate a formal PCB batch quality certificate PDF with fallback."""
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    if counts is None:
        counts = {
            "missing_hole": 2,
            "mouse_bite": 3,
            "open_circuit": 1,
            "short_circuit": 1,
            "spur": 1,
        }

    yield_rate = (passed_count / total_inspected * 100) if total_inspected else 100.0
    passed = yield_rate >= 90.0

    try:
        from reportlab.lib.colors import HexColor
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen.canvas import Canvas

        c = Canvas(output_path, pagesize=letter)
        width, height = letter

        # Header Banner
        c.setFillColor(HexColor("#0f172a"))
        c.rect(0, height - 100, width, 100, fill=1, stroke=0)

        c.setFillColor(HexColor("#ffffff"))
        c.setFont("Helvetica-Bold", 20)
        c.drawString(50, height - 50, "PCB DEFECT INSPECTION QUALITY REPORT")
        c.setFont("Helvetica", 11)
        c.drawString(50, height - 72, f"Automated Optical Inspection (AOI) Certificate | Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')}")

        # Status Badge
        badge_color = HexColor("#10b981") if passed else HexColor("#ef4444")
        c.setFillColor(badge_color)
        c.roundRect(width - 150, height - 75, 100, 30, 4, fill=1, stroke=0)
        c.setFillColor(HexColor("#ffffff"))
        c.setFont("Helvetica-Bold", 14)
        c.drawCentredString(width - 100, height - 64, "CERTIFIED PASS" if passed else "ACTION REQ")

        # Batch Summary Box
        c.setFillColor(HexColor("#f8fafc"))
        c.setStrokeColor(HexColor("#e2e8f0"))
        c.roundRect(50, height - 230, width - 100, 110, 6, fill=1, stroke=1)

        c.setFillColor(HexColor("#1e293b"))
        c.setFont("Helvetica-Bold", 13)
        c.drawString(70, height - 140, "BATCH SUMMARY & YIELD METRICS")

        c.setFont("Helvetica", 10)
        c.drawString(70, height - 165, f"Batch Identifier: {batch_id}")
        c.drawString(70, height - 185, f"Inspector Station: {inspector}")
        c.drawString(70, height - 205, f"Total Boards Inspected: {total_inspected}")

        c.drawString(320, height - 165, f"Passed Boards: {passed_count}")
        c.drawString(320, height - 185, f"Defective Boards: {total_inspected - passed_count}")
        c.setFont("Helvetica-Bold", 11)
        c.setFillColor(badge_color)
        c.drawString(320, height - 205, f"Batch Yield Rate: {yield_rate:.2f}%")

        # Defect Breakdown Table
        c.setFillColor(HexColor("#1e293b"))
        c.setFont("Helvetica-Bold", 13)
        c.drawString(50, height - 265, "DETECTED DEFECT BREAKDOWN")

        # Table Header
        y = height - 290
        c.setFillColor(HexColor("#f1f5f9"))
        c.rect(50, y - 5, width - 100, 20, fill=1, stroke=0)
        c.setFillColor(HexColor("#334155"))
        c.setFont("Helvetica-Bold", 10)
        c.drawString(70, y, "Defect Class")
        c.drawString(240, y, "Detected Count")
        c.drawString(380, y, "Severity Level")
        c.drawString(480, y, "Action Required")

        # Table Rows
        c.setFont("Helvetica", 9)
        severities = {
            "open_circuit": ("Critical", "Immediate Rework"),
            "short_circuit": ("Critical", "Scrap / Rewire"),
            "missing_component": ("Critical", "Component Reload"),
            "mouse_bite": ("Warning", "Router Calibration"),
            "spur": ("Warning", "Etching Bath Adjust"),
            "misalignment": ("Warning", "SMT Feeder Align"),
            "missing_hole": ("Minor", "Drill Check"),
            "spurious_copper": ("Minor", "Etch Rinse Review"),
        }

        y -= 25
        for defect, count in counts.items():
            sev, act = severities.get(defect, ("Warning", "Inspection"))
            c.setFillColor(HexColor("#1e293b"))
            c.drawString(70, y, defect.replace("_", " ").title())
            c.drawString(240, y, str(count))
            
            # Severity color
            if sev == "Critical":
                c.setFillColor(HexColor("#ef4444"))
            elif sev == "Warning":
                c.setFillColor(HexColor("#f59e0b"))
            else:
                c.setFillColor(HexColor("#3b82f6"))
            c.drawString(380, y, sev)

            c.setFillColor(HexColor("#475569"))
            c.drawString(480, y, act)
            y -= 20

        # Signoff footer
        c.setFillColor(HexColor("#94a3b8"))
        c.setStrokeColor(HexColor("#cbd5e1"))
        c.line(50, 80, 250, 80)
        c.drawString(50, 65, "Quality Control Lead Signature")
        
        c.line(width - 250, 80, width - 50, 80)
        c.drawString(width - 250, 65, "Plant Production Manager")

        c.save()
        return output_path
    except ImportError:
        # Fallback minimal PDF header for environments without reportlab
        content = (
            b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"
            b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n"
            b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n"
            b"4 0 obj\n<< /Length 55 >>\nstream\nBT /F1 12 Tf 72 712 Td (PCB Batch Inspection Report - Certified Pass) Tj ET\nendstream\nendobj\n"
            b"xref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000200 00000 n \n"
            b"trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n308\n%%EOF"
        )
        Path(output_path).write_bytes(content)
        return output_path


if __name__ == "__main__":
    out = generate_pdf()
    print("Generated PDF report:", out)
