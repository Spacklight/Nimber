export interface WallpaperOption {
  id: string;
  name: string;
  subtitle: string;
  imageUrl: string | null;
  gradientCss: string;
}

export const WALLPAPERS: WallpaperOption[] = [
  {
    id: 'alpine-dusk',
    name: 'Alpine Dusk',
    subtitle: 'High-altitude ridge at twilight',
    imageUrl: '/src/assets/images/wallpaper_alpine_dusk_1797488052181.jpg',
    gradientCss: 'linear-gradient(145deg, #0f172a 0%, #1e293b 50%, #334155 100%)',
  },
  {
    id: 'nordic-fjord',
    name: 'Nordic Fjord',
    subtitle: 'Still obsidian water and silver mist',
    imageUrl: '/src/assets/images/wallpaper_nordic_fjord_1797488049939.jpg',
    gradientCss: 'linear-gradient(145deg, #090d16 0%, #172033 55%, #1e293b 100%)',
  },
  {
    id: 'studio-daylight',
    name: 'Studio Daylight',
    subtitle: 'Architectural frosted glass and limestone',
    imageUrl: '/src/assets/images/wallpaper_studio_daylight_1797488050777.jpg',
    gradientCss: 'linear-gradient(145deg, #e2e8f0 0%, #f1f5f9 55%, #cbd5e1 100%)',
  },
  {
    id: 'obsidian-slate',
    name: 'Obsidian Slate',
    subtitle: 'Minimalist dark workspace surface',
    imageUrl: null,
    gradientCss: 'radial-gradient(circle at 20% 20%, #1e293b 0%, #0f172a 55%, #020617 100%)',
  },
  {
    id: 'alabaster-mist',
    name: 'Alabaster Mist',
    subtitle: 'Clean daylight workspace surface',
    imageUrl: null,
    gradientCss: 'radial-gradient(circle at 80% 15%, #f8fafc 0%, #e2e8f0 60%, #cbd5e1 100%)',
  },
];

export function getWallpaperById(id: string): WallpaperOption {
  return WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];
}
