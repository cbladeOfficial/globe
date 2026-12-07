import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Command,
  Compass,
  Copy,
  Crosshair,
  Download,
  FolderOpen,
  Globe,
  Grid2x2,
  Image as ImageIcon,
  Layers,
  Minus,
  Monitor,
  MoveHorizontal,
  Palette,
  Pin,
  PinOff,
  Play,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  createDefaultConfig,
  DARK_NEUTRAL_SWATCHES,
  getContrastTextColor,
  LIGHTING_PRESETS,
  pickRandomReferenceColor,
  randomizeTilesFromReference,
  REFERENCE_TILE_SWATCHES,
  SPHERE_APPEARANCE_PRESETS,
} from '../shared/palette';
import {
  buildStockSvg,
  fetchOnlineIconSvg,
  OFFLINE_STOCK_ICONS,
  searchOnlineStockIcons,
  type OnlineIconResult,
} from '../shared/stockIcons';
import { computeGlobeLayout, MAX_SPHERE_TILES } from '../shared/tileLayout';
import type {
  EmptyTileFinish,
  EmptyTileTexture,
  GlobeConfig,
  LayoutMode,
  LightingPreset,
  OtaUpdateStatus,
  TileItem,
  TileLaunchKind,
} from '../shared/types';
import './studio.css';

declare global {
  interface Window {
    globeAPI?: import('../../electron/preload').GlobeAPI;
  }
}

type StudioTab = 'tiles' | 'surface' | 'lighting' | 'desktop';

