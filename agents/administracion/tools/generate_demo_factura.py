"""Generates the demo Factura A PDF used in the Administración slide.

Runs once (or whenever we want to regenerate) and writes to
public/factura-demo.pdf. Uses reportlab so we don't depend on a headless
browser at build time. The fake supplier is a printing service — fits an
NGO like LyP that prints policy memos and books.

Usage:
  .venv/bin/python -m agents.administracion.tools.generate_demo_factura
"""
from __future__ import annotations

from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

OUTPUT = Path(__file__).resolve().parents[3] / "public" / "factura-demo.pdf"


def draw_factura(c: canvas.Canvas) -> None:
    width, height = A4

    # ---- Header band (emisor / receptor split with the iconic AFIP "A" box)
    c.setStrokeColor(colors.black)
    c.setLineWidth(0.7)
    c.rect(15 * mm, height - 60 * mm, width - 30 * mm, 45 * mm)
    c.line(width / 2, height - 60 * mm, width / 2, height - 15 * mm)

    # AFIP "A" box centered on the dividing line
    box_w, box_h = 22 * mm, 22 * mm
    box_x = width / 2 - box_w / 2
    box_y = height - 25 * mm - box_h / 2
    c.setFillColor(colors.white)
    c.rect(box_x, box_y, box_w, box_h, fill=1, stroke=1)
    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 32)
    c.drawCentredString(width / 2, box_y + 6 * mm, "A")
    c.setFont("Helvetica", 6)
    c.drawCentredString(width / 2, box_y + 2 * mm, "COD. 01")

    # Emisor (left)
    c.setFont("Helvetica-Bold", 14)
    c.drawString(20 * mm, height - 22 * mm, "LA IMPRENTA NUEVA S.R.L.")
    c.setFont("Helvetica", 9)
    c.drawString(20 * mm, height - 28 * mm, "Av. Belgrano 1842 — CABA")
    c.drawString(20 * mm, height - 33 * mm, "IVA Responsable Inscripto")
    c.drawString(20 * mm, height - 38 * mm, "Ingresos Brutos: 901-234567-8")
    c.drawString(20 * mm, height - 43 * mm, "Inicio de actividades: 03/2014")

    # Comprobante (right)
    c.setFont("Helvetica-Bold", 16)
    c.drawString(width / 2 + 18 * mm, height - 22 * mm, "FACTURA")
    c.setFont("Helvetica", 9)
    c.drawString(width / 2 + 18 * mm, height - 28 * mm, "Punto de Venta: 0001    Comp. Nro: 00012345")
    c.drawString(width / 2 + 18 * mm, height - 33 * mm, "Fecha de emisión: 15/04/2026")
    c.drawString(width / 2 + 18 * mm, height - 38 * mm, "CUIT: 30-71234567-8")
    c.drawString(width / 2 + 18 * mm, height - 43 * mm, "Ing. Brutos: 901-234567-8")

    # ---- Cliente block
    y = height - 70 * mm
    c.rect(15 * mm, y - 22 * mm, width - 30 * mm, 22 * mm)
    c.setFont("Helvetica-Bold", 9)
    c.drawString(20 * mm, y - 6 * mm, "Apellido y Nombre / Razón Social:")
    c.setFont("Helvetica", 9)
    c.drawString(75 * mm, y - 6 * mm, "Fundación Libertad y Progreso")
    c.setFont("Helvetica-Bold", 9)
    c.drawString(20 * mm, y - 12 * mm, "CUIT:")
    c.setFont("Helvetica", 9)
    c.drawString(35 * mm, y - 12 * mm, "30-71455234-2")
    c.setFont("Helvetica-Bold", 9)
    c.drawString(80 * mm, y - 12 * mm, "Cond. IVA:")
    c.setFont("Helvetica", 9)
    c.drawString(105 * mm, y - 12 * mm, "Exento")
    c.setFont("Helvetica-Bold", 9)
    c.drawString(20 * mm, y - 18 * mm, "Domicilio:")
    c.setFont("Helvetica", 9)
    c.drawString(38 * mm, y - 18 * mm, "Av. Pte. Roque Sáenz Peña 628, Piso 2, CABA")

    # ---- Items table
    y = height - 100 * mm
    c.setFillColor(colors.HexColor("#e8e8e8"))
    c.rect(15 * mm, y - 6 * mm, width - 30 * mm, 6 * mm, fill=1, stroke=0)
    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 8)
    headers = [
        ("Cantidad", 18 * mm),
        ("Descripción", 40 * mm),
        ("P. Unitario", 130 * mm),
        ("Subtotal", 165 * mm),
    ]
    for label, x in headers:
        c.drawString(x, y - 4 * mm, label)

    items = [
        ("200,00", "Impresión a color informe \"Reforma Tributaria 2026\" 48 pp", "725,00", "145.000,00"),
        ("200,00", "Encuadernación rústica con solapas", "240,00", "48.000,00"),
        ("1,00", "Diseño de portada y diagramación interior", "35.000,00", "35.000,00"),
    ]
    c.setFont("Helvetica", 9)
    row_y = y - 12 * mm
    for cant, desc, unit, sub in items:
        c.drawString(18 * mm, row_y, cant)
        c.drawString(40 * mm, row_y, desc)
        c.drawRightString(160 * mm, row_y, unit)
        c.drawRightString(195 * mm, row_y, sub)
        row_y -= 6 * mm

    # ---- Totales
    tot_y = row_y - 8 * mm
    c.line(15 * mm, tot_y + 4 * mm, width - 15 * mm, tot_y + 4 * mm)
    c.setFont("Helvetica", 9)
    c.drawRightString(160 * mm, tot_y, "Subtotal:")
    c.drawRightString(195 * mm, tot_y, "228.000,00")
    c.drawRightString(160 * mm, tot_y - 5 * mm, "IVA 21%:")
    c.drawRightString(195 * mm, tot_y - 5 * mm, "47.880,00")
    c.setFont("Helvetica-Bold", 11)
    c.drawRightString(160 * mm, tot_y - 12 * mm, "TOTAL:")
    c.drawRightString(195 * mm, tot_y - 12 * mm, "$ 275.880,00")

    # ---- CAE / footer
    c.setFont("Helvetica-Bold", 9)
    c.drawString(20 * mm, 28 * mm, "CAE Nº:")
    c.setFont("Helvetica", 9)
    c.drawString(35 * mm, 28 * mm, "75123456789012")
    c.setFont("Helvetica-Bold", 9)
    c.drawString(80 * mm, 28 * mm, "Fecha de Vto. de CAE:")
    c.setFont("Helvetica", 9)
    c.drawString(120 * mm, 28 * mm, "25/04/2026")
    c.setFont("Helvetica-Oblique", 7)
    c.drawCentredString(width / 2, 18 * mm,
                        "Comprobante autorizado — esta administración tributaria no se responsabiliza por los datos consignados.")
    c.drawCentredString(width / 2, 14 * mm,
                        "Página 1 de 1")


def main() -> None:
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(OUTPUT), pagesize=A4)
    draw_factura(c)
    c.showPage()
    c.save()
    print(f"wrote {OUTPUT}")


if __name__ == "__main__":
    main()
