import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { createDefaultConfig } from '../shared/palette';
import type { GlobeConfig, TileItem } from '../shared/types';
import { GlobeCanvas } from './GlobeCanvas';
import './globe.css';

declare global {
  interface Window {
    globeAPI?: import('../../electron/preload').GlobeAPI;
  }
}

export const GlobeApp: React.FC = () => {
  const [config, setConfig] = useState<GlobeConfig>(() => createDefaultConfig());
  const [hoveredTile, setHoveredTile] = useState<TileItem | null>(null);
  const [slideKey, setSlideKey] = useState<number>(1);
  const [sliding, setSliding] = useState<boolean>(true);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);

  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeResultIdx, setActiveResultIdx] = useState<number>(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery('');
    setActiveResultIdx(0);
    window.globeAPI?.notifySearchClosed();
    window.globeAPI?.setIgnoreMouseEvents(true);
  }, []);

  useEffect(() => {
    const api = window.globeAPI;
    if (!api) return;

    api.getConfig().then((cfg) => setConfig(cfg));

    const offCfg = api.onConfigUpdated((cfg) => {
      setConfig(cfg);
    });

    const offSlide = api.onReplaySlideOut(() => {
      setSliding(false);
      requestAnimationFrame(() => {
        setSliding(true);
        setSlideKey((k) => k + 1);
      });
    });

    const offSearch = api.onToggleSearch(() => {
      setSearchOpen((prev) => {
        if (prev) {
          setSearchQuery('');
          setActiveResultIdx(0);
          api.notifySearchClosed();
          api.setIgnoreMouseEvents(true);
          return false;
        }
        setSearchQuery('');
        setActiveResultIdx(0);
        return true;
      });
    });

    return () => {
      offCfg();
      offSlide();
      offSearch();
    };
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    window.globeAPI?.setIgnoreMouseEvents(false);
    const raf = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [searchOpen]);

  useEffect(() => {
    if (!sliding) return;
    const timer = window.setTimeout(() => setSliding(false), 620);
    return () => window.clearTimeout(timer);
  }, [slideKey, sliding]);

  const handleLaunchTile = useCallback(async (tile: TileItem) => {
    if (!window.globeAPI) return;
    const res = await window.globeAPI.launchTile(tile);
    if (!res.ok) {
      setLaunchNotice(res.error || `Could not launch ${tile.label}`);
      window.setTimeout(() => setLaunchNotice(null), 2600);
    }
  }, []);

  const handleOpenContextMenu = useCallback(
    (screenX: number, screenY: number, hoveredTileId: string | null) => {
      window.globeAPI?.openContextMenu({
        screenX,
        screenY,
        hoveredTileId,
      });
    },
    []
  );

  const handlePointerInside = useCallback(
    (inside: boolean) => {
      if (searchOpen) {
        window.globeAPI?.setIgnoreMouseEvents(false);
        return;
      }
      window.globeAPI?.setIgnoreMouseEvents(!inside);
    },
    [searchOpen]
  );

  const matchingTiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return config.tiles
      .filter(
        (t) =>
          t.label.toLowerCase().includes(q) ||
          t.target.toLowerCase().includes(q) ||
          t.kind.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [config.tiles, searchQuery]);

  useEffect(() => {
    setActiveResultIdx(0);
  }, [searchQuery]);

  const executeSearchSelection = async (tile?: TileItem) => {
    if (tile) {
      await handleLaunchTile(tile);
      closeSearch();
      return;
    }
    const q = searchQuery.trim();
    if (!q) return;
    const looksLikeUrl = /^https?:\/\//i.test(q) || /^[\w-]+\.[a-z]{2,}(\/.*)?$/i.test(q);
    await handleLaunchTile({
      id: 'ad-hoc-search',
      label: q,
      kind: looksLikeUrl ? 'url' : 'command',
      target: q,
      iconMode: 'text',
      color: '#D4882A',
    });
    closeSearch();
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSearch();
      return;
    }
    if (e.key === 'ArrowDown' && matchingTiles.length > 0) {
      e.preventDefault();
      setActiveResultIdx((i) => (i + 1) % matchingTiles.length);
      return;
    }
    if (e.key === 'ArrowUp' && matchingTiles.length > 0) {
      e.preventDefault();
      setActiveResultIdx((i) => (i - 1 + matchingTiles.length) % matchingTiles.length);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = matchingTiles[activeResultIdx] ?? matchingTiles[0];
      executeSearchSelection(chosen);
    }
  };

  const diameter = config.globeSize;
  const scaleRatio = Math.max(0.68, Math.min(1.45, diameter / 272));
  const searchBarWidth = Math.max(248, Math.round(diameter * 1.18));

  const lightingGlowStyle = (() => {
    const p = config.lighting.preset;
    if (p === 'top-zenith') {
      return 'radial-gradient(circle at 50% 14%, rgba(255, 250, 240, 0.16), transparent 62%)';
    }
    if (p === 'left-rim') {
      return 'radial-gradient(circle at 12% 48%, rgba(240, 198, 140, 0.16), transparent 60%)';
    }
    if (p === 'right-rim') {
      return 'radial-gradient(circle at 88% 48%, rgba(164, 218, 255, 0.16), transparent 60%)';
    }
    if (p === 'dual-sides') {
      return 'radial-gradient(circle at 10% 50%, rgba(246, 180, 108, 0.14), transparent 48%), radial-gradient(circle at 90% 50%, rgba(91, 194, 231, 0.14), transparent 48%)';
    }
    return 'radial-gradient(circle at 30% 18%, rgba(255, 245, 228, 0.14), transparent 62%)';
  })();

  const stageStyle = {
    '--globe-size': `${diameter}px`,
    '--globe-scale': scaleRatio,
  } as React.CSSProperties;

  return (
    <div
      className="globe-stage"
      style={stageStyle}
      onMouseDown={(e) => {
        if (searchOpen && e.target === e.currentTarget) {
          closeSearch();
        }
      }}
    >
      {/* Subtle mechanical origin slit during FL Studio-style slide-out */}
      <div
        key={`anchor-${slideKey}`}
        className={`globe-slide-anchor ${sliding ? 'is-active' : ''}`}
        style={{
          height: Math.round(diameter * 0.56),
          left: `calc(50% - ${Math.round(diameter * 0.62)}px)`,
        }}
      />

      <div
        key={`carrier-${slideKey}`}
        className={`globe-carrier ${sliding ? 'is-sliding-out' : ''}`}
        style={{ width: diameter, height: diameter }}
      >
        <div
          className="globe-rim-aura"
          style={{
            inset: `-${Math.round(diameter * 0.055)}px`,
            background: lightingGlowStyle,
          }}
        />
        <GlobeCanvas
          config={config}
          diameter={diameter}
          slidePulse={slideKey}
          onHoverTile={(tile) => setHoveredTile(tile)}
          onLaunchTile={handleLaunchTile}
          onOpenContextMenu={handleOpenContextMenu}
          onPointerInsideSphere={handlePointerInside}
        />
      </div>

      {/* macOS-style centered search bar + macOS-style close button (shortcut-only) */}
      {searchOpen && (
        <div
          className="macos-search-anchor"
          style={{ width: searchBarWidth }}
          role="dialog"
          aria-label="Globe Spotlight Search"
        >
          <div className="macos-search-row">
            <div className="macos-search-box">
              <Search size={15} strokeWidth={1.9} className="lucide-icon macos-search-ico" />
              <input
                ref={searchInputRef}
                type="text"
                className="macos-search-input"
                value={searchQuery}
                placeholder="Search tiles or run command..."
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
              />
              {searchQuery.trim().length > 0 && (
                <span className="macos-enter-badge" title="Press Enter to launch">
                  <CornerDownLeft size={11} strokeWidth={2} />
                </span>
              )}
            </div>

            <button
              type="button"
              className="macos-close-btn"
              aria-label="Close search"
              title="Close (Esc)"
              onClick={closeSearch}
            >
              <span className="macos-close-dot">
                <X size={12} strokeWidth={2.4} />
              </span>
            </button>
          </div>

          {searchQuery.trim().length > 0 && (
            <div className="macos-search-results" role="listbox">
              {matchingTiles.length > 0 ? (
                matchingTiles.map((tile, idx) => (
                  <button
                    key={tile.id}
                    type="button"
                    role="option"
                    aria-selected={idx === activeResultIdx}
                    className={`macos-result-item ${idx === activeResultIdx ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveResultIdx(idx)}
                    onClick={() => executeSearchSelection(tile)}
                  >
                    <span
                      className="macos-result-swatch"
                      style={{ backgroundColor: tile.color }}
                    />
                    <span className="macos-result-label">{tile.label}</span>
                    <span className="macos-result-kind">{tile.kind}</span>
                  </button>
                ))
              ) : (
                <button
                  type="button"
                  className="macos-result-item is-active"
                  onClick={() => executeSearchSelection(undefined)}
                >
                  <span className="macos-result-swatch" style={{ backgroundColor: '#D4882A' }} />
                  <span className="macos-result-label">
                    Run &ldquo;{searchQuery.trim()}&rdquo;
                  </span>
                  <span className="macos-result-kind">exec</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {!searchOpen && config.showTileLabelsOnHover && hoveredTile && (
        <div
          className="globe-hover-pill"
          role="status"
          style={{
            top: `calc(50% + ${Math.round(diameter * 0.5 + 10)}px)`,
          }}
        >
          <span
            className="globe-hover-dot"
            style={{ backgroundColor: hoveredTile.color }}
          />
          <span className="globe-hover-text">{hoveredTile.label}</span>
          <span className="globe-hover-kind">{hoveredTile.kind}</span>
        </div>
      )}

      {launchNotice && (
        <div className="globe-error-pill" role="alert">
          {launchNotice}
        </div>
      )}
    </div>
  );
};