function createBlankTile(index: number, paletteStyle: GlobeConfig['paletteStyle']): TileItem {
  return {
    id: `tile-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: `Shortcut ${index + 1}`,
    kind: 'app',
    target: '',
    iconMode: 'text',
    textGlyph: 'A',
    color: pickRandomReferenceColor(paletteStyle, index),
  };
}

export const StudioApp: React.FC = () => {
  const [config, setConfig] = useState<GlobeConfig>(() => createDefaultConfig());
  const [activeTab, setActiveTab] = useState<StudioTab>('tiles');
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [iconSourcePanel, setIconSourcePanel] = useState<'app' | 'text' | 'offline' | 'online'>('offline');
  const [offlineQuery, setOfflineQuery] = useState('');
  const [onlineQuery, setOnlineQuery] = useState('');
  const [onlineResults, setOnlineResults] = useState<OnlineIconResult[]>([]);
  const [onlineState, setOnlineState] = useState<'idle' | 'loading' | 'error' | 'success'>('idle');
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const [tileFilterQuery, setTileFilterQuery] = useState('');
  const [dropActive, setDropActive] = useState(false);
  const [shortcutDraft, setShortcutDraft] = useState('CommandOrControl+Shift+Space');
  const [resetShortcutDraft, setResetShortcutDraft] = useState('CommandOrControl+Shift+R');
  const [helpShortcutDraft, setHelpShortcutDraft] = useState('CommandOrControl+Shift+H');
  const [exitShortcutDraft, setExitShortcutDraft] = useState('CommandOrControl+Shift+Q');
  const [shortcutFeedback, setShortcutFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );
  const [otaStatus, setOtaStatus] = useState<OtaUpdateStatus>({
    state: 'idle',
    currentVersion: '1.0.0',
  });

  useEffect(() => {
    const api = window.globeAPI;
    if (!api) return;

    api.getConfig().then((cfg) => {
      setConfig(cfg);
      setShortcutDraft(cfg.searchShortcut || 'CommandOrControl+Shift+Space');
      setResetShortcutDraft(cfg.resetRotationShortcut || 'CommandOrControl+Shift+R');
      setHelpShortcutDraft(cfg.helpShortcut || 'CommandOrControl+Shift+H');
      setExitShortcutDraft(cfg.exitShortcut || 'CommandOrControl+Shift+Q');
      if (cfg.tiles.length > 0) {
        setSelectedTileId((prev) => prev ?? cfg.tiles[0].id);
      }
    });

    api.getUpdateStatus().then(setOtaStatus);
    const offOta = api.onUpdateStatus(setOtaStatus);

    const offCfg = api.onConfigUpdated((cfg) => {
      setConfig(cfg);
      if (cfg.searchShortcut) setShortcutDraft(cfg.searchShortcut);
      if (cfg.resetRotationShortcut) setResetShortcutDraft(cfg.resetRotationShortcut);
      if (cfg.helpShortcut) setHelpShortcutDraft(cfg.helpShortcut);
      if (cfg.exitShortcut) setExitShortcutDraft(cfg.exitShortcut);
    });

    const offEdit = api.onStudioEditTile((tileId) => {
      setActiveTab('tiles');
      if (tileId === '__new__') {
        setConfig((curr) => {
          const fresh = createBlankTile(curr.tiles.length, curr.paletteStyle);
          const next = { ...curr, tiles: [...curr.tiles, fresh] };
          api.saveConfig(next);
          setSelectedTileId(fresh.id);
          return next;
        });
      } else if (tileId) {
        setSelectedTileId(tileId);
      }
    });

    return () => {
      offCfg();
      offEdit();
      offOta();
    };
  }, []);

  const selectedTile = useMemo(
    () => config.tiles.find((t) => t.id === selectedTileId) ?? config.tiles[0] ?? null,
    [config.tiles, selectedTileId]
  );

  // Sync icon sub-tab when selecting a different tile
  useEffect(() => {
    if (!selectedTile) return;
    if (selectedTile.iconMode === 'text') setIconSourcePanel('text');
    else if (selectedTile.iconMode === 'app-icon' || selectedTile.iconMode === 'custom-image') {
      setIconSourcePanel('app');
    } else if (selectedTile.stockIconSvg) {
      setIconSourcePanel('online');
    } else {
      setIconSourcePanel('offline');
    }
  }, [selectedTile?.id]);

  const layoutSummary = useMemo(
    () => computeGlobeLayout(config.tiles, config.layoutMode),
    [config.tiles, config.layoutMode]
  );

  const filteredSidebarTiles = useMemo(() => {
    const q = tileFilterQuery.trim().toLowerCase();
    if (!q) return config.tiles;
    return config.tiles.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.target.toLowerCase().includes(q) ||
        t.kind.toLowerCase().includes(q)
    );
  }, [config.tiles, tileFilterQuery]);

  const persistConfig = async (next: GlobeConfig) => {
    setConfig(next);
    await window.globeAPI?.saveConfig(next);
  };

  const updateSelectedTile = (patch: Partial<TileItem>) => {
    if (!selectedTile) return;
    const nextTiles = config.tiles.map((t) =>
      t.id === selectedTile.id ? { ...t, ...patch } : t
    );
    persistConfig({ ...config, tiles: nextTiles });
  };

  const handleAddTile = () => {
    const fresh = createBlankTile(config.tiles.length, config.paletteStyle);
    const next = { ...config, tiles: [...config.tiles, fresh] };
    persistConfig(next);
    setSelectedTileId(fresh.id);
    setActiveTab('tiles');
  };

  const handleDuplicateTile = (tile: TileItem) => {
    const copy: TileItem = {
      ...tile,
      id: `tile-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: `${tile.label} Copy`,
    };
    const idx = config.tiles.findIndex((t) => t.id === tile.id);
    const nextTiles = [...config.tiles];
    nextTiles.splice(idx >= 0 ? idx + 1 : nextTiles.length, 0, copy);
    persistConfig({ ...config, tiles: nextTiles });
    setSelectedTileId(copy.id);
  };

  const handleDeleteTile = (id: string) => {
    const filtered = config.tiles.filter((t) => t.id !== id);
    persistConfig({ ...config, tiles: filtered });
    if (selectedTileId === id) {
      setSelectedTileId(filtered[0]?.id ?? null);
    }
  };

  const handleMoveTile = (id: string, dir: -1 | 1) => {
    const idx = config.tiles.findIndex((t) => t.id === id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= config.tiles.length) return;
    const copy = [...config.tiles];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    persistConfig({ ...config, tiles: copy });
  };

  const handlePickFile = async () => {
    const info = await window.globeAPI?.pickExecutableOrFile();
    if (!info || !selectedTile) return;
    updateSelectedTile({
      target: info.target,
      label: selectedTile.label.startsWith('Shortcut') ? info.label : selectedTile.label,
      kind: info.kind,
      iconMode: info.iconDataUrl ? 'app-icon' : selectedTile.iconMode,
      iconDataUrl: info.iconDataUrl ?? selectedTile.iconDataUrl,
    });
  };

  const handlePickFolder = async () => {
    const info = await window.globeAPI?.pickFolder();
    if (!info || !selectedTile) return;
    updateSelectedTile({
      target: info.target,
      label: selectedTile.label.startsWith('Shortcut') ? info.label : selectedTile.label,
      kind: 'folder',
      iconMode: info.iconDataUrl ? 'app-icon' : 'stock',
      iconDataUrl: info.iconDataUrl,
      stockIconName: 'FolderOpen',
    });
  };

  const handlePickCustomImage = async () => {
    const dataUrl = await window.globeAPI?.pickCustomImage();
    if (!dataUrl) return;
    updateSelectedTile({
      iconMode: 'custom-image',
      iconDataUrl: dataUrl,
    });
  };

  const handleFileDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDropActive(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length === 0 || !window.globeAPI) return;

    const newTiles: TileItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i] as File & { path?: string };
      if (!f.path) continue;
      const info = await window.globeAPI.extractFileInfo(f.path);
      newTiles.push({
        id: `tile-${Date.now()}-${i}`,
        label: info.label,
        kind: info.kind,
        target: info.target,
        iconMode: info.iconDataUrl ? 'app-icon' : 'text',
        iconDataUrl: info.iconDataUrl,
        textGlyph: info.label.slice(0, 2).toUpperCase(),
        color: pickRandomReferenceColor(config.paletteStyle, config.tiles.length + i),
      });
    }

    if (newTiles.length > 0) {
      const next = { ...config, tiles: [...config.tiles, ...newTiles] };
      await persistConfig(next);
      setSelectedTileId(newTiles[newTiles.length - 1].id);
    }
  };

  const handleOnlineSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onlineQuery.trim()) return;
    setOnlineState('loading');
    setOnlineError(null);
    try {
      const results = await searchOnlineStockIcons(onlineQuery);
      setOnlineResults(results);
      setOnlineState('success');
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Network error');
      setOnlineState('error');
    }
  };

  const handleSelectOnlineIcon = async (iconId: string) => {
    try {
      const svg = await fetchOnlineIconSvg(iconId);
      updateSelectedTile({
        iconMode: 'stock',
        stockIconName: iconId,
        stockIconSvg: svg,
      });
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Failed to fetch icon SVG');
    }
  };

  const filteredOfflineIcons = useMemo(() => {
    const q = offlineQuery.trim().toLowerCase();
    if (!q) return OFFLINE_STOCK_ICONS;
    return OFFLINE_STOCK_ICONS.filter(
      (i) => i.label.toLowerCase().includes(q) || i.category.toLowerCase().includes(q)
    );
  }, [offlineQuery]);

  const handleTestLaunch = async () => {
    if (!selectedTile || !window.globeAPI) return;
    const res = await window.globeAPI.launchTile(selectedTile);
    setTestStatus(res.ok ? 'Launched successfully' : res.error || 'Launch failed');
    window.setTimeout(() => setTestStatus(null), 2400);
  };

  const renderTilePreviewContent = (tile: TileItem) => {
    const fg = tile.textColor || getContrastTextColor(tile.color);
    if (tile.iconMode === 'text') {
      return (
        <span className="tile-preview-glyph" style={{ color: fg }}>
          {(tile.textGlyph || tile.label.slice(0, 2) || 'A').slice(0, 4)}
        </span>
      );
    }
    if ((tile.iconMode === 'app-icon' || tile.iconMode === 'custom-image') && tile.iconDataUrl) {
      return <img src={tile.iconDataUrl} alt={tile.label} className="tile-preview-img" />;
    }
    const svg = tile.stockIconSvg
      ? tile.stockIconSvg.replace(/currentColor/g, fg)
      : buildStockSvg(tile.stockIconName, fg);
    if (svg) {
      return (
        <span
          className="tile-preview-svg"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      );
    }
    return (
      <span className="tile-preview-glyph" style={{ color: fg }}>
        {tile.label.slice(0, 2).toUpperCase()}
      </span>
    );
  };

  return (
    <div
      className={`studio-root ${dropActive ? 'is-drop-active' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDropActive(true);
      }}
      onDragLeave={() => setDropActive(false)}
      onDrop={handleFileDrop}
    >
      {/* Custom Minimal Window Titlebar */}
      <header className="studio-titlebar">
        <div className="studio-brand">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            className="studio-logo-svg"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9.5" stroke="#D4882A" strokeWidth="1.75" />
            <line x1="2.5" y1="12" x2="21.5" y2="12" stroke="#9CA3B0" strokeWidth="1.4" />
            <line x1="12" y1="2.5" x2="12" y2="21.5" stroke="#9CA3B0" strokeWidth="1.4" />
          </svg>
          <span className="studio-brand-title">Globe Studio</span>
          <span className="studio-layout-badge">{layoutSummary.summaryLabel}</span>
        </div>

        <nav className="studio-tabs" aria-label="Studio Sections">
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'tiles' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('tiles')}
          >
            <Grid2x2 size={14} strokeWidth={1.75} className="lucide-icon" />
            <span>Tiles</span>
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'surface' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('surface')}
          >
            <Palette size={14} strokeWidth={1.75} className="lucide-icon" />
            <span>Surface</span>
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'lighting' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('lighting')}
          >
            <Sun size={14} strokeWidth={1.75} className="lucide-icon" />
            <span>Lighting</span>
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'desktop' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('desktop')}
          >
            <Monitor size={14} strokeWidth={1.75} className="lucide-icon" />
            <span>Desktop</span>
          </button>
        </nav>

        <div className="studio-window-controls">
          <button
            type="button"
            className="win-ctrl-btn"
            title="Help & Shortcuts"
            aria-label="Open Help"
            onClick={() => window.globeAPI?.openHelp()}
          >
            <BookOpen size={14} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="win-ctrl-btn"
            aria-label="Minimize Studio"
            onClick={() => window.globeAPI?.minimizeStudio()}
          >
            <Minus size={14} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="win-ctrl-btn is-close"
            aria-label="Close Studio"
            onClick={() => window.globeAPI?.closeStudio()}
          >
            <X size={14} strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {activeTab === 'tiles' && (
        <div className="studio-workspace">
          {/* Left Rail: Tile Inventory */}
          <aside className="studio-sidebar">
            <div className="sidebar-actions">
              <button type="button" className="btn-primary" onClick={handleAddTile}>
                <Plus size={14} strokeWidth={2} className="lucide-icon" />
                <span>Add Tile</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                title="Randomize tile colors from reference palette"
                onClick={() =>
                  persistConfig({
                    ...config,
                    tiles: randomizeTilesFromReference(config.tiles, config.paletteStyle),
                  })
                }
              >
                <Shuffle size={14} strokeWidth={1.75} className="lucide-icon" />
              </button>
            </div>

            <div className="sidebar-layout-bar">
              <span className="sidebar-label">Grid Mode</span>
              <div className="segmented-mini">
                {(['auto', 'square', 'brick'] as LayoutMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`seg-btn ${config.layoutMode === m ? 'is-active' : ''}`}
                    onClick={() => persistConfig({ ...config, layoutMode: m })}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="sidebar-capacity-row">
              <span>
                {layoutSummary.sphereTileIds.size} / {MAX_SPHERE_TILES} on sphere
              </span>
              {layoutSummary.overflowTiles.length > 0 && (
                <span className="capacity-overflow-pill">
                  +{layoutSummary.overflowTiles.length} search-only
                </span>
              )}
            </div>

            {config.tiles.length > 6 && (
              <div className="sidebar-filter-wrap">
                <Search size={13} strokeWidth={1.75} className="sidebar-filter-ico" />
                <input
                  type="text"
                  className="sidebar-filter-input"
                  value={tileFilterQuery}
                  placeholder="Filter shortcuts..."
                  onChange={(e) => setTileFilterQuery(e.target.value)}
                />
              </div>
            )}

            <div className="tile-list">
              {filteredSidebarTiles.length === 0 ? (
                <div className="empty-sidebar-note">
                  {config.tiles.length === 0
                    ? 'No tiles yet. Click Add Tile or drop an application shortcut anywhere here.'
                    : 'No shortcuts matched your filter.'}
                </div>
              ) : (
                filteredSidebarTiles.map((tile, idx) => {
                  const isOnSphere = layoutSummary.sphereTileIds.has(tile.id);
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      className={`tile-list-item ${selectedTile?.id === tile.id ? 'is-selected' : ''}`}
                      onClick={() => setSelectedTileId(tile.id)}
                    >
                      <span className="tile-mini-swatch" style={{ backgroundColor: tile.color }}>
                        {renderTilePreviewContent(tile)}
                      </span>
                      <span className="tile-list-info">
                        <span className="tile-list-name">{tile.label}</span>
                        <span className="tile-list-sub">
                          #{idx + 1} {tile.kind}
                          {!isOnSphere ? ' · search-only' : ''}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="sidebar-drop-hint">
              Drop .exe, .lnk, .app, or folder onto window to quick-add
            </div>
          </aside>

          {/* Main Tile Inspector */}
          <main className="studio-main">
            {!selectedTile ? (
              <div className="studio-empty-state">
                <Globe size={36} strokeWidth={1.5} className="lucide-icon" />
                <h2>No tile selected</h2>
                <p>Add a desktop application, URL, folder, or shell command to map onto the sphere.</p>
                <button type="button" className="btn-primary" onClick={handleAddTile}>
                  <Plus size={14} strokeWidth={2} />
                  <span>Create First Tile</span>
                </button>
              </div>
            ) : (
              <div className="inspector-scroll">
                {/* Top Header & Live Tile Preview */}
                <section className="inspector-hero">
                  <div
                    className="tile-live-preview"
                    style={{ backgroundColor: selectedTile.color }}
                  >
                    {renderTilePreviewContent(selectedTile)}
                  </div>

                  <div className="inspector-hero-meta">
                    <div className="inspector-title-row">
                      <input
                        type="text"
                        className="inspector-name-input"
                        value={selectedTile.label}
                        placeholder="Tile label"
                        onChange={(e) => updateSelectedTile({ label: e.target.value })}
                      />
                      <div className="tile-order-actions">
                        <button
                          type="button"
                          className={`icon-btn ${selectedTile.pinned === false ? '' : 'is-pinned'}`}
                          title={
                            selectedTile.pinned === false
                              ? 'Pin to 3D sphere'
                              : 'Unpin (keep in search index only)'
                          }
                          onClick={() =>
                            updateSelectedTile({
                              pinned: selectedTile.pinned === false ? true : false,
                            })
                          }
                        >
                          {selectedTile.pinned === false ? (
                            <PinOff size={14} strokeWidth={1.75} />
                          ) : (
                            <Pin size={14} strokeWidth={1.75} />
                          )}
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Move earlier"
                          onClick={() => handleMoveTile(selectedTile.id, -1)}
                        >
                          <ArrowUp size={14} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Move later"
                          onClick={() => handleMoveTile(selectedTile.id, 1)}
                        >
                          <ArrowDown size={14} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Duplicate tile"
                          onClick={() => handleDuplicateTile(selectedTile)}
                        >
                          <Copy size={14} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Test launch"
                          onClick={handleTestLaunch}
                        >
                          <Play size={14} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn is-danger"
                          title="Delete tile"
                          onClick={() => handleDeleteTile(selectedTile.id)}
                        >
                          <Trash2 size={14} strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                    {!layoutSummary.sphereTileIds.has(selectedTile.id) && (
                      <div className="inline-status-msg">
                        {selectedTile.pinned === false
                          ? 'Unpinned: available via Search (Ctrl+Shift+Space). Click Pin to show on the sphere.'
                          : `Sphere cap (${MAX_SPHERE_TILES}) reached: move this shortcut up or unpin another tile to show it on the sphere.`}
                      </div>
                    )}
                    {testStatus && <div className="inline-status-msg">{testStatus}</div>}
                  </div>
                </section>

                {/* Target & Command Configuration */}
                <section className="panel-card">
                  <div className="panel-heading">
                    <Command size={15} strokeWidth={1.75} className="lucide-icon" />
                    <span>Launch Target</span>
                  </div>

                  <div className="kind-selector">
                    {(
                      [
                        { id: 'app', label: 'Application / Shortcut' },
                        { id: 'command', label: 'Shell Command' },
                        { id: 'url', label: 'Web URL' },
                        { id: 'folder', label: 'Folder' },
                      ] as Array<{ id: TileLaunchKind; label: string }>
                    ).map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        className={`kind-pill ${selectedTile.kind === k.id ? 'is-active' : ''}`}
                        onClick={() => updateSelectedTile({ kind: k.id })}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>

                  <div className="field-row">
                    <label className="field-label" htmlFor="tile-target-input">
                      {selectedTile.kind === 'url'
                        ? 'URL'
                        : selectedTile.kind === 'command'
                          ? 'Command'
                          : 'Executable / Path'}
                    </label>
                    <div className="input-with-actions">
                      <input
                        id="tile-target-input"
                        type="text"
                        className="mono-input"
                        value={selectedTile.target}
                        placeholder={
                          selectedTile.kind === 'url'
                            ? 'https://example.com'
                            : selectedTile.kind === 'command'
                              ? 'wt -d C:\\Projects'
                              : 'C:\\Program Files\\App\\app.exe'
                        }
                        onChange={(e) => updateSelectedTile({ target: e.target.value })}
                      />
                      <button type="button" className="btn-secondary" onClick={handlePickFile}>
                        <Upload size={13} strokeWidth={1.75} className="lucide-icon" />
                        <span>Browse File</span>
                      </button>
                      <button type="button" className="btn-secondary" onClick={handlePickFolder}>
                        <FolderOpen size={13} strokeWidth={1.75} className="lucide-icon" />
                        <span>Folder</span>
                      </button>
                    </div>
                  </div>

                  {(selectedTile.kind === 'app' || selectedTile.kind === 'command') && (
                    <div className="two-col-fields">
                      <div className="field-row">
                        <label className="field-label" htmlFor="tile-args-input">
                          Arguments (Optional)
                        </label>
                        <input
                          id="tile-args-input"
                          type="text"
                          className="mono-input"
                          value={selectedTile.args || ''}
                          placeholder="--new-window"
                          onChange={(e) => updateSelectedTile({ args: e.target.value })}
                        />
                      </div>
                      <div className="field-row">
                        <label className="field-label" htmlFor="tile-cwd-input">
                          Working Directory (Optional)
                        </label>
                        <input
                          id="tile-cwd-input"
                          type="text"
                          className="mono-input"
                          value={selectedTile.workingDir || ''}
                          placeholder="C:\\Users\\..."
                          onChange={(e) => updateSelectedTile({ workingDir: e.target.value })}
                        />
                      </div>
                    </div>
                  )}
                </section>

                {/* Icon Source Section */}
                <section className="panel-card">
                  <div className="panel-heading">
                    <Sparkles size={15} strokeWidth={1.75} className="lucide-icon" />
                    <span>Tile Symbol & Icon Source</span>
                  </div>

                  <div className="source-tabs">
                    <button
                      type="button"
                      className={`source-tab ${iconSourcePanel === 'app' ? 'is-active' : ''}`}
                      onClick={() => {
                        setIconSourcePanel('app');
                        if (selectedTile.iconDataUrl) {
                          updateSelectedTile({ iconMode: 'app-icon' });
                        }
                      }}
                    >
                      <ImageIcon size={13} strokeWidth={1.75} />
                      <span>App / Custom Image</span>
                    </button>
                    <button
                      type="button"
                      className={`source-tab ${iconSourcePanel === 'text' ? 'is-active' : ''}`}
                      onClick={() => {
                        setIconSourcePanel('text');
                        updateSelectedTile({
                          iconMode: 'text',
                          textGlyph:
                            selectedTile.textGlyph ||
                            selectedTile.label.slice(0, 2).toUpperCase() ||
                            'A',
                        });
                      }}
                    >
                      <Type size={13} strokeWidth={1.75} />
                      <span>Text Monogram</span>
                    </button>
                    <button
                      type="button"
                      className={`source-tab ${iconSourcePanel === 'offline' ? 'is-active' : ''}`}
                      onClick={() => setIconSourcePanel('offline')}
                    >
                      <Layers size={13} strokeWidth={1.75} />
                      <span>Stock Library</span>
                    </button>
                    <button
                      type="button"
                      className={`source-tab ${iconSourcePanel === 'online' ? 'is-active' : ''}`}
                      onClick={() => setIconSourcePanel('online')}
                    >
                      <Globe size={13} strokeWidth={1.75} />
                      <span>Online Stock Search</span>
                    </button>
                  </div>

                  {iconSourcePanel === 'app' && (
                    <div className="icon-mode-pane">
                      <p className="pane-desc">
                        Extract the native icon from an executable/shortcut or upload any PNG, SVG,
                        or ICO image.
                      </p>
                      <div className="btn-row">
                        <button type="button" className="btn-secondary" onClick={handlePickFile}>
                          <Upload size={13} strokeWidth={1.75} />
                          <span>Extract from .exe / Shortcut</span>
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={handlePickCustomImage}
                        >
                          <ImageIcon size={13} strokeWidth={1.75} />
                          <span>Upload Custom Image...</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {iconSourcePanel === 'text' && (
                    <div className="icon-mode-pane">
                      <p className="pane-desc">
                        Display bold typography directly on the tile (ideal when an app has no icon
                        or for clean single-letter launchers).
                      </p>
                      <div className="two-col-fields">
                        <div className="field-row">
                          <label className="field-label" htmlFor="tile-glyph-input">
                            Tile Text (1-4 chars)
                          </label>
                          <input
                            id="tile-glyph-input"
                            type="text"
                            maxLength={4}
                            className="text-input"
                            value={selectedTile.textGlyph || ''}
                            placeholder="A"
                            onChange={(e) =>
                              updateSelectedTile({
                                iconMode: 'text',
                                textGlyph: e.target.value,
                              })
                            }
                          />
                        </div>
                        <div className="field-row">
                          <label className="field-label" htmlFor="tile-fg-input">
                            Text Contrast Color
                          </label>
                          <div className="color-inline">
                            <input
                              id="tile-fg-input"
                              type="color"
                              value={
                                selectedTile.textColor || getContrastTextColor(selectedTile.color)
                              }
                              onChange={(e) => updateSelectedTile({ textColor: e.target.value })}
                            />
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => updateSelectedTile({ textColor: undefined })}
                            >
                              Auto Contrast
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {iconSourcePanel === 'offline' && (
                    <div className="icon-mode-pane">
                      <div className="search-bar-row">
                        <Search size={14} strokeWidth={1.75} className="search-ico" />
                        <input
                          type="text"
                          className="search-input"
                          value={offlineQuery}
                          placeholder="Filter built-in vector icons..."
                          onChange={(e) => setOfflineQuery(e.target.value)}
                        />
                      </div>
                      <div className="stock-grid">
                        {filteredOfflineIcons.map((entry) => {
                          const active =
                            selectedTile.iconMode === 'stock' &&
                            !selectedTile.stockIconSvg &&
                            selectedTile.stockIconName === entry.name;
                          const svg = buildStockSvg(entry.name, '#E5E7EB') || '';
                          return (
                            <button
                              key={entry.name}
                              type="button"
                              className={`stock-cell ${active ? 'is-active' : ''}`}
                              title={entry.label}
                              onClick={() =>
                                updateSelectedTile({
                                  iconMode: 'stock',
                                  stockIconName: entry.name,
                                  stockIconSvg: undefined,
                                })
                              }
                            >
                              <span
                                className="stock-cell-svg"
                                dangerouslySetInnerHTML={{ __html: svg }}
                              />
                              <span className="stock-cell-label">{entry.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {iconSourcePanel === 'online' && (
                    <div className="icon-mode-pane">
                      <form className="online-search-form" onSubmit={handleOnlineSearch}>
                        <div className="search-bar-row flex-1">
                          <Search size={14} strokeWidth={1.75} className="search-ico" />
                          <input
                            type="text"
                            className="search-input"
                            value={onlineQuery}
                            placeholder="Search online icons (e.g. spotify, vscode, blender, discord)..."
                            onChange={(e) => setOnlineQuery(e.target.value)}
                          />
                        </div>
                        <button type="submit" className="btn-primary">
                          Search
                        </button>
                      </form>

                      {onlineState === 'loading' && (
                        <div className="online-status">Searching Iconify stock catalog...</div>
                      )}
                      {onlineState === 'error' && (
                        <div className="online-status is-err">{onlineError}</div>
                      )}
                      {onlineState === 'success' && onlineResults.length === 0 && (
                        <div className="online-status">No icons matched that query.</div>
                      )}
                      {onlineResults.length > 0 && (
                        <div className="stock-grid">
                          {onlineResults.map((item) => {
                            const active =
                              selectedTile.iconMode === 'stock' &&
                              selectedTile.stockIconName === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                className={`stock-cell ${active ? 'is-active' : ''}`}
                                title={item.id}
                                onClick={() => handleSelectOnlineIcon(item.id)}
                              >
                                <img
                                  src={`https://api.iconify.design/${encodeURIComponent(item.prefix)}/${encodeURIComponent(item.name)}.svg?color=%23f4f4f6`}
                                  alt={item.name}
                                  className="online-stock-img"
                                />
                                <span className="stock-cell-label">{item.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* Tile Color & Reference Palette */}
                <section className="panel-card">
                  <div className="panel-heading-split">
                    <div className="panel-heading">
                      <Palette size={15} strokeWidth={1.75} className="lucide-icon" />
                      <span>Tile Color & Dark Palette</span>
                    </div>
                    <div className="btn-row">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          updateSelectedTile({
                            color: pickRandomReferenceColor(config.paletteStyle),
                          })
                        }
                      >
                        <Shuffle size={12} strokeWidth={1.75} />
                        <span>Random Color</span>
                      </button>
                      <input
                        type="color"
                        aria-label="Custom tile color"
                        value={selectedTile.color}
                        onChange={(e) => updateSelectedTile({ color: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="swatch-group">
                    <span className="swatch-group-label">Tile Colors (Vibrant)</span>
                    <div className="swatch-row">
                      {REFERENCE_TILE_SWATCHES.map((s) => (
                        <button
                          key={s.name}
                          type="button"
                          title={s.name}
                          className={`swatch-btn ${selectedTile.color.toLowerCase() === s.vibrant.toLowerCase() ? 'is-active' : ''}`}
                          style={{ backgroundColor: s.vibrant }}
                          onClick={() => updateSelectedTile({ color: s.vibrant })}
                        >
                          {selectedTile.color.toLowerCase() === s.vibrant.toLowerCase() && (
                            <Check size={12} strokeWidth={2.5} color={getContrastTextColor(s.vibrant)} />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="swatch-group">
                    <span className="swatch-group-label">Tile Colors (Dark)</span>
                    <div className="swatch-row">
                      {REFERENCE_TILE_SWATCHES.map((s) => (
                        <button
                          key={`${s.name}-satin`}
                          type="button"
                          title={`${s.name} Dark`}
                          className={`swatch-btn ${selectedTile.color.toLowerCase() === s.satin.toLowerCase() ? 'is-active' : ''}`}
                          style={{ backgroundColor: s.satin }}
                          onClick={() => updateSelectedTile({ color: s.satin })}
                        >
                          {selectedTile.color.toLowerCase() === s.satin.toLowerCase() && (
                            <Check size={12} strokeWidth={2.5} color="#F4F4F6" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="swatch-group">
                    <span className="swatch-group-label">Dark Neutrals</span>
                    <div className="swatch-row">
                      {DARK_NEUTRAL_SWATCHES.map((s) => (
                        <button
                          key={s.name}
                          type="button"
                          title={s.name}
                          className={`swatch-btn ${selectedTile.color.toLowerCase() === s.hex.toLowerCase() ? 'is-active' : ''}`}
                          style={{ backgroundColor: s.hex }}
                          onClick={() => updateSelectedTile({ color: s.hex })}
                        >
                          {selectedTile.color.toLowerCase() === s.hex.toLowerCase() && (
                            <Check size={12} strokeWidth={2.5} color="#F4F4F6" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              </div>
            )}
          </main>
        </div>
      )}

      {activeTab === 'surface' && (
        <div className="studio-single-scroll">
          <div className="studio-grid-two">
            <section className="panel-card">
              <div className="panel-heading">
                <Palette size={15} strokeWidth={1.75} className="lucide-icon" />
                <span>Empty Tile Color & Core</span>
              </div>
              <p className="pane-desc">
                Customize the color of empty dark tiles around the sphere and the recessed core
                between tiles.
              </p>

              <div className="swatch-group">
                <div className="panel-heading-split">
                  <span className="swatch-group-label">Empty Tile Color</span>
                  <input
                    type="color"
                    aria-label="Empty tile color"
                    value={config.appearance?.emptyTileColor || '#161920'}
                    onChange={(e) =>
                      persistConfig({
                        ...config,
                        appearance: { ...config.appearance, emptyTileColor: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="swatch-row">
                  {DARK_NEUTRAL_SWATCHES.map((s) => {
                    const active =
                      (config.appearance?.emptyTileColor || '#161920').toLowerCase() ===
                      s.hex.toLowerCase();
                    return (
                      <button
                        key={`empty-${s.name}`}
                        type="button"
                        title={s.name}
                        className={`swatch-btn ${active ? 'is-active' : ''}`}
                        style={{ backgroundColor: s.hex }}
                        onClick={() =>
                          persistConfig({
                            ...config,
                            appearance: { ...config.appearance, emptyTileColor: s.hex },
                          })
                        }
                      >
                        {active && <Check size={12} strokeWidth={2.5} color="#F4F4F6" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="swatch-group" style={{ marginTop: 6 }}>
                <div className="panel-heading-split">
                  <span className="swatch-group-label">Inner Core & Seam Color</span>
                  <input
                    type="color"
                    aria-label="Inner core color"
                    value={config.appearance?.coreColor || '#0C0E13'}
                    onChange={(e) =>
                      persistConfig({
                        ...config,
                        appearance: { ...config.appearance, coreColor: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="swatch-row">
                  {['#090A0D', '#0C0E13', '#13161E', '#181412', '#0B1410', '#16121C'].map((hex) => {
                    const active =
                      (config.appearance?.coreColor || '#0C0E13').toLowerCase() ===
                      hex.toLowerCase();
                    return (
                      <button
                        key={`core-${hex}`}
                        type="button"
                        title={hex}
                        className={`swatch-btn ${active ? 'is-active' : ''}`}
                        style={{ backgroundColor: hex }}
                        onClick={() =>
                          persistConfig({
                            ...config,
                            appearance: { ...config.appearance, coreColor: hex },
                          })
                        }
                      >
                        {active && <Check size={12} strokeWidth={2.5} color="#F4F4F6" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="slider-row" style={{ marginTop: 8 }}>
                <span className="slider-head">
                  <span>Tile Seam Gap</span>
                  <span className="mono-val">
                    {Math.round((config.appearance?.tileGap ?? 0.09) * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0.02}
                  max={0.18}
                  step={0.01}
                  value={config.appearance?.tileGap ?? 0.09}
                  onChange={(e) =>
                    persistConfig({
                      ...config,
                      appearance: { ...config.appearance, tileGap: Number(e.target.value) },
                    })
                  }
                />
              </label>
            </section>

            <section className="panel-card">
              <div className="panel-heading">
                <Layers size={15} strokeWidth={1.75} className="lucide-icon" />
                <span>Empty Tile Texture & Finish</span>
              </div>

              <div className="field-row">
                <span className="field-label">Surface Texture</span>
                <div className="kind-selector">
                  {(
                    [
                      { id: 'matte', label: 'Smooth Dot' },
                      { id: 'grid', label: 'Grid' },
                      { id: 'brushed', label: 'Brushed Metal' },
                      { id: 'carbon', label: 'Carbon Weave' },
                      { id: 'dots', label: 'Perforated Dots' },
                      { id: 'circuit', label: 'Circuit Lines' },
                    ] as Array<{ id: EmptyTileTexture; label: string }>
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`kind-pill ${(config.appearance?.emptyTileTexture || 'matte') === t.id ? 'is-active' : ''}`}
                      onClick={() =>
                        persistConfig({
                          ...config,
                          appearance: { ...config.appearance, emptyTileTexture: t.id },
                        })
                      }
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-row">
                <span className="field-label">Material Finish</span>
                <div className="kind-selector">
                  {(
                    [
                      { id: 'matte', label: 'Matte' },
                      { id: 'satin', label: 'Satin' },
                      { id: 'gloss', label: 'Gloss' },
                      { id: 'metallic', label: 'Metallic' },
                    ] as Array<{ id: EmptyTileFinish; label: string }>
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`kind-pill ${(config.appearance?.emptyTileFinish || 'satin') === f.id ? 'is-active' : ''}`}
                      onClick={() =>
                        persistConfig({
                          ...config,
                          appearance: { ...config.appearance, emptyTileFinish: f.id },
                        })
                      }
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-row" style={{ marginTop: 6 }}>
                <span className="field-label">Quick Surface Presets</span>
                <div className="preset-grid">
                  {SPHERE_APPEARANCE_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      className={`preset-card ${
                        config.appearance?.emptyTileTexture === preset.appearance.emptyTileTexture &&
                        config.appearance?.emptyTileColor.toLowerCase() ===
                          preset.appearance.emptyTileColor.toLowerCase()
                          ? 'is-active'
                          : ''
                      }`}
                      onClick={() =>
                        persistConfig({
                          ...config,
                          appearance: { ...preset.appearance },
                        })
                      }
                    >
                      <span className="preset-title">{preset.name}</span>
                      <span className="preset-sub">
                        {preset.appearance.emptyTileTexture} / {preset.appearance.emptyTileFinish}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'lighting' && (
        <div className="studio-single-scroll">
          <div className="studio-grid-two">
            <section className="panel-card">
              <div className="panel-heading">
                <Sun size={15} strokeWidth={1.75} className="lucide-icon" />
                <span>Lighting Presets</span>
              </div>
              <p className="pane-desc">
                Choose which side of the sphere is lit, or fine-tune the angle and brightness on the
                right.
              </p>

              <div className="preset-grid">
                {(
                  [
                    { id: 'studio-top-side', title: 'Top + Side', sub: 'Balanced top and edge light' },
                    { id: 'top-zenith', title: 'Top Light', sub: 'Lit from directly above' },
                    { id: 'left-rim', title: 'Left Side', sub: 'Lit from the left edge' },
                    { id: 'right-rim', title: 'Right Side', sub: 'Lit from the right edge' },
                    { id: 'dual-sides', title: 'Both Sides', sub: 'Lit along both left and right edges' },
                  ] as Array<{ id: Exclude<LightingPreset, 'custom'>; title: string; sub: string }>
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`preset-card ${config.lighting.preset === p.id ? 'is-active' : ''}`}
                    onClick={() =>
                      persistConfig({
                        ...config,
                        lighting: {
                          preset: p.id,
                          ...LIGHTING_PRESETS[p.id],
                        },
                      })
                    }
                  >
                    <span className="preset-title">{p.title}</span>
                    <span className="preset-sub">{p.sub}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="panel-card">
              <div className="panel-heading">
                <Sliders size={15} strokeWidth={1.75} className="lucide-icon" />
                <span>Custom Light Controls</span>
              </div>

              <div className="slider-stack">
                <label className="slider-row">
                  <span className="slider-head">
                    <span>Azimuth (Left / Right Angle)</span>
                    <span className="mono-val">{config.lighting.azimuth} deg</span>
                  </span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={config.lighting.azimuth}
                    onChange={(e) =>
                      persistConfig({
                        ...config,
                        lighting: {
                          ...config.lighting,
                          preset: 'custom',
                          azimuth: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>

                <label className="slider-row">
                  <span className="slider-head">
                    <span>Elevation (Bottom / Top Angle)</span>
                    <span className="mono-val">{config.lighting.elevation} deg</span>
                  </span>
                  <input
                    type="range"
                    min={-85}
                    max={90}
                    value={config.lighting.elevation}
                    onChange={(e) =>
                      persistConfig({
                        ...config,
                        lighting: {
                          ...config.lighting,
                          preset: 'custom',
                          elevation: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>

                <label className="slider-row">
                  <span className="slider-head">
                    <span>Key Light Intensity</span>
                    <span className="mono-val">{config.lighting.intensity.toFixed(2)}</span>
                  </span>
                  <input
                    type="range"
                    min={0.2}
                    max={2.6}
                    step={0.05}
                    value={config.lighting.intensity}
                    onChange={(e) =>
                      persistConfig({
                        ...config,
                        lighting: {
                          ...config.lighting,
                          intensity: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>

                <label className="slider-row">
                  <span className="slider-head">
                    <span>Side Rim Intensity</span>
                    <span className="mono-val">{config.lighting.rimIntensity.toFixed(2)}</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={2.2}
                    step={0.05}
                    value={config.lighting.rimIntensity}
                    onChange={(e) =>
                      persistConfig({
                        ...config,
                        lighting: {
                          ...config.lighting,
                          rimIntensity: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>

                <label className="slider-row">
                  <span className="slider-head">
                    <span>Ambient Fill</span>
                    <span className="mono-val">{config.lighting.ambientIntensity.toFixed(2)}</span>
                  </span>
                  <input
                    type="range"
                    min={0.08}
                    max={0.9}
                    step={0.02}
                    value={config.lighting.ambientIntensity}
                    onChange={(e) =>
                      persistConfig({
                        ...config,
                        lighting: {
                          ...config.lighting,
                          ambientIntensity: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>

                <div className="two-col-fields">
                  <div className="field-row">
                    <span className="field-label">Key Light Tint</span>
                    <input
                      type="color"
                      value={config.lighting.lightColor}
                      onChange={(e) =>
                        persistConfig({
                          ...config,
                          lighting: { ...config.lighting, lightColor: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="field-row">
                    <span className="field-label">Side Rim Tint</span>
                    <input
                      type="color"
                      value={config.lighting.rimColor}
                      onChange={(e) =>
                        persistConfig({
                          ...config,
                          lighting: { ...config.lighting, rimColor: e.target.value },
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'desktop' && (
        <div className="studio-single-scroll">
          <div className="studio-grid-two">
            <section className="panel-card">
              <div className="panel-heading">
                <Monitor size={15} strokeWidth={1.75} className="lucide-icon" />
                <span>Desktop Integration</span>
              </div>

              <div className="toggle-list">
                <label className="toggle-row">
                  <div>
                    <div className="toggle-title">Auto-Start with Desktop</div>
                    <div className="toggle-sub">
                      Launch Globe automatically when signing into Windows, macOS, or Linux.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoStart}
                    onChange={async (e) => {
                      const updated = await window.globeAPI?.toggleAutoStart(e.target.checked);
                      if (updated) setConfig(updated);
                    }}
                  />
                </label>

                <label className="toggle-row">
                  <div>
                    <div className="toggle-title">Float Above Windows</div>
                    <div className="toggle-sub">
                      Off by default so the globe stays only on your desktop behind active windows.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.alwaysOnTop}
                    onChange={(e) => persistConfig({ ...config, alwaysOnTop: e.target.checked })}
                  />
                </label>

                <label className="toggle-row">
                  <div>
                    <div className="toggle-title">Launch Centered on Screen</div>
                    <div className="toggle-sub">
                      Start Globe at the center of your primary desktop on every launch.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.launchAtCenterOnStart !== false}
                    onChange={(e) =>
                      persistConfig({ ...config, launchAtCenterOnStart: e.target.checked })
                    }
                  />
                </label>

                <label className="toggle-row">
                  <div>
                    <div className="toggle-title">Slide-In Animation on Launch</div>
                    <div className="toggle-sub">
                      Smoothly slide and scale the globe in when opened.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.slideOutOnLaunch}
                    onChange={(e) =>
                      persistConfig({ ...config, slideOutOnLaunch: e.target.checked })
                    }
                  />
                </label>

                <label className="slider-row" style={{ padding: '4px 2px' }}>
                  <span className="slider-head">
                    <span>Slide-In Animation Speed</span>
                    <span className="mono-val">{config.slideDurationMs ?? 460} ms</span>
                  </span>
                  <input
                    type="range"
                    min={180}
                    max={1200}
                    step={20}
                    value={config.slideDurationMs ?? 460}
                    onChange={(e) =>
                      persistConfig({ ...config, slideDurationMs: Number(e.target.value) })
                    }
                  />
                </label>

                <label className="toggle-row">
                  <div>
                    <div className="toggle-title">Show Tile Label on Hover</div>
                    <div className="toggle-sub">
                      Display a compact floating pill below the sphere when hovering a tile.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.showTileLabelsOnHover}
                    onChange={(e) =>
                      persistConfig({ ...config, showTileLabelsOnHover: e.target.checked })
                    }
                  />
                </label>

                <label className="toggle-row">
                  <div>
                    <div className="toggle-title">Lock Desktop Position</div>
                    <div className="toggle-sub">
                      Prevent accidental right-click dragging from moving the globe.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(config.lockPosition)}
                    onChange={(e) =>
                      persistConfig({ ...config, lockPosition: e.target.checked })
                    }
                  />
                </label>

                <label className="toggle-row">
                  <div>
                    <div className="toggle-title">Double-Click to Launch Tiles</div>
                    <div className="toggle-sub">
                      Require a double-click on tiles so fast spinning never launches apps by
                      accident.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(config.launchOnDoubleClick)}
                    onChange={(e) =>
                      persistConfig({ ...config, launchOnDoubleClick: e.target.checked })
                    }
                  />
                </label>

                <label className="toggle-row">
                  <div>
                    <div className="toggle-title">Mouse Wheel to Spin</div>
                    <div className="toggle-sub">
                      Scroll over the globe to spin left/right (hold Shift to tilt up/down).
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.scrollToSpin !== false}
                    onChange={(e) =>
                      persistConfig({ ...config, scrollToSpin: e.target.checked })
                    }
                  />
                </label>

                <label className="toggle-row">
                  <div>
                    <div className="toggle-title">Automatic OTA Updates</div>
                    <div className="toggle-sub">
                      Check and download new releases automatically in the background, installing on
                      restart.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.autoUpdate !== false}
                    onChange={async (e) => {
                      const updated = await window.globeAPI?.toggleAutoUpdate(e.target.checked);
                      if (updated) setConfig(updated);
                    }}
                  />
                </label>

                <div className="ota-status-card">
                  <div className="ota-status-meta">
                    <span className="ota-version-tag">v{otaStatus.currentVersion}</span>
                    <span className="ota-status-msg">
                      {otaStatus.message ||
                        (config.autoUpdate !== false
                          ? 'Automatic background updates active.'
                          : 'Automatic updates disabled.')}
                    </span>
                  </div>
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={otaStatus.state === 'checking' || otaStatus.state === 'downloading'}
                      onClick={async () => {
                        const res = await window.globeAPI?.checkForUpdates();
                        if (res) setOtaStatus(res);
                      }}
                    >
                      <RefreshCw size={13} strokeWidth={1.75} />
                      <span>
                        {otaStatus.state === 'checking' ? 'Checking...' : 'Check for Updates'}
                      </span>
                    </button>
                    {otaStatus.state === 'downloaded' && (
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => window.globeAPI?.installUpdateNow()}
                      >
                        <Download size={13} strokeWidth={2} />
                        <span>Restart & Install</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <section className="panel-card">
              <div className="panel-heading">
                <Globe size={15} strokeWidth={1.75} className="lucide-icon" />
                <span>Size, Spin & Shortcuts</span>
              </div>

              <div className="slider-stack">
                <label className="slider-row">
                  <span className="slider-head">
                    <span>Globe Size</span>
                    <span className="mono-val">
                      {config.globeSize} px ({Math.round((config.globeSize / 272) * 100)}%)
                    </span>
                  </span>
                  <input
                    type="range"
                    min={140}
                    max={480}
                    step={4}
                    value={config.globeSize}
                    onChange={(e) =>
                      persistConfig({ ...config, globeSize: Number(e.target.value) })
                    }
                  />
                </label>

                <div className="btn-row">
                  {[
                    { label: 'Compact (180px)', size: 180 },
                    { label: 'Default (272px)', size: 272 },
                    { label: 'Large (360px)', size: 360 },
                    { label: 'XL (440px)', size: 440 },
                  ].map((preset) => (
                    <button
                      key={preset.size}
                      type="button"
                      className={`kind-pill ${config.globeSize === preset.size ? 'is-active' : ''}`}
                      onClick={() => persistConfig({ ...config, globeSize: preset.size })}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <label className="slider-row">
                  <span className="slider-head">
                    <span>Idle Spin Speed</span>
                    <span className="mono-val">
                      {config.idleSpinSpeed === 0
                        ? 'Paused'
                        : `${config.idleSpinSpeed.toFixed(2)} (${(config.idleSpinDirection ?? 1) === 1 ? 'Right' : 'Left'})`}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.02}
                    value={config.idleSpinSpeed}
                    onChange={(e) =>
                      persistConfig({ ...config, idleSpinSpeed: Number(e.target.value) })
                    }
                  />
                </label>

                <div className="btn-row">
                  <button
                    type="button"
                    className={`kind-pill ${(config.idleSpinDirection ?? 1) === -1 && config.idleSpinSpeed > 0 ? 'is-active' : ''}`}
                    onClick={() =>
                      persistConfig({
                        ...config,
                        idleSpinDirection: -1,
                        idleSpinSpeed: config.idleSpinSpeed > 0 ? config.idleSpinSpeed : 0.14,
                      })
                    }
                  >
                    Spin Left
                  </button>
                  <button
                    type="button"
                    className={`kind-pill ${config.idleSpinSpeed === 0 ? 'is-active' : ''}`}
                    onClick={() => persistConfig({ ...config, idleSpinSpeed: 0 })}
                  >
                    Pause
                  </button>
                  <button
                    type="button"
                    className={`kind-pill ${(config.idleSpinDirection ?? 1) === 1 && config.idleSpinSpeed > 0 ? 'is-active' : ''}`}
                    onClick={() =>
                      persistConfig({
                        ...config,
                        idleSpinDirection: 1,
                        idleSpinSpeed: config.idleSpinSpeed > 0 ? config.idleSpinSpeed : 0.14,
                      })
                    }
                  >
                    Spin Right
                  </button>
                  <button
                    type="button"
                    className="kind-pill"
                    onClick={() =>
                      persistConfig({
                        ...config,
                        idleSpinDirection: (config.idleSpinDirection ?? 1) === 1 ? -1 : 1,
                        idleSpinPitch: -(config.idleSpinPitch ?? 0),
                      })
                    }
                  >
                    Reverse
                  </button>
                </div>

                <label className="slider-row">
                  <span className="slider-head">
                    <span>Vertical Tilt Spin</span>
                    <span className="mono-val">{(config.idleSpinPitch ?? 0).toFixed(2)}</span>
                  </span>
                  <div className="input-with-actions">
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.05}
                      value={config.idleSpinPitch ?? 0}
                      onChange={(e) =>
                        persistConfig({ ...config, idleSpinPitch: Number(e.target.value) })
                      }
                    />
                    <button
                      type="button"
                      className="kind-pill"
                      onClick={() => persistConfig({ ...config, idleSpinPitch: 0 })}
                    >
                      Level
                    </button>
                  </div>
                </label>
              </div>

              <div className="field-row" style={{ marginTop: 14 }}>
                <span className="field-label">Search Overlay Shortcut (Keyboard-Only Access)</span>
                <div className="input-with-actions">
                  <input
                    type="text"
                    className="mono-input"
                    value={shortcutDraft}
                    placeholder="CommandOrControl+Shift+Space"
                    onChange={(e) => setShortcutDraft(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={async () => {
                      const res = await window.globeAPI?.registerSearchShortcut(shortcutDraft);
                      if (!res) return;
                      if (res.ok) {
                        setConfig(res.config);
                        setShortcutFeedback({
                          ok: true,
                          msg: `Active shortcut: ${res.config.searchShortcut}`,
                        });
                      } else {
                        setShortcutFeedback({
                          ok: false,
                          msg: res.error || 'Could not register shortcut',
                        });
                      }
                      window.setTimeout(() => setShortcutFeedback(null), 3000);
                    }}
                  >
                    Apply
                  </button>
                </div>
                <div className="btn-row" style={{ marginTop: 6 }}>
                  {[
                    'CommandOrControl+Shift+Space',
                    'Alt+Shift+Space',
                    'CommandOrControl+Alt+G',
                    'CommandOrControl+Shift+K',
                  ].map((acc) => (
                    <button
                      key={acc}
                      type="button"
                      className={`kind-pill ${config.searchShortcut === acc ? 'is-active' : ''}`}
                      onClick={async () => {
                        setShortcutDraft(acc);
                        const res = await window.globeAPI?.registerSearchShortcut(acc);
                        if (!res) return;
                        if (res.ok) {
                          setConfig(res.config);
                          setShortcutFeedback({ ok: true, msg: `Active shortcut: ${acc}` });
                        } else {
                          setShortcutFeedback({
                            ok: false,
                            msg: res.error || 'Unavailable',
                          });
                        }
                        window.setTimeout(() => setShortcutFeedback(null), 3000);
                      }}
                    >
                      {acc.replace('CommandOrControl', 'Ctrl/Cmd')}
                    </button>
                  ))}
                </div>
                {shortcutFeedback && (
                  <div
                    className="inline-status-msg"
                    style={{ color: shortcutFeedback.ok ? '#23AE68' : '#ff9a7a' }}
                  >
                    {shortcutFeedback.msg}
                  </div>
                )}
              </div>

              <div className="two-col-fields" style={{ marginTop: 12 }}>
                <div className="field-row">
                  <span className="field-label">Reset Rotation Shortcut</span>
                  <div className="input-with-actions">
                    <input
                      type="text"
                      className="mono-input"
                      value={resetShortcutDraft}
                      onChange={(e) => setResetShortcutDraft(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={async () => {
                        const res = await window.globeAPI?.registerShortcut(
                          'resetRotation',
                          resetShortcutDraft
                        );
                        if (!res) return;
                        if (res.ok) {
                          setConfig(res.config);
                          setShortcutFeedback({
                            ok: true,
                            msg: `Reset rotation shortcut: ${res.config.resetRotationShortcut}`,
                          });
                        } else {
                          setShortcutFeedback({
                            ok: false,
                            msg: res.error || 'Could not register shortcut',
                          });
                        }
                        window.setTimeout(() => setShortcutFeedback(null), 3000);
                      }}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </div>

              <div className="two-col-fields" style={{ marginTop: 12 }}>
                <div className="field-row">
                  <span className="field-label">Local Help Shortcut</span>
                  <div className="input-with-actions">
                    <input
                      type="text"
                      className="mono-input"
                      value={helpShortcutDraft}
                      onChange={(e) => setHelpShortcutDraft(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={async () => {
                        const res = await window.globeAPI?.registerShortcut(
                          'help',
                          helpShortcutDraft
                        );
                        if (!res) return;
                        if (res.ok) {
                          setConfig(res.config);
                          setShortcutFeedback({
                            ok: true,
                            msg: `Help shortcut: ${res.config.helpShortcut}`,
                          });
                        } else {
                          setShortcutFeedback({
                            ok: false,
                            msg: res.error || 'Could not register shortcut',
                          });
                        }
                        window.setTimeout(() => setShortcutFeedback(null), 3000);
                      }}
                    >
                      Apply
                    </button>
                  </div>
                </div>

                <div className="field-row">
                  <span className="field-label">Exit Globe Shortcut</span>
                  <div className="input-with-actions">
                    <input
                      type="text"
                      className="mono-input"
                      value={exitShortcutDraft}
                      onChange={(e) => setExitShortcutDraft(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={async () => {
                        const res = await window.globeAPI?.registerShortcut(
                          'exit',
                          exitShortcutDraft
                        );
                        if (!res) return;
                        if (res.ok) {
                          setConfig(res.config);
                          setShortcutFeedback({
                            ok: true,
                            msg: `Exit shortcut: ${res.config.exitShortcut}`,
                          });
                        } else {
                          setShortcutFeedback({
                            ok: false,
                            msg: res.error || 'Could not register shortcut',
                          });
                        }
                        window.setTimeout(() => setShortcutFeedback(null), 3000);
                      }}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </div>

              <div className="btn-row" style={{ marginTop: 16 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => window.globeAPI?.resetGlobeRotation()}
                >
                  <Compass size={13} strokeWidth={1.75} />
                  <span>Reset Rotation</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => window.globeAPI?.replaySlideOut()}
                >
                  <MoveHorizontal size={13} strokeWidth={1.75} />
                  <span>Replay Slide-In</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => window.globeAPI?.resetWindowPosition()}
                >
                  <Crosshair size={13} strokeWidth={1.75} />
                  <span>Center on Screen</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={async () => {
                    const res = await window.globeAPI?.exportConfigBackup();
                    if (res?.ok) {
                      setShortcutFeedback({ ok: true, msg: 'Backup exported successfully.' });
                      window.setTimeout(() => setShortcutFeedback(null), 3000);
                    }
                  }}
                >
                  <Download size={13} strokeWidth={1.75} />
                  <span>Export Backup</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={async () => {
                    const res = await window.globeAPI?.importConfigBackup();
                    if (res?.ok && res.config) {
                      setConfig(res.config);
                      setShortcutFeedback({ ok: true, msg: 'Backup restored successfully.' });
                      window.setTimeout(() => setShortcutFeedback(null), 3000);
                    } else if (res?.error) {
                      setShortcutFeedback({ ok: false, msg: res.error });
                      window.setTimeout(() => setShortcutFeedback(null), 3000);
                    }
                  }}
                >
                  <Upload size={13} strokeWidth={1.75} />
                  <span>Import Backup</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={async () => {
                    const def = createDefaultConfig();
                    await persistConfig(def);
                    await window.globeAPI?.registerShortcut('search', def.searchShortcut);
                    await window.globeAPI?.registerShortcut(
                      'resetRotation',
                      def.resetRotationShortcut
                    );
                    await window.globeAPI?.registerShortcut('help', def.helpShortcut);
                    await window.globeAPI?.registerShortcut('exit', def.exitShortcut);
                  }}
                >
                  <RefreshCw size={13} strokeWidth={1.75} />
                  <span>Restore Defaults</span>
                </button>
              </div>

              <div className="controls-cheat-card">
                <div className="cheat-item">
                  <span className="cheat-key">Left Drag</span>
                  <span className="cheat-desc">Spin sphere freely in all directions</span>
                </div>
                <div className="cheat-item">
                  <span className="cheat-key">Left Click Tile</span>
                  <span className="cheat-desc">Launch app, folder, URL, or shell command</span>
                </div>
                <div className="cheat-item">
                  <span className="cheat-key">Right Drag</span>
                  <span className="cheat-desc">Move globe anywhere across your desktop</span>
                </div>
                <div className="cheat-item">
                  <span className="cheat-key">Alt + Right Drag</span>
                  <span className="cheat-desc">Rotate globe horizontally around vertical axis</span>
                </div>
                <div className="cheat-item">
                  <span className="cheat-key">Right Click</span>
                  <span className="cheat-desc">Open macOS-style quick context menu</span>
                </div>
                <div className="cheat-item">
                  <span className="cheat-key">
                    {(config.searchShortcut || 'CommandOrControl+Shift+Space').replace(
                      'CommandOrControl',
                      'Ctrl/Cmd'
                    )}
                  </span>
                  <span className="cheat-desc">Toggle centered macOS search box over globe</span>
                </div>
                <div className="cheat-item">
                  <span className="cheat-key">
                    {(config.resetRotationShortcut || 'CommandOrControl+Shift+R').replace(
                      'CommandOrControl',
                      'Ctrl/Cmd'
                    )}
                  </span>
                  <span className="cheat-desc">Reset sphere to initial starting rotation</span>
                </div>
                <div className="cheat-item">
                  <span className="cheat-key">
                    {(config.helpShortcut || 'CommandOrControl+Shift+H').replace(
                      'CommandOrControl',
                      'Ctrl/Cmd'
                    )}
                  </span>
                  <span className="cheat-desc">Open local Help & Shortcuts reference page</span>
                </div>
                <div className="cheat-item">
                  <span className="cheat-key">
                    {(config.exitShortcut || 'CommandOrControl+Shift+Q').replace(
                      'CommandOrControl',
                      'Ctrl/Cmd'
                    )}
                  </span>
                  <span className="cheat-desc">Exit Globe cleanly without touching other apps</span>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
