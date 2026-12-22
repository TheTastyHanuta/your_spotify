import clsx from "clsx";
import { ReactNode } from "react";

import { PartOfDay } from "../../services/traits";
import Particles from "./Particles";

import s from "./index.module.css";

const SKIES: Record<PartOfDay["key"], ReactNode> = {
  morning: (
    <>
      <div className={s.glow} />
      <div className={s.sun} />
      <svg className={s.birds} width="46" height="24">
        <path d="M2 9 Q7 3 11 9 Q15 3 20 9" />
        <path d="M28 18 Q32 13 35 18 Q38 13 42 18" />
      </svg>
    </>
  ),
  afternoon: (
    <>
      <div className={s.halo} />
      <div className={s.sun} />
      <div className={s.cloud} />
      <div className={s.cloud} />
      <div className={s.cloud} />
    </>
  ),
  evening: (
    <>
      <div className={s.glow} />
      <div className={s.sun} />
      <div className={s.horizon} />
      <div className={s.fireflies} />
      <div className={s.fireflies} />
      <div className={s.fireflies} />
    </>
  ),
  night: (
    <>
      <Particles count={28} radius={1.25} className={s.stars} />
      <Particles count={44} radius={0.85} className={s.stars} />
      <Particles count={64} radius={0.55} className={s.stars} />
      <div className={s.moon} />
      <div className={s.shootingStar} />
    </>
  ),
};

// The sky at a part of the day, behind the content of its positioned parent
export default function Sky({ part }: { part: PartOfDay["key"] }) {
  return (
    <div className={clsx(s.layer, s[part])} aria-hidden>
      {SKIES[part]}
    </div>
  );
}
