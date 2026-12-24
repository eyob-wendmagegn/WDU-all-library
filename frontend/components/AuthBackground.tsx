// components/AuthBackground.tsx
'use client';

import React from 'react';

const PARTICLES = [
  { left: '6%', top: '18%' },
  { left: '22%', top: '38%' },
  { left: '42%', top: '14%' },
  { left: '64%', top: '28%' },
  { left: '84%', top: '22%' },
  { left: '14%', top: '76%' },
  { left: '34%', top: '82%' },
  { left: '58%', top: '74%' },
  { left: '78%', top: '68%' },
  { left: '92%', top: '54%' },
];

/**
 * Two-layer campus background:
 * 1) Softly blurred ambient backdrop fills the viewport edge-to-edge (no black bars).
 * 2) Sharp, un-zoomed `object-contain` foreground shows the entire building clearly
 *    without cropping or scale(1.1) distortion on any screen size.
 */
export default function AuthBackground() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden bg-slate-950 pointer-events-none select-none">
      {/* Ambient blurred fill layer */}
      <img
        src="/techno2.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center blur-2xl scale-105 opacity-70"
      />

      {/* Sharp, pulled-back foreground image (no zoom/crop) */}
      <img
        src="/techno2.jpg"
        alt="Woldia University Library Campus"
        className="absolute inset-0 w-full h-full object-contain object-center"
      />

      {/* Balanced dark overlay for crisp glass-card contrast */}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/55 via-slate-950/40 to-slate-950/60" />

      {/* Subtle static ambient particles */}
      {PARTICLES.map((pos, i) => (
        <div
          key={i}
          className="absolute w-1 h-1 bg-white/30 rounded-full animate-pulse"
          style={{
            left: pos.left,
            top: pos.top,
            animationDelay: `${(i * 0.4).toFixed(1)}s`,
            animationDuration: `${4 + (i % 4)}s`,
          }}
        />
      ))}
    </div>
  );
}
