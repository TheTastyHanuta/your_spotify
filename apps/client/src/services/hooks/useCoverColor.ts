import { useTheme } from "@mui/material";
import { useEffect, useState } from "react";

import { dominantColor, Rgb, tintFor } from "../coverColor";

// Per image URL, for the whole session
const cache = new Map<string, Rgb | null>();

function readColor(url: string) {
  return new Promise<Rgb | null>((resolve) => {
    const img = new Image();
    // i.scdn.co sends Access-Control-Allow-Origin: *
    img.crossOrigin = "anonymous";
    img.onload = () => {
      let result: Rgb | null = null;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(img, 0, 0, 24, 24);
          result = dominantColor(ctx.getImageData(0, 0, 24, 24).data);
        }
      } catch {
        // A canvas tainted by an image without CORS can't be read
      }
      cache.set(url, result);
      resolve(result);
    };
    img.onerror = () => {
      cache.set(url, null);
      resolve(null);
    };
    img.src = url;
  });
}

// The colour as far as the covers were read before
function cachedColor(urls: string[]) {
  for (const url of urls) {
    const rgb = cache.get(url);
    if (rgb !== null) return rgb;
  }
  return null;
}

// The main colour of the first cover that has one: black and white covers
// have none
export function useCoverColor(covers: (string | undefined)[]): Rgb | null {
  const urls = covers.filter((url) => url !== undefined);
  const [rgb, setRgb] = useState<Rgb | null>(() => cachedColor(urls) ?? null);
  useEffect(() => {
    // Neutral until the new cover is read, never the previous cover's colour
    const known = cachedColor(urls);
    setRgb(known ?? null);
    let stale = false;
    async function read() {
      for (const url of urls) {
        const result = cache.has(url) ? cache.get(url) : await readColor(url);
        if (stale) return;
        if (result) {
          setRgb(result);
          return;
        }
      }
    }
    if (known === undefined) {
      read().catch(console.error);
    }
    return () => {
      stale = true;
    };
    // The array is new on every render, its covers are not
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urls.join(" ")]);
  return rgb;
}

// The tint lives on :root so the sidebar and the page share it
export function useApplyTint(rgb: Rgb | null) {
  const mode = useTheme().palette.mode;
  useEffect(() => {
    const t = tintFor(rgb, mode);
    const { style } = document.documentElement;
    style.setProperty("--tint", t.tint);
    style.setProperty("--tint-deep", t.deep);
    style.setProperty("--tint-mid", t.mid);
    style.setProperty("--tint-bar", t.bar);
  }, [rgb, mode]);
  // Pages without a hero fall back to the neutral colours from index.css
  useEffect(
    () => () => {
      const { style } = document.documentElement;
      ["--tint", "--tint-deep", "--tint-mid", "--tint-bar"].forEach((name) =>
        style.removeProperty(name),
      );
    },
    [],
  );
}
