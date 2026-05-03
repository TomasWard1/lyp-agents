"use client";

/**
 * Shared status display for all agent slides. Shows only the latest message
 * — fades up on each transition and lands with a green tick when "Listo.".
 *
 * Replaces the old `<div className="status">{status.join("\n")}</div>` mono
 * terminal log, which read as a bot dump rather than a reassuring progress
 * indicator.
 */
export function StatusReel({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  const latest = messages[messages.length - 1];
  const isError = latest.startsWith("✗");
  const isDone = /^listo\.?$/i.test(latest.trim());

  return (
    <div className="status-reel" aria-live="polite">
      <span
        key={messages.length}
        className={`status-line ${isDone ? "is-done" : ""} ${isError ? "is-error" : ""}`}
      >
        {isDone && (
          <span className="status-tick" aria-hidden>
            <svg viewBox="0 0 14 14" width="12" height="12">
              <path
                d="M2 7.5l3.2 3.2L12 4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        )}
        <span className="status-text">{latest}</span>
      </span>
    </div>
  );
}
