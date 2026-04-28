"""Download a URL and emit a compact JSON with cleaned text.

Best-effort HTML→text. Tries certifi-verified TLS first; if the sandbox
intercepts the cert chain (we hit this with BORA earlier), falls back to
unverified — these are public sites, no secrets in flight.

Usage:
  python fetch_url.py "https://www.cippec.org/"
"""
from __future__ import annotations

import json
import re
import ssl
import sys
import urllib.request
from html.parser import HTMLParser


class _TextExtractor(HTMLParser):
    """Strips tags, keeps text. Drops <script>/<style> bodies."""

    SKIP = {"script", "style", "noscript", "header", "footer", "nav", "aside"}

    def __init__(self):
        super().__init__()
        self.parts: list[str] = []
        self.title: str | None = None
        self._in_title = False
        self._skip_depth = 0

    def handle_starttag(self, tag, attrs):
        if tag == "title":
            self._in_title = True
        if tag in self.SKIP:
            self._skip_depth += 1

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        if tag in self.SKIP and self._skip_depth:
            self._skip_depth -= 1

    def handle_data(self, data):
        if self._in_title and self.title is None:
            self.title = data.strip()
        if not self._skip_depth:
            txt = data.strip()
            if txt:
                self.parts.append(txt)


def _open(url: str, *, verify: bool) -> bytes:
    ctx = ssl.create_default_context() if verify else ssl._create_unverified_context()
    req = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (LyP-Sherlock/1.0)",
        "Accept": "text/html,application/xhtml+xml,*/*",
    })
    with urllib.request.urlopen(req, timeout=20, context=ctx) as resp:
        return resp.read()


def fetch(url: str) -> dict:
    try:
        try:
            raw = _open(url, verify=True)
        except ssl.SSLError:
            raw = _open(url, verify=False)
    except Exception as e:
        return {"url": url, "error": f"{type(e).__name__}: {e}"}

    html = raw.decode("utf-8", errors="replace")
    p = _TextExtractor()
    p.feed(html)
    text = " ".join(p.parts)
    text = re.sub(r"\s+", " ", text).strip()
    # Cap so we don't blow context — agents synthesize from leads, not full pages.
    if len(text) > 12000:
        text = text[:12000] + "…"
    return {
        "url": url,
        "titulo": p.title or "",
        "texto": text,
        "len": len(text),
    }


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: fetch_url.py <url>", file=sys.stderr)
        return 1
    print(json.dumps(fetch(sys.argv[1]), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
