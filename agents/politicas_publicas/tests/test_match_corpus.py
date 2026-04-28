"""Tests for the corpus matcher (pure functions only)."""
from agents.politicas_publicas.tools.match_corpus import (
    find_candidates,
    score_keyword_overlap,
)


CORPUS_SAMPLE = {
    "items": [
        {
            "id": "reforma-os",
            "titulo": "Reforma del sistema de obras sociales",
            "tema_principal": "salud",
            "subtemas": ["obras sociales", "libertad de elección"],
            "keywords": ["obra social", "salud", "aporte", "monotributo", "afiliado", "prestación"],
        },
        {
            "id": "reforma-laboral",
            "titulo": "Reforma laboral",
            "tema_principal": "laboral",
            "subtemas": ["contratos", "indemnización"],
            "keywords": ["empleo", "contrato", "indemnización", "trabajador", "convenio"],
        },
        {
            "id": "comercio-exterior",
            "titulo": "Reforma de aranceles",
            "tema_principal": "comercio_exterior",
            "subtemas": [],
            "keywords": ["arancel", "importación", "exportación", "aduana", "mercosur"],
        },
    ]
}


def test_keyword_overlap_counts_unique_matches():
    norma_text = "se modifica el régimen de obras sociales y el aporte del afiliado"
    score = score_keyword_overlap(norma_text, CORPUS_SAMPLE["items"][0])
    # Matches: obra social, aporte, afiliado → 3 unique keywords
    assert score == 3


def test_keyword_overlap_is_case_insensitive():
    score = score_keyword_overlap("OBRA SOCIAL nueva", CORPUS_SAMPLE["items"][0])
    assert score == 1


def test_keyword_overlap_handles_accent_variation():
    # `prestación` should still match "prestacion" without accent.
    score = score_keyword_overlap("La prestacion alcanza a", CORPUS_SAMPLE["items"][0])
    assert score >= 1


def test_find_candidates_returns_top_k_by_score():
    norma_text = "Modificación del régimen de obras sociales: aportes y prestaciones del trabajador"
    candidates = find_candidates(norma_text, CORPUS_SAMPLE, top_k=2)
    assert len(candidates) == 2
    # The first has stronger overlap.
    assert candidates[0]["id"] == "reforma-os"


def test_find_candidates_drops_zero_score():
    norma_text = "Decreto sobre arancel aduanero a la importación"
    candidates = find_candidates(norma_text, CORPUS_SAMPLE, top_k=10)
    assert all(c["overlap_score"] > 0 for c in candidates)
    assert {c["id"] for c in candidates} == {"comercio-exterior"}
