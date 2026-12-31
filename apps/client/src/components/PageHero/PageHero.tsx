import clsx from "clsx";
import { ReactNode, useState } from "react";
import { useSelector } from "react-redux";

import {
  useApplyTint,
  useCoverColor,
} from "../../services/hooks/useCoverColor";
import { IntervalDetail } from "../../services/intervals";
import { setDataInterval } from "../../services/redux/modules/user/reducer";
import {
  selectAtmosphere,
  selectIntervalDetail,
  selectSnowing,
} from "../../services/redux/modules/user/selector";
import { intervalDetailToRedux } from "../../services/redux/modules/user/utils";
import { useAppDispatch } from "../../services/redux/tools";
import { PartOfDay } from "../../services/traits";
import { SpotifyImage } from "../../services/types";
import Sky from "../Atmosphere/Sky";
import Snow from "../Atmosphere/Snow";
import SnowCap from "../Atmosphere/SnowCap";
import IdealImage from "../IdealImage";
import { IntervalSelector } from "../IntervalSelector";
import StatusStrip from "../StatusStrip";

import s from "./index.module.css";

interface PageHeroProps {
  // Page name in the title row; empty on detail pages
  title: string;
  hideInterval?: boolean;
  // Left of the title, e.g. a link back to the list on detail pages
  crumb?: ReactNode;
  // The lead item's images: its cover is shown and tints the page
  images?: SpotifyImage[] | null;
  round?: boolean;
  name?: ReactNode;
  // Plain name for the tooltip when the name is cut off
  nameText?: string;
  // One line under the name: what the item is, then its numbers
  meta?: ReactNode;
  aside?: ReactNode;
  // Buttons at the right of the title row, e.g. an item's menu
  actions?: ReactNode;
  // Shown instead of the lead item when there is none
  empty?: ReactNode;
  // Shown across the full width in place of the lead item, like the world map
  children?: ReactNode;
  // With children: the images that can tint the page, the first with a colour
  // does
  tintImages?: (SpotifyImage[] | null)[];
  // Shorter header for utility pages like Settings
  compact?: boolean;
  // The part of the day the page is about, shown as a sky
  sky?: PartOfDay["key"];
}

export default function PageHero({
  title,
  hideInterval,
  crumb,
  images,
  round,
  name,
  nameText,
  meta,
  aside,
  actions,
  empty,
  children,
  tintImages = name === undefined ? [] : [images ?? null],
  compact,
  sky,
}: PageHeroProps) {
  const dispatch = useAppDispatch();
  const intervalDetail = useSelector(selectIntervalDetail);
  const atmosphere = useSelector(selectAtmosphere);
  const snowing = useSelector(selectSnowing);

  // Spotify lists images largest first; the smallest is enough for a colour
  useApplyTint(useCoverColor(tintImages.map((image) => image?.at(-1)?.url)));

  // E.g. a profile picture on Facebook's servers, which the page may not load
  const smallest = images?.at(-1)?.url;
  const [failedImage, setFailedImage] = useState<string>();
  const hasImage = smallest !== undefined && smallest !== failedImage;

  const changeInterval = (newInterval: IntervalDetail) => {
    dispatch(setDataInterval(intervalDetailToRedux(newInterval)));
  };

  const coverClass = clsx(s.cover, round && s.round);
  const cover =
    images && hasImage ? (
      <IdealImage
        images={images}
        size={compact ? 56 : round ? 150 : 112}
        className={s.image}
        alt=""
        onError={() => setFailedImage(smallest)}
      />
    ) : (
      // The name's initial, like the account avatar
      <div className={s.nocover} aria-hidden>
        {nameText?.[0]?.toUpperCase()}
      </div>
    );

  return (
    <>
      <header
        className={clsx(
          s.root,
          compact && s.compact,
          children && s.full,
          "page-hero",
        )}>
        {sky && atmosphere !== "off" && <Sky key={sky} part={sky} />}
        {snowing && <Snow />}
        <div className={s.titlerow}>
          {crumb && <div className={s.crumb}>{crumb}</div>}
          {title && <h1 className={s.title}>{title}</h1>}
          {actions && <div className={s.interval}>{actions}</div>}
          {!hideInterval && (
            <div className={s.interval}>
              <IntervalSelector
                value={intervalDetail}
                onChange={changeInterval}
              />
            </div>
          )}
        </div>
        {children ? (
          children
        ) : name === undefined ? (
          empty && <p className={s.empty}>{empty}</p>
        ) : (
          <div className={s.lead}>
            {snowing ? (
              <SnowCap round={round} className={coverClass}>
                {cover}
              </SnowCap>
            ) : (
              <div className={coverClass}>{cover}</div>
            )}
            <div className={s.texts}>
              <div className={s.name} title={nameText}>
                {name}
              </div>
              {meta && (
                <div className={clsx(s.meta, sky && s.short)}>{meta}</div>
              )}
            </div>
            {aside && <div className={s.aside}>{aside}</div>}
          </div>
        )}
      </header>
      <StatusStrip />
    </>
  );
}
