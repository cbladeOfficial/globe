import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Compass,
  Crosshair,
  EyeOff,
  Grid2x2,
  Layers,
  Lock,
  MoveHorizontal,
  Palette,
  Pencil,
  Pin,
  Plus,
  Power,
  RotateCcw,
  Search,
  Shuffle,
  Sliders,
  Sun,
} from 'lucide-react';
import {
  createDefaultConfig,
  LIGHTING_PRESETS,
  randomizeTilesFromReference,
} from '../shared/palette';
import type { GlobeConfig, LayoutMode, LightingPreset, PaletteStyle } from '../shared/types';
import './menu.css';

declare global {
  interface Window {
    globeAPI?: import('../../electron/preload').GlobeAPI;
  }
}

const LIGHTING_CHIPS: Array<{ id: Exclude<LightingPreset, 'custom'>; label: string }> = [
  { id: 'studio-top-side', label: 'Studio' },
  { id: 'top-zenith', label: 'Top' },
  { id: 'left-rim', label: 'Left' },
  { id: 'right-rim', label: 'Right' },
  { id: 'dual-sides', label: 'Sides' },
];

const LAYOUT_CHIPS: Array<{ id: LayoutMode; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'square', label: 'Square' },
  { id: 'brick', label: 'Brick' },
];

function formatShortKey(acc: string): string {
  return acc
    .replace('CommandOrControl', 'Ctrl')
    .replace('Shift', 'Shift')
    .replace('Alt', 'Alt');
}

