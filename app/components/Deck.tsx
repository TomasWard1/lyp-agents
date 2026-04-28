"use client";

import { useEffect, useRef, useState, Children, isValidElement } from "react";

/**
 * Snap-scrolling deck wrapper. Each direct child becomes a slide that fills
 * the viewport. Slides reveal on scroll-into-view via IntersectionObserver
 * (the .in-view class triggers the fade/slide CSS in globals.css).
 *
 * Also renders a small right-side progress dot column so the audience knows
 * how many slides are left.
 */
export function Deck({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const slideArr = Children.toArray(children).filter(isValidElement);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const slides = root.querySelectorAll<HTMLElement>("section.slide");
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in-view");
            const idx = Array.from(slides).indexOf(e.target as HTMLElement);
            if (idx >= 0) setActive(idx);
          }
        }
      },
      { threshold: 0.55 },
    );
    slides.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, []);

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
