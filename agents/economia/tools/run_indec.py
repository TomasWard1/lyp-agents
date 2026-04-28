"""CLI runner: fetch INDEC IPC, print JSON to stdout."""
import json
import sys

from agents.economia.tools.fetch_indec import SERIES, fetch_series, summarize_ipc


def main() -> int:
    try:
        data = fetch_series(SERIES["ipc_nivel_general"], limit=14)
        out = {"ipc": summarize_ipc(data)}
        print(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
        return 0
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
