const themeRoot = "/themes/fuyukawa-kagari";

export function kagariAsset(path: string) {
  return `${themeRoot}/assets/${path.replace(/^\/+/, "")}`;
}

export const kagariAssets = {
  favicon: "/brand/ego-32.png",
  appleTouchIcon: "/brand/ego-touch.png",
  brand: "/brand/ego.svg",
  scrollPig: kagariAsset("mini-pig-scroll.webp"),
  profile: kagariAsset("profile.webp"),
  heroWallpaper: kagariAsset("hero-wallpaper.webp"),
  pageBackground: kagariAsset("fuyukawa-kagari-bg.webp"),
  notFound: kagariAsset("legacy/404.webp"),
  musicManifest: `${themeRoot}/music/manifest.json`
} as const;
