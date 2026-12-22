import { useTheme } from "@mui/material";
import clsx from "clsx";

import Particles from "./Particles";

import s from "./index.module.css";

// Near flakes are bigger, brighter and faster
const LAYERS = [
  { count: 22, radius: 2.3, fall: 20, className: s.near },
  { count: 40, radius: 1.5, fall: 13, className: s.middle },
  { count: 60, radius: 1, fall: 8, className: s.far },
];

// Snow falling behind the content of its positioned parent
export default function Snow() {
  const light = useTheme().palette.mode === "light";
  return (
    <div className={clsx(s.layer, s.snow)} aria-hidden>
      {LAYERS.map(({ className, ...layer }) => (
        <div key={layer.count} className={clsx(s.sway, className)}>
          <Particles {...layer} outlined={light} className={s.falling} />
        </div>
      ))}
    </div>
  );
}
