"""CLI runner: discover and parse latest Tesoro licitación, print JSON.

Args (optional):
  --limit N    Number of recent licitaciones to fetch (default: 1)
  --since YYYY-MM-DD   Skip results published before this date
"""
import argparse
import json
import sys

import requests

from agents.economia.tools.scrape_tesoro import (
    discover_licitaciones_in_index,
    parse_tesoro_html,
    render_licitacion_md,
)

INDEX_URL = "https://www.argentina.gob.ar/economia/noticias"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=1)
    parser.add_argument("--include-md", action="store_true")
    args = parser.parse_args()

    try:
        idx = requests.get(INDEX_URL, timeout=20).text
        items = discover_licitaciones_in_index(idx)
        resultados = [i for i in items if i["tipo"] == "resultado"][: args.limit]
        out = []
        for item in resultados:
            page = requests.get(item["url"], timeout=20).text
            parsed = parse_tesoro_html(page)
            parsed["url"] = item["url"]
            if args.include_md:
                parsed["markdown"] = render_licitacion_md(parsed)
            out.append(parsed)
        print(json.dumps(out, ensure_ascii=False, separators=(",", ":"), default=str))
        return 0
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
