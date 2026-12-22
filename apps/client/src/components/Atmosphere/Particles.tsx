import { useTheme } from "@mui/material";
import { useEffect, useRef, useState } from "react";

interface ParticlesProps {
  // Per 1200px of width
  count: number;
  radius: number;
  className?: string;
  // Pixels per second. Falling particles are drawn on twice the height, so
  // that moving the picture down by half of it loops without a jump.
  fall?: number;
  // A faint outline, or white flakes vanish on a light page
  outlined?: boolean;
}

// Dots drawn once in the text colour (white when they fall); CSS moves or
// fades the finished picture, so no script runs per frame
export default function Particles({
  count,
  radius,
  className,
  fall,
  outlined,
}: ParticlesProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const mode = useTheme().palette.mode;
  // As shares of the size, so a resize keeps every dot in its place. Enough
  // for a page 3600px wide.
  const [dots] = useState(() =>
    Array.from({ length: count * 3 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: radius * (0.7 + Math.random() * 0.6),
    })),
  );

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !parent || !ctx) {
      return undefined;
    }
    const draw = () => {
      const width = canvas.clientWidth;
      const height = parent.clientHeight;
      // Moving flakes look the same at 1, for a quarter of the memory
      const scale = fall ? 1 : Math.min(window.devicePixelRatio, 2);
      canvas.width = width * scale;
      canvas.height = height * (fall ? 2 : 1) * scale;
      ctx.scale(scale, scale);
      const ink = getComputedStyle(canvas).color;
      const dot = (x: number, y: number, r: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fill();
      };
      for (const { x, y, r } of dots.slice(
        0,
        Math.ceil((count * width) / 1200),
      )) {
        // One more above and below, for the dots cut by an edge
        for (const copy of fall ? [-1, 0, 1, 2] : [0]) {
          const top = (y + copy) * height;
          if (outlined) {
            ctx.globalAlpha = 0.18;
            dot(x * width, top + 0.4, r + 0.9, ink);
            ctx.globalAlpha = 1;
          }
          dot(x * width, top, r, fall ? "#fff" : ink);
        }
      }
      if (fall) {
        canvas.style.animationDuration = `${height / fall}s`;
      }
    };
    const observer = new ResizeObserver(draw);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [dots, count, fall, outlined, mode]);

  return <canvas ref={ref} className={className} />;
}
