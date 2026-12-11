const DETAIL_PREFIX_BY_LINK: Record<string, string> = {
  "/top/artists": "/artist/",
  "/top/albums": "/album/",
  "/top/songs": "/song/",
};

export function isNavItemActive(pathname: string, link: string): boolean {
  if (link === "/") {
    return pathname === "/";
  }
  if (pathname === link || pathname.startsWith(`${link}/`)) {
    return true;
  }
  const detailPrefix = DETAIL_PREFIX_BY_LINK[link];
  return detailPrefix !== undefined && pathname.startsWith(detailPrefix);
}
