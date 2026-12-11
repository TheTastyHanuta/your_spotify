import { describe, expect, test } from "vitest";

import { isNavItemActive } from "./isNavItemActive";

describe("isNavItemActive", () => {
  test("root link matches only /", () => {
    expect(isNavItemActive("/", "/")).toBe(true);
    expect(isNavItemActive("/habits", "/")).toBe(false);
    expect(isNavItemActive("/settings/account", "/")).toBe(false);
  });

  test("section links match exact paths and nested sub-routes", () => {
    const sections = [
      "/habits",
      "/taste",
      "/discoveries",
      "/story",
      "/recap",
      "/history",
      "/on-this-day",
      "/top/songs",
      "/top/artists",
      "/top/albums",
    ];
    for (const link of sections) {
      expect(isNavItemActive(link, link)).toBe(true);
      expect(isNavItemActive(`${link}/sub`, link)).toBe(true);
      expect(isNavItemActive(`${link}-other`, link)).toBe(false);
    }
  });

  test("detail routes highlight their corresponding chart link", () => {
    expect(isNavItemActive("/artist/abc", "/top/artists")).toBe(true);
    expect(isNavItemActive("/artist/abc/top", "/top/artists")).toBe(true);
    expect(isNavItemActive("/artist/abc/history", "/top/artists")).toBe(true);
    expect(isNavItemActive("/artist/abc", "/top/albums")).toBe(false);
    expect(isNavItemActive("/artist/abc", "/history")).toBe(false);

    expect(isNavItemActive("/album/def", "/top/albums")).toBe(true);
    expect(isNavItemActive("/album/def/songs", "/top/albums")).toBe(true);
    expect(isNavItemActive("/album/def/history", "/top/albums")).toBe(true);
    expect(isNavItemActive("/album/def", "/top/songs")).toBe(false);

    expect(isNavItemActive("/song/ghi", "/top/songs")).toBe(true);
    expect(isNavItemActive("/song/ghi/history", "/top/songs")).toBe(true);
    expect(isNavItemActive("/song/ghi", "/top/artists")).toBe(false);
  });

  test("prefix collisions on detail routes do not match", () => {
    expect(isNavItemActive("/artists", "/top/artists")).toBe(false);
    expect(isNavItemActive("/albums", "/top/albums")).toBe(false);
    expect(isNavItemActive("/songs", "/top/songs")).toBe(false);
  });
});
