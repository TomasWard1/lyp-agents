"""CLI runner: fetch BCRA principales, print JSON to stdout."""
import json
import sys

from agents.economia.tools.fetch_bcra import fetch_principales, summarize_principales


def main() -> int:
    try:
        data = fetch_principales()
        summary = summarize_principales(data)
        print(json.dumps(summary, ensure_ascii=False, separators=(",", ":")))
        return 0
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
