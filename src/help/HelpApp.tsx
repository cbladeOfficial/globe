import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Command,
  Compass,
  Grid2x2,
  Keyboard,
  Minus,
  Monitor,
  MousePointer,
  Search,
  Sliders,
  Sun,
  X,
} from 'lucide-react';
import { createDefaultConfig } from '../shared/palette';
import type { GlobeConfig } from '../shared/types';
import './help.css';

declare global {
  interface Window {
    globeAPI?: import('../../electron/preload').GlobeAPI;
  }
}

export const HelpApp: React.FC = () => {
  const [config, setConfig] = useState<GlobeConfig>(() => createDefaultConfig());

  useEffect(() => {
    const api = window.globeAPI;
    if (!api) return;
    api.getConfig().then(setConfig);
    return api.onConfigUpdated(setConfig);
  }, []);

  const fmt = (acc: string) => acc.replace('CommandOrControl', 'Ctrl / Cmd');

  return (
    <div className="help-root">
      <header className="help-titlebar">
        <div className="help-brand">
          <BookOpen size={16} strokeWidth={1.75} className="lucide-icon help-brand-ico" />
          <span className="help-brand-title">Globe Reference Guide</span>
          <span className="help-version-pill">Local Offline Docs</span>
        </div>

        <div className="help-actions">
          <button
            type="button"
            className="help-studio-btn"
            onClick={() => window.globeAPI?.openStudio(null)}
          >
            <Sliders size={13} strokeWidth={1.75} />
            <span>Open Studio</span>
          </button>
          <button
            type="button"
            className="win-ctrl-btn"
            aria-label="Minimize Help"
            onClick={() => window.globeAPI?.minimizeHelp()}
          >
            <Minus size={14} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="win-ctrl-btn is-close"
            aria-label="Close Help"
            onClick={() => window.globeAPI?.closeHelp()}
          >
            <X size={14} strokeWidth={1.75} />
          </button>
        </div>
      </header>

      <main className="help-scroll">
        <section className="help-hero-card">
          <h1>Desktop Spherical Shortcut & Command Launcher</h1>
          <p>
            Globe sits cleanly on your desktop behind open application windows, mapping shortcuts,
            folders, URLs, and shell commands onto a 3D rotatable sphere with directional lighting.
          </p>
        </section>

        <div className="help-grid">
          <section className="help-card">
            <div className="help-card-head">
              <MousePointer size={15} strokeWidth={1.75} className="lucide-icon" />
              <h2>Mouse & Sphere Controls</h2>
            </div>
            <div className="help-list">
              <div className="help-row">
                <span className="help-key">Left Click + Drag / Mouse Wheel</span>
                <span className="help-desc">Spin the sphere freely in any direction (Shift + Wheel tilts up/down).</span>
              </div>
              <div className="help-row">
                <span className="help-key">Left Click (or Double-Click) Tile</span>
                <span className="help-desc">Launch the tile application, folder, URL, or command.</span>
              </div>
              <div className="help-row">
                <span className="help-key">Right Click + Drag</span>
                <span className="help-desc">Reposition the globe anywhere on your desktop (unless locked).</span>
              </div>
              <div className="help-row">
                <span className="help-key">Alt + Right Click + Drag</span>
                <span className="help-desc">Rotate the globe horizontally around its vertical axis.</span>
              </div>
              <div className="help-row">
                <span className="help-key">Right Click</span>
                <span className="help-desc">Open the frosted quick context menu.</span>
              </div>
            </div>
          </section>

          <section className="help-card">
            <div className="help-card-head">
              <Keyboard size={15} strokeWidth={1.75} className="lucide-icon" />
              <h2>Keyboard Shortcuts</h2>
            </div>
            <div className="help-list">
              <div className="help-row">
                <span className="help-key">{fmt(config.searchShortcut)}</span>
                <span className="help-desc">Toggle the centered search box over the globe.</span>
              </div>
              <div className="help-row">
                <span className="help-key">{fmt(config.resetRotationShortcut)}</span>
                <span className="help-desc">Smoothly reset the sphere back to its initial angle.</span>
              </div>
              <div className="help-row">
                <span className="help-key">{fmt(config.helpShortcut)} / F1</span>
                <span className="help-desc">Open this local Help & Shortcuts reference window.</span>
              </div>
              <div className="help-row">
                <span className="help-key">{fmt(config.exitShortcut || 'CommandOrControl+Shift+Q')}</span>
                <span className="help-desc">Exit Globe cleanly without closing other open apps.</span>
              </div>
              <div className="help-row">
                <span className="help-key">Esc</span>
                <span className="help-desc">Close the search overlay or context menu.</span>
              </div>
            </div>
          </section>

          <section className="help-card">
            <div className="help-card-head">
              <Grid2x2 size={15} strokeWidth={1.75} className="lucide-icon" />
              <h2>Square, Brick & Overflow Capacity</h2>
            </div>
            <p className="help-body">
              Tiles wrap onto the sphere across up to 5 rings and 12 columns (60 readable tiles max).
              Perfect-square counts (4, 9, 16, 25) align into square grids; other counts stagger
              into a brick layout. Any shortcuts beyond 60 (or unpinned in Studio) remain in the
              searchable index for instant launch via the centered search box.
            </p>
          </section>

          <section className="help-card">
            <div className="help-card-head">
              <Search size={15} strokeWidth={1.75} className="lucide-icon" />
              <h2>Centered Search Overlay</h2>
            </div>
            <p className="help-body">
              Access the centered search box via your global keyboard shortcut or the Search option
              in the right-click context menu. Filter tiles with Up/Down arrow keys, press Enter to
              launch, or run a URL or command directly. Click the close button next to the search
              bar or press Esc to dismiss.
            </p>
          </section>

          <section className="help-card">
            <div className="help-card-head">
              <Sun size={15} strokeWidth={1.75} className="lucide-icon" />
              <h2>Surface, Lighting, Spin & Colors</h2>
            </div>
            <p className="help-body">
              Customize empty sphere tiles under Globe Studio &gt; Surface with custom colors, 6
              textures (Smooth Dot, Grid, Brushed Metal, Carbon Weave, Perforated Dots, Circuit),
              4 finishes (Matte, Satin, Gloss, Metallic), inner core color, and seam gap. Adjust
              lighting, spin speed/direction, launch speed, duplicate tiles, lock position, or
              export/import backups anytime.
            </p>
          </section>

          <section className="help-card">
            <div className="help-card-head">
              <Monitor size={15} strokeWidth={1.75} className="lucide-icon" />
              <h2>Desktop Visibility, Sizing & OTA Updates</h2>
            </div>
            <p className="help-body">
              By default, Globe opens at the center of your primary screen, stays behind active
              windows on your desktop, and resizes smoothly via the Desktop settings tab in Studio
              (140 px to 480 px). Enable Auto-Start with Desktop in Studio or the context menu to
              launch automatically at sign-in. Automatic OTA updates check GitHub Releases in the
              background and install on restart; you can turn Automatic OTA Updates on or off or
              check manually under Globe Studio &gt; Desktop.
            </p>
          </section>
        </div>

        <section className="help-footer-strip">
          <Compass size={14} strokeWidth={1.75} className="lucide-icon" />
          <span>Tip: Drag any .exe, .lnk shortcut, .app bundle, or folder directly onto Globe Studio to add a tile with its extracted icon.</span>
          <Command size={14} strokeWidth={1.75} className="lucide-icon" />
        </section>
      </main>
    </div>
  );
};
