"""CLI runner: process SEPA variations between today and yesterday.

Downloads two outer ZIPs (with 12h cache), extracts the smallest chain by
default to keep run-time bounded, joins prices by (id_producto, id_sucursal),
and emits top movers as JSON.
"""
import json
import sys
from datetime import date, timedelta

from agents.economia.tools.fetch_sepa import process_sepa_variations


def main() -> int:
    try:
        today = date.today()
        yesterday = today - timedelta(days=1)
        summary = process_sepa_variations(today, yesterday, max_chains=1, top_n=5)
        print(json.dumps(summary, ensure_ascii=False, separators=(",", ":")))
        return 0
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
