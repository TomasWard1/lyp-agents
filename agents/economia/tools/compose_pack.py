"""Build a single structured data pack from all economic sources.

This pack is what the agent feeds to Claude to compose the gacetilla.
Keeping the data shaping in code (not in the prompt) makes the agent
output more deterministic and easier to test.
"""
from datetime import datetime, timezone


def _build_kpis(bcra: dict, indec: dict, sepa: dict) -> list[dict]:
    """Pick the 3 most relevant KPIs from BCRA + INDEC + SEPA for the headline block."""
    out: list[dict] = []
    ipc = indec.get("ipc")
    if ipc and ipc.get("var_mensual_pct") is not None:
        out.append({
            "indicador": "IPC nivel general (var. mensual)",
            "valor_display": f"{ipc['var_mensual_pct']:+.1f}% i.m.",
            "periodo": ipc.get("ultimo_periodo", ""),
            "fuente": "INDEC",
        })
    res = bcra.get("reservas_internacionales_musd")
    if res:
        out.append({
            "indicador": "Reservas internacionales BCRA",
            "valor_display": f"USD {res['valor']:,.0f} M",
            "periodo": res.get("fecha", ""),
            "fuente": "BCRA",
        })
    tcm = bcra.get("tipo_cambio_minorista_ars")
    if tcm:
        out.append({
            "indicador": "Tipo de cambio minorista",
            "valor_display": f"$ {tcm['valor']:,.2f}",
            "periodo": tcm.get("fecha", ""),
            "fuente": "BCRA",
        })
    top_suba = (sepa.get("top_subas") or [None])[0]
    if top_suba and len(out) < 3:
        out.append({
            "indicador": f"Mayor suba SEPA: {top_suba['productos_descripcion']}",
            "valor_display": f"+{top_suba['var_pct']:.1f}%",
            "periodo": "vs. día anterior",
            "fuente": "SEPA",
        })
    return out[:3]


def build_gacetilla_pack(*, bcra: dict, indec: dict, sepa: dict, tesoro: list[dict]) -> dict:
    """Combine outputs of all data fetchers into the data pack the LLM consumes."""
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "bcra": bcra,
        "indec": indec,
        "sepa": sepa,
        "tesoro": tesoro,
        "kpis_destacados": _build_kpis(bcra, indec, sepa),
    }
