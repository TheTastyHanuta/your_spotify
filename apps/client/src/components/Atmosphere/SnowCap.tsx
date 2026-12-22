import clsx from "clsx";
import { ReactNode, useState } from "react";

import s from "./index.module.css";

// Drawn on a 100×100 cover. back: the snow above the edge, behind the cover.
// front: the part hanging over it.
const CAPS = {
  round: {
    back: "M8.2 24.4Q8.2 24.4 9.2 21.5Q10.1 18.7 11.5 16.1Q12.8 13.4 14.7 11Q16.5 8.6 18.8 6.6Q21.2 4.7 23.8 3.2Q26.5 1.7 29.2 0.4Q32 -1 34.8 -2.3Q37.6 -3.6 40.7 -4.6Q43.7 -5.5 46.8 -5.6Q50 -5.8 53.1 -5.2Q56.2 -4.6 59.2 -3.7Q62.2 -2.9 65.2 -2.1Q68.1 -1.2 71 -0.2Q73.9 0.9 76.5 2.6Q79 4.3 81.2 6.6Q83.3 8.9 85 11.3Q86.8 13.8 88.3 16.3Q89.9 18.8 90.8 21.6L91.8 24.4Z",
    front:
      "M6.5 23.3A51 51 0 0 1 93.5 23.3L93.2 23.5Q93.2 23.5 91.1 21.5Q89 19.5 87.2 17.3Q85.3 15.2 83.1 13.5Q80.9 11.8 78.2 10.9Q75.4 10.1 72.9 9Q70.5 8 68.3 6.3Q66.1 4.6 63.5 3.8Q60.9 2.9 58 3.5Q55.2 4.1 52.6 4.2Q50 4.4 47.3 3.5Q44.6 2.7 41.9 2.7Q39.1 2.8 36.7 4.3Q34.3 5.8 32 7Q29.6 8.2 26.9 8.7Q24.1 9.3 21.5 10.4Q18.9 11.6 17 13.6Q15 15.6 13.1 17.6Q11.1 19.5 8.9 21.5L6.8 23.5Z",
  },
  square: {
    back: "M0 4Q-0.2 -1.6 5 -2.2Q10.5 -2.4 13.8 -2.4Q17.1 -2.4 20.4 -3.1Q23.7 -3.8 26.9 -4.1Q30.2 -4.3 33.5 -4.3Q36.8 -4.2 40.1 -5.1Q43.4 -6.1 46.7 -6.9Q50 -7.7 53.3 -7.1Q56.6 -6.4 59.9 -5.8Q63.2 -5.2 66.5 -5.3Q69.8 -5.3 73.1 -4.6Q76.4 -3.9 79.6 -3Q82.9 -2 86.2 -2Q91 -2.2 95 -2Q100.2 -1.4 100 4Z",
    front:
      "M0 -1L100 -1L100 3.6Q92 3 86.2 5.2Q82.9 6.4 79.6 5.9Q76.4 5.4 73.1 4.5Q69.8 3.5 66.5 4.5Q63.2 5.6 59.9 6.9Q56.6 8.2 53.3 7.2Q50 6.2 46.7 4.9Q43.4 3.7 40.1 4.7Q36.8 5.7 33.5 6.7Q30.2 7.7 26.9 6.5Q23.7 5.3 20.4 4.1Q17.1 3 13.8 3.5Q8 4.6 0 3.8Z",
  },
};

// When the first cover of this visit began to collect snow: every page has a
// new cover, which would never get to a full cap from zero
let firstSnow: number | undefined;

interface SnowCapProps {
  round?: boolean;
  className?: string;
  children: ReactNode;
}

// Snow settling on a cover over a minute; it slides off when hovered
export default function SnowCap({ round, className, children }: SnowCapProps) {
  const [since, setSince] = useState(() => (firstSnow ??= Date.now()));
  // Read once per cap, or every render would restart the animation
  const [delay, setDelay] = useState(() => (since - Date.now()) / 1000);
  const [sliding, setSliding] = useState(false);
  const cap = CAPS[round ? "round" : "square"];

  const settleAgain = () => {
    setSince(Date.now());
    setDelay(0);
    setSliding(false);
  };
  const layer = {
    className: clsx(s.cap, round && s.round, sliding && s.sliding),
    "aria-hidden": true,
    style: { "--settled": `${delay}s` } as React.CSSProperties,
  };

  // Whole elements move, not shapes in an SVG: the browser would lay those out
  // again for every frame
  return (
    <div className={className} onPointerEnter={() => setSliding(true)}>
      <div key={`back${since}`} {...layer}>
        <svg className={s.back} viewBox="0 0 100 100">
          <path d={cap.back} fill="#fff" />
        </svg>
      </div>
      {children}
      <div
        key={`front${since}`}
        {...layer}
        className={clsx(layer.className, s.over)}
        onAnimationEnd={(event) => {
          // The slide, not the settling of the snow inside
          if (event.target === event.currentTarget) {
            settleAgain();
          }
        }}>
        <svg className={s.front} viewBox="0 0 100 100">
          <path className={s.shade} d={cap.front} />
          <path d={cap.front} fill="#fff" />
        </svg>
      </div>
    </div>
  );
}
