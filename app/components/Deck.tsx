"use client";

import { useEffect, useRef, useState, Children, isValidElement } from "react";

/**
 * Snap-scrolling deck wrapper. Each direct child becomes a slide that fills
 * the viewport. Slides reveal on scroll-into-view via IntersectionObserver
 * (the .in-view class triggers the fade/slide CSS in globals.css).
 *
 * Keyboard: ↓/→/Space/PageDown next, ↑/←/PageUp prev, Home/End jump.
 */
export function Deck({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const slideArr = Children.toArray(children).filter(isValidElement);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const slides = Array.from(root.querySelectorAll<HTMLElement>("section.slide"));
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in-view");
            const idx = slides.indexOf(e.target as HTMLElement);
            if (idx >= 0) setActive(idx);
          }
        }
      },
      { threshold: 0.55 },
    );
    slides.forEach((s) => obs.observe(s));

    const goTo = (i: number) => {
      const target = slides[Math.max(0, Math.min(slides.length - 1, i))];
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const onKey = (e: KeyboardEvent) => {
      // Don't hijack inputs/buttons that need keys.
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      switch (e.key) {
        case "ArrowDown":
        case "ArrowRight":
        case "PageDown":
        case " ":
          e.preventDefault();
          goTo(active + 1);
          break;
        case "ArrowUp":
        case "ArrowLeft":
        case "PageUp":
          e.preventDefault();
          goTo(active - 1);
          break;
        case "Home":
          e.preventDefault();
          goTo(0);
          break;
        case "End":
          e.preventDefault();
          goTo(slides.length - 1);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      obs.disconnect();
      window.removeEventListener("keydown", onKey);
    };
  }, [active]);

  return (
    <>
      <main className="deck" ref={ref}>
        {children}
      </main>
      <nav className="deck-progress" aria-label="slide progress">
        {slideArr.map((_, i) => (
          <span key={i} className={i === active ? "active" : ""} />
        ))}
      </nav>
    </>
  );
}
