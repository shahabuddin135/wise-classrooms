"use client";

import { useEffect, useState } from "react";

const COLORS = [
  "var(--g-blue)",
  "var(--g-red)",
  "var(--g-yellow)",
  "var(--g-green)",
];

/**
 * A brief, restrained confetti burst for meaningful achievements. Renders nothing
 * when the user prefers reduced motion (accessibility requirement §8.4).
 */
export function Confetti({ pieces = 24 }: { pieces?: number }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setShow(true);
    const t = setTimeout(() => setShow(false), 1200);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-0 overflow-visible">
      {Array.from({ length: pieces }).map((_, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${Math.random() * 100}%`,
            background: COLORS[i % COLORS.length],
            animationDelay: `${Math.random() * 250}ms`,
            transform: `scale(${0.7 + Math.random() * 0.8})`,
          }}
        />
      ))}
    </div>
  );
}
