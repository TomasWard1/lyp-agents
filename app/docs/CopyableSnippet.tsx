"use client";

import { useState, ReactNode } from "react";

type Props = {
  /** Plain text that will be copied to clipboard. */
  text: string;
  /** Rich rendering for the snippet (with <code>, links, etc). */
  children: ReactNode;
};

export function CopyableSnippet({ text, children }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — silent fail */
    }
  }

  return (
    <div className="copyable-snippet">
      <div className="copyable-body">{children}</div>
      <button type="button" onClick={copy} className="copyable-btn" aria-label="Copiar al portapapeles">
        {copied ? "✓ Copiado" : "Copiar"}
      </button>
    </div>
  );
}
