import type {
  GlobeConfig,
  LightingConfig,
  LightingPreset,
  SphereAppearance,
  TileItem,
} from './types';

/**
 * Exact 9 chromatic tile swatches sampled from the user's reference grid,
 * paired with deep dark-palette satin equivalents so dark mode remains cohesive.
 */
export const REFERENCE_TILE_SWATCHES = [
  { name: 'Terracotta', vibrant: '#D45B2C', satin: '#6E321B' },
  { name: 'Ochre Amber', vibrant: '#D4882A', satin: '#6E4919' },
  { name: 'Mustard Gold', vibrant: '#D6B227', satin: '#6E5B17' },
  { name: 'Cerulean', vibrant: '#27A9D6', satin: '#18566D' },
  { name: 'Emerald', vibrant: '#23AE68', satin: '#155A37' },
  { name: 'Sage Lime', vibrant: '#7EC965', satin: '#426835' },
  { name: 'Indigo Violet', vibrant: '#8A58D6', satin: '#472E6E' },
  { name: 'Orchid Purple', vibrant: '#BA52D6', satin: '#5F2B6E' },
  { name: 'Magenta Rose', vibrant: '#DF56CC', satin: '#712C68' },
] as const;

export const DARK_NEUTRAL_SWATCHES = [
  { name: 'Obsidian', hex: '#161920' },
  { name: 'Charcoal', hex: '#1F2229' },
  { name: 'Graphite', hex: '#262B36' },
  { name: 'Deep Navy', hex: '#131B28' },
  { name: 'Basalt Bronze', hex: '#26201B' },
  { name: 'Deep Pine', hex: '#14221D' },
  { name: 'Warm Umber', hex: '#2A1E1A' },
  { name: 'Plum Slate', hex: '#211928' },
  { name: 'Pure Black', hex: '#0D0E12' },
] as const;

export const SPHERE_APPEARANCE_PRESETS: Array<{
  name: string;
  appearance: SphereAppearance;
}> = [
  {
    name: 'Obsidian Satin',
    appearance: {
      emptyTileColor: '#161920',
      emptyTileTexture: 'matte',
      emptyTileFinish: 'satin',
      coreColor: '#0C0E13',
      tileGap: 0.09,
    },
  },
  {
    name: 'Carbon Stealth',
    appearance: {
      emptyTileColor: '#1A1D24',
      emptyTileTexture: 'carbon',
      emptyTileFinish: 'matte',
      coreColor: '#090B0E',
      tileGap: 0.08,
    },
  },
  {
    name: 'Brushed Alloy',
    appearance: {
      emptyTileColor: '#282D38',
      emptyTileTexture: 'brushed',
      emptyTileFinish: 'metallic',
      coreColor: '#101319',
      tileGap: 0.09,
    },
  },
  {
    name: 'Precision Grid',
    appearance: {
      emptyTileColor: '#131B28',
      emptyTileTexture: 'grid',
      emptyTileFinish: 'gloss',
      coreColor: '#0A0E16',
      tileGap: 0.1,
    },
  },
  {
    name: 'Perforated Pine',
    appearance: {
      emptyTileColor: '#14221D',
      emptyTileTexture: 'dots',
      emptyTileFinish: 'satin',
      coreColor: '#0A110E',
      tileGap: 0.09,
    },
  },
];

export const LIGHTING_PRESETS: Record<
  Exclude<LightingPreset, 'custom'>,
  Omit<LightingConfig, 'preset'>
> = {
  'studio-top-side': {
    azimuth: -42,
    elevation: 54,
    intensity: 1.75,
    ambientIntensity: 0.34,
    rimIntensity: 1.15,
    lightColor: '#FFF7EC',
    rimColor: '#9ED8FF',
  },
  'top-zenith': {
    azimuth: 0,
    elevation: 86,
    intensity: 2.0,
    ambientIntensity: 0.24,
    rimIntensity: 0.55,
    lightColor: '#FFFFFF',
    rimColor: '#D4A56A',
  },
  'left-rim': {
    azimuth: -88,
    elevation: 12,
    intensity: 1.9,
    ambientIntensity: 0.22,
    rimIntensity: 1.35,
    lightColor: '#FFE8C8',
    rimColor: '#67C8F0',
  },
  'right-rim': {
    azimuth: 88,
    elevation: 12,
    intensity: 1.9,
    ambientIntensity: 0.22,
    rimIntensity: 1.35,
    lightColor: '#D4EEFF',
    rimColor: '#E59B56',
  },
  'dual-sides': {
    azimuth: -86,
    elevation: 6,
    intensity: 1.5,
    ambientIntensity: 0.18,
    rimIntensity: 1.85,
    lightColor: '#F6B46C',
    rimColor: '#5BC2E7',
  },
};

export function pickRandomReferenceColor(style: 'reference-vibrant' | 'dark-satin', index?: number): string {
  const pool = REFERENCE_TILE_SWATCHES;
  const chosen =
    typeof index === 'number'
      ? pool[((index % pool.length) + pool.length) % pool.length]
      : pool[Math.floor(Math.random() * pool.length)];
  return style === 'dark-satin' ? chosen.satin : chosen.vibrant;
}

export function randomizeTilesFromReference(
  tiles: TileItem[],
  style: 'reference-vibrant' | 'dark-satin'
): TileItem[] {
  // Shuffle swatches so adjacent tiles vary cleanly while keeping every hue from the reference
  const shuffled = [...REFERENCE_TILE_SWATCHES].sort(() => Math.random() - 0.5);
  return tiles.map((tile, idx) => {
    const swatch = shuffled[idx % shuffled.length];
    return {
      ...tile,
      color: style === 'dark-satin' ? swatch.satin : swatch.vibrant,
    };
  });
}

export function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#F4F4F6';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.76 ? '#111318' : '#F8F9FB';
}

export function createDefaultTiles(): TileItem[] {
  return [];
}

export function createDefaultConfig(): GlobeConfig {
  return {
    configVersion: 3,
    tiles: createDefaultTiles(),
    layoutMode: 'auto',
    paletteStyle: 'reference-vibrant',
    globeSize: 272,
    alwaysOnTop: false,
    launchAtCenterOnStart: true,
    lockPosition: false,
    launchOnDoubleClick: false,
    scrollToSpin: true,
    autoStart: false,
    autoUpdate: true,
    slideOutOnLaunch: true,
    slideDurationMs: 460,
    appearance: {
      emptyTileColor: '#161920',
      emptyTileTexture: 'matte',
      emptyTileFinish: 'satin',
      coreColor: '#0C0E13',
      tileGap: 0.09,
    },
    lighting: {
      preset: 'studio-top-side',
      ...LIGHTING_PRESETS['studio-top-side'],
    },
    idleSpinSpeed: 0,
    idleSpinDirection: 1,
    idleSpinPitch: 0,
    showTileLabelsOnHover: true,
    searchShortcut: 'CommandOrControl+Shift+Space',
    resetRotationShortcut: 'CommandOrControl+Shift+R',
    helpShortcut: 'CommandOrControl+Shift+H',
    exitShortcut: 'CommandOrControl+Shift+Q',
  };
}