export const MenuApp: React.FC = () => {
  const [config, setConfig] = useState<GlobeConfig>(() => createDefaultConfig());
  const [hoveredTileId, setHoveredTileId] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState<number>(1);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const pendingRequestRef = useRef<number | null>(null);

  useEffect(() => {
    const api = window.globeAPI;
    if (!api) return;

    api.getConfig().then(setConfig);
    const offCfg = api.onConfigUpdated(setConfig);
    const offOpen = api.onMenuOpened((payload) => {
      pendingRequestRef.current = payload.requestId ?? null;
      setConfig(payload.config);
      setHoveredTileId(payload.hoveredTileId ?? null);
      setOpenKey((k) => k + 1);
    });
    const offPrepare = api.onMenuPreparePaint((requestId) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          api.notifyMenuPainted(requestId);
        });
      });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        return;
      }
      if (e.key === 'Escape') {
        api.closeContextMenu();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      offCfg();
      offOpen();
      offPrepare();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useLayoutEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const w = Math.ceil(Math.max(el.scrollWidth, rect.width));
    const h = Math.ceil(rect.height);
    if (h <= 0 || w <= 0) return;

    const reqId = pendingRequestRef.current;
    if (reqId !== null) {
      pendingRequestRef.current = null;
      window.globeAPI?.notifyMenuReady(reqId, w, h);
    }
  }, [openKey, hoveredTileId]);

  const hoveredTile = hoveredTileId
    ? config.tiles.find((t) => t.id === hoveredTileId) ?? null
    : null;

  const updateConfig = async (next: GlobeConfig) => {
    setConfig(next);
    await window.globeAPI?.saveConfig(next);
  };

  const setLightingPreset = (preset: Exclude<LightingPreset, 'custom'>) => {
    updateConfig({
      ...config,
      lighting: {
        preset,
        ...LIGHTING_PRESETS[preset],
      },
    });
  };

  const setLayoutMode = (layoutMode: LayoutMode) => {
    updateConfig({ ...config, layoutMode });
  };

  const close = () => window.globeAPI?.closeContextMenu();

  return (
    <div
      ref={shellRef}
      className="mac-menu-shell"
      role="menu"
      aria-label="Globe Context Menu"
    >
      <div className="mac-menu-header">
        <span className="mac-menu-brand">
          <span className="mac-brand-mark" />
          GLOBE
        </span>
        <span className="mac-menu-meta">
          {config.tiles.length > 60
            ? `60 + ${config.tiles.length - 60}`
            : `${config.tiles.length} ${config.tiles.length === 1 ? 'tile' : 'tiles'}`}
        </span>
      </div>

      {hoveredTile && (
        <>
          <button
            type="button"
            className="mac-menu-item is-accent"
            onClick={() => {
              window.globeAPI?.openStudio(hoveredTile.id);
              close();
            }}
          >
            <Pencil size={14} strokeWidth={1.75} className="lucide-icon" />
            <span className="mac-item-label">Edit &ldquo;{hoveredTile.label}&rdquo;</span>
          </button>
          <div className="mac-menu-sep" />
        </>
      )}

      <button
        type="button"
        className="mac-menu-item"
        onClick={() => {
          close();
          window.globeAPI?.openSearchOverlay();
        }}
      >
        <Search size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Search Tiles & Commands...</span>
        <span className="mac-shortcut-hint">
          {formatShortKey(config.searchShortcut || 'CommandOrControl+Shift+Space')}
        </span>
      </button>

      <button
        type="button"
        className="mac-menu-item"
        onClick={() => {
          window.globeAPI?.openStudio('__new__');
          close();
        }}
      >
        <Plus size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Add App or Command...</span>
      </button>

      <button
        type="button"
        className="mac-menu-item"
        onClick={() => {
          window.globeAPI?.openStudio(null);
          close();
        }}
      >
        <Sliders size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Open Globe Studio</span>
      </button>

      <div className="mac-menu-sep" />

      <div className="mac-menu-section">
        <div className="mac-section-title">
          <Sun size={12} strokeWidth={1.75} className="lucide-icon" />
          <span>Lighting</span>
        </div>
        <div className="mac-chip-row">
          {LIGHTING_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className={`mac-chip ${config.lighting.preset === chip.id ? 'is-active' : ''}`}
              onClick={() => setLightingPreset(chip.id)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mac-menu-section">
        <div className="mac-section-title">
          <Grid2x2 size={12} strokeWidth={1.75} className="lucide-icon" />
          <span>Tile Layout</span>
        </div>
        <div className="mac-chip-row">
          {LAYOUT_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className={`mac-chip ${config.layoutMode === chip.id ? 'is-active' : ''}`}
              onClick={() => setLayoutMode(chip.id)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        className="mac-menu-item"
        onClick={async () => {
          const updated = {
            ...config,
            tiles: randomizeTilesFromReference(config.tiles, config.paletteStyle),
          };
          await updateConfig(updated);
        }}
      >
        <Shuffle size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Randomize Tile Colors</span>
      </button>

      <button
        type="button"
        className="mac-menu-item"
        onClick={() => {
          const nextStyle: PaletteStyle =
            config.paletteStyle === 'reference-vibrant' ? 'dark-satin' : 'reference-vibrant';
          const updated = {
            ...config,
            paletteStyle: nextStyle,
            tiles: randomizeTilesFromReference(config.tiles, nextStyle),
          };
          updateConfig(updated);
        }}
      >
        <Palette size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">
          Color Style: {config.paletteStyle === 'reference-vibrant' ? 'Vibrant' : 'Dark'}
        </span>
      </button>

      <div className="mac-menu-sep" />

      <button
        type="button"
        className="mac-menu-item"
        onClick={async () => {
          const res = await window.globeAPI?.toggleAutoStart(!config.autoStart);
          if (res) setConfig(res);
        }}
      >
        <Layers size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Auto-Start with Desktop</span>
        {config.autoStart && <Check size={13} strokeWidth={2} className="mac-check" />}
      </button>

      <button
        type="button"
        className="mac-menu-item"
        onClick={() => updateConfig({ ...config, alwaysOnTop: !config.alwaysOnTop })}
      >
        <Pin size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Float Above Windows</span>
        {config.alwaysOnTop && <Check size={13} strokeWidth={2} className="mac-check" />}
      </button>

      <button
        type="button"
        className="mac-menu-item"
        onClick={() => updateConfig({ ...config, lockPosition: !config.lockPosition })}
      >
        <Lock size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Lock Desktop Position</span>
        {config.lockPosition && <Check size={13} strokeWidth={2} className="mac-check" />}
      </button>

      <button
        type="button"
        className="mac-menu-item"
        onClick={() => {
          window.globeAPI?.resetGlobeRotation();
          close();
        }}
      >
        <Compass size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Reset Rotation</span>
        <span className="mac-shortcut-hint">
          {formatShortKey(config.resetRotationShortcut || 'CommandOrControl+Shift+R')}
        </span>
      </button>

      <button
        type="button"
        className="mac-menu-item"
        onClick={() => {
          window.globeAPI?.replaySlideOut();
          close();
        }}
      >
        <MoveHorizontal size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Replay Slide-In</span>
      </button>

      <button
        type="button"
        className="mac-menu-item"
        onClick={async () => {
          await window.globeAPI?.resetWindowPosition();
          close();
        }}
      >
        <Crosshair size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Center on Screen</span>
      </button>

      <div className="mac-menu-sep" />

      <button
        type="button"
        className="mac-menu-item"
        onClick={() => {
          window.globeAPI?.openHelp();
          close();
        }}
      >
        <BookOpen size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Help & Shortcuts...</span>
        <span className="mac-shortcut-hint">
          {formatShortKey(config.helpShortcut || 'CommandOrControl+Shift+H')}
        </span>
      </button>

      <button
        type="button"
        className="mac-menu-item"
        onClick={() => {
          window.globeAPI?.hideGlobe();
          close();
        }}
      >
        <EyeOff size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Hide Globe to Tray</span>
      </button>

      <button
        type="button"
        className="mac-menu-item is-danger"
        onClick={() => window.globeAPI?.quitApp()}
      >
        <Power size={14} strokeWidth={1.75} className="lucide-icon" />
        <span className="mac-item-label">Exit Globe</span>
        <span className="mac-shortcut-hint">
          {formatShortKey(config.exitShortcut || 'CommandOrControl+Shift+Q')}
        </span>
        <RotateCcw size={12} strokeWidth={1.5} style={{ display: 'none' }} />
      </button>
    </div>
  );
};
