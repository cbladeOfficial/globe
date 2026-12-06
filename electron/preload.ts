import { contextBridge, ipcRenderer } from 'electron';
import type {
  ContextMenuPayload,
  ExtractedFileInfo,
  GlobeConfig,
  LaunchResult,
  TileItem,
} from '../src/shared/types';

export interface GlobeAPI {
  getConfig: () => Promise<GlobeConfig>;
  saveConfig: (config: GlobeConfig) => Promise<GlobeConfig>;
  onConfigUpdated: (cb: (config: GlobeConfig) => void) => () => void;
  onReplaySlideOut: (cb: () => void) => () => void;
  onToggleSearch: (cb: () => void) => () => void;
  onMenuOpened: (cb: (payload: { config: GlobeConfig; hoveredTileId?: string | null }) => void) => () => void;
  onStudioEditTile: (cb: (tileId: string | null) => void) => () => void;

  launchTile: (tile: TileItem) => Promise<LaunchResult>;
  pickExecutableOrFile: () => Promise<ExtractedFileInfo | null>;
  pickFolder: () => Promise<ExtractedFileInfo | null>;
  pickCustomImage: () => Promise<string | null>;
  extractFileInfo: (filePath: string) => Promise<ExtractedFileInfo>;

  setIgnoreMouseEvents: (ignore: boolean) => void;
  startWindowDrag: () => void;
  endWindowDrag: () => void;
  resetWindowPosition: () => Promise<void>;

  openContextMenu: (payload: ContextMenuPayload) => void;
  closeContextMenu: () => void;
  openStudio: (tileId?: string | null) => void;
  closeStudio: () => void;
  minimizeStudio: () => void;

  toggleAutoStart: (enabled: boolean) => Promise<GlobeConfig>;
  randomizeColors: () => Promise<GlobeConfig>;
  registerSearchShortcut: (accelerator: string) => Promise<{ ok: boolean; error?: string; config: GlobeConfig }>;
  notifySearchClosed: () => void;
  replaySlideOut: () => void;
  hideGlobe: () => void;
  quitApp: () => void;
}

const api: GlobeAPI = {
  getConfig: () => ipcRenderer.invoke('globe:get-config'),
  saveConfig: (config) => ipcRenderer.invoke('globe:save-config', config),
  onConfigUpdated: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, cfg: GlobeConfig) => cb(cfg);
    ipcRenderer.on('globe:config-updated', handler);
    return () => ipcRenderer.removeListener('globe:config-updated', handler);
  },
  onReplaySlideOut: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('globe:replay-slide-out', handler);
    return () => ipcRenderer.removeListener('globe:replay-slide-out', handler);
  },
  onToggleSearch: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('globe:toggle-search', handler);
    return () => ipcRenderer.removeListener('globe:toggle-search', handler);
  },
  onMenuOpened: (cb) => {
    const handler = (
      _e: Electron.IpcRendererEvent,
      payload: { config: GlobeConfig; hoveredTileId?: string | null }
    ) => cb(payload);
    ipcRenderer.on('menu:opened', handler);
    return () => ipcRenderer.removeListener('menu:opened', handler);
  },
  onStudioEditTile: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, tileId: string | null) => cb(tileId);
    ipcRenderer.on('studio:edit-tile', handler);
    return () => ipcRenderer.removeListener('studio:edit-tile', handler);
  },

  launchTile: (tile) => ipcRenderer.invoke('globe:launch-tile', tile),
  pickExecutableOrFile: () => ipcRenderer.invoke('globe:pick-file'),
  pickFolder: () => ipcRenderer.invoke('globe:pick-folder'),
  pickCustomImage: () => ipcRenderer.invoke('globe:pick-image'),
  extractFileInfo: (filePath) => ipcRenderer.invoke('globe:extract-file-info', filePath),

  setIgnoreMouseEvents: (ignore) => ipcRenderer.send('globe:set-ignore-mouse', ignore),
  startWindowDrag: () => ipcRenderer.send('globe:drag-start'),
  endWindowDrag: () => ipcRenderer.send('globe:drag-end'),
  resetWindowPosition: () => ipcRenderer.invoke('globe:reset-position'),

  openContextMenu: (payload) => ipcRenderer.send('globe:open-context-menu', payload),
  closeContextMenu: () => ipcRenderer.send('menu:close'),
  openStudio: (tileId = null) => ipcRenderer.send('studio:open', tileId),
  closeStudio: () => ipcRenderer.send('studio:close'),
  minimizeStudio: () => ipcRenderer.send('studio:minimize'),

  toggleAutoStart: (enabled) => ipcRenderer.invoke('globe:toggle-autostart', enabled),
  randomizeColors: () => ipcRenderer.invoke('globe:randomize-colors'),
  registerSearchShortcut: (accelerator) =>
    ipcRenderer.invoke('globe:register-search-shortcut', accelerator),
  notifySearchClosed: () => ipcRenderer.send('globe:search-closed'),
  replaySlideOut: () => ipcRenderer.send('globe:trigger-slide-out'),
  hideGlobe: () => ipcRenderer.send('globe:hide'),
  quitApp: () => ipcRenderer.send('globe:quit'),
};

contextBridge.exposeInMainWorld('globeAPI', api);
