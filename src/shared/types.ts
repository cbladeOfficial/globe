export type TileIconMode = 'app-icon' | 'text' | 'stock' | 'custom-image';

export type TileLaunchKind = 'app' | 'command' | 'url' | 'folder';

export interface TileItem {
  id: string;
  label: string;
  kind: TileLaunchKind;
  target: string;
  args?: string;
  workingDir?: string;
  iconMode: TileIconMode;
  iconDataUrl?: string;
  stockIconName?: string;
  stockIconSvg?: string;
  textGlyph?: string;
  color: string;
  textColor?: string;
  /** Whether tile is eligible to appear on the 3D sphere (false = search-only) */
  pinned?: boolean;
}

export type LightingPreset =
  | 'studio-top-side'
  | 'top-zenith'
  | 'left-rim'
  | 'right-rim'
  | 'dual-sides'
  | 'custom';

export interface LightingConfig {
  preset: LightingPreset;
  azimuth: number;
  elevation: number;
  intensity: number;
  ambientIntensity: number;
  rimIntensity: number;
  lightColor: string;
  rimColor: string;
}

export type LayoutMode = 'auto' | 'square' | 'brick';

export type PaletteStyle = 'reference-vibrant' | 'dark-satin';

export interface GlobeConfig {
  configVersion?: number;
  tiles: TileItem[];
  layoutMode: LayoutMode;
  paletteStyle: PaletteStyle;
  globeSize: number;
  alwaysOnTop: boolean;
  launchAtCenterOnStart: boolean;
  autoStart: boolean;
  autoUpdate: boolean;
  slideOutOnLaunch: boolean;
  slideDurationMs: number;
  lighting: LightingConfig;
  windowPosition?: { x: number; y: number };
  idleSpinSpeed: number;
  idleSpinDirection: 1 | -1;
  idleSpinPitch: number;
  showTileLabelsOnHover: boolean;
  searchShortcut: string;
  resetRotationShortcut: string;
  helpShortcut: string;
  exitShortcut: string;
}

export interface OtaUpdateStatus {
  state:
    | 'idle'
    | 'disabled'
    | 'checking'
    | 'available'
    | 'not-available'
    | 'downloading'
    | 'downloaded'
    | 'error';
  currentVersion: string;
  version?: string;
  progress?: number;
  message?: string;
}

export interface ContextMenuPayload {
  screenX: number;
  screenY: number;
  hoveredTileId?: string | null;
}

export interface LaunchResult {
  ok: boolean;
  error?: string;
}

export interface ExtractedFileInfo {
  target: string;
  label: string;
  kind: TileLaunchKind;
  iconDataUrl?: string;
}
