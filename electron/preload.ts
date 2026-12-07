import { contextBridge, ipcRenderer } from 'electron';
import type {
  ContextMenuPayload,
  ExtractedFileInfo,
  GlobeConfig,
  LaunchResult,
  OtaUpdateStatus,
  TileItem,
} from '../src/shared/types';

export type ShortcutRole = 'search' | 'resetRotation' | 'help' | 'exit';

export interface GlobeAPI {
  getConfig: () => Promise<GlobeConfig>;
  saveConfig: (config: GlobeConfig) => Promise<GlobeConfig>;
  onConfigUpdated: (cb: (config: GlobeConfig) => void) => () => void;
  onReplaySlideOut: (cb: () => void) => () => void;
  onResetRotation: (cb: () => void) => () => void;
  onToggleSearch: (cb: () => void) => () => void;
  onMenuOpened: (
    cb: (payload: { config: GlobeConfig; hoveredTileId?: string | null; requestId?: number }) => void
  ) => () => void;
  onMenuPreparePaint: (cb: (requestId: number) => void) => () => void;
  onStudioEditTile: (cb: (tileId: string | null) => void) => () => void;
  onUpdateStatus: (cb: (status: OtaUpdateStatus) => void) => () => void;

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
  resizeContextMenu: (height: number) => void;
  notifyMenuReady: (requestId: number, width: number, height: number) => void;
  notifyMenuPainted: (requestId: number) => void;

  openStudio: (tileId?: string | null) => void;
  closeStudio: () => void;
  minimizeStudio: () => void;

  openHelp: () => void;
  closeHelp: () => void;
  minimizeHelp: () => void;

  toggleAutoStart: (enabled: boolean) => Promise<GlobeConfig>;
  toggleAutoUpdate: (enabled: boolean) => Promise<GlobeConfig>;
  exportConfigBackup: () => Promise<{ ok: boolean; path?: string; error?: string }>;
  importConfigBackup: () => Promise<{ ok: boolean; config?: GlobeConfig; error?: string }>;
  getUpdateStatus: () => Promise<OtaUpdateStatus>;
  checkForUpdates: () => Promise<OtaUpdateStatus>;
  installUpdateNow: () => void;
  randomizeColors: () => Promise<GlobeConfig>;
  registerSearchShortcut: (accelerator: string) => Promise<{ ok: boolean; error?: string; config: GlobeConfig }>;
  registerShortcut: (
    role: ShortcutRole,
    accelerator: string
  ) => Promise<{ ok: boolean; error?: string; config: GlobeConfig }>;
  openSearchOverlay: () => void;
  notifySearchClosed: () => void;
  resetGlobeRotation: () => void;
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
  onResetRotation: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('globe:reset-rotation', handler);
    return () => ipcRenderer.removeListener('globe:reset-rotation', handler);
  },
  onToggleSearch: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('globe:toggle-search', handler);
    return () => ipcRenderer.removeListener('globe:toggle-search', handler);
  },
  onMenuOpened: (cb) => {
    const handler = (
      _e: Electron.IpcRendererEvent,
      payload: { config: GlobeConfig; hoveredTileId?: string | null; requestId?: number }
    ) => cb(payload);
    ipcRenderer.on('menu:opened', handler);
    return () => ipcRenderer.removeListener('menu:opened', handler);
  },
  onMenuPreparePaint: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, requestId: number) => cb(requestId);
    ipcRenderer.on('menu:prepare-paint', handler);
    return () => ipcRenderer.removeListener('menu:prepare-paint', handler);
  },
  onStudioEditTile: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, tileId: string | null) => cb(tileId);
    ipcRenderer.on('studio:edit-tile', handler);
    return () => ipcRenderer.removeListener('studio:edit-tile', handler);
  },
  onUpdateStatus: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, status: OtaUpdateStatus) => cb(status);
    ipcRenderer.on('globe:update-status', handler);
    return () => ipcRenderer.removeListener('globe:update-status', handler);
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
  resizeContextMenu: (height) => ipcRenderer.send('menu:resize', height),
  notifyMenuReady: (requestId, width, height) =>
    ipcRenderer.send('menu:ready', { requestId, width, height }),
  notifyMenuPainted: (requestId) => ipcRenderer.send('menu:painted', requestId),

  openStudio: (tileId = null) => ipcRenderer.send('studio:open', tileId),
  closeStudio: () => ipcRenderer.send('studio:close'),
  minimizeStudio: () => ipcRenderer.send('studio:minimize'),

  openHelp: () => ipcRenderer.send('help:open'),
  closeHelp: () => ipcRenderer.send('help:close'),
  minimizeHelp: () => ipcRenderer.send('help:minimize'),

  toggleAutoStart: (enabled) => ipcRenderer.invoke('globe:toggle-autostart', enabled),
  toggleAutoUpdate: (enabled) => ipcRenderer.invoke('globe:toggle-autoupdate', enabled),
  exportConfigBackup: () => ipcRenderer.invoke('globe:export-config'),
  importConfigBackup: () => ipcRenderer.invoke('globe:import-config'),
  getUpdateStatus: () => ipcRenderer.invoke('globe:get-update-status'),
  checkForUpdates: () => ipcRenderer.invoke('globe:check-updates'),
  installUpdateNow: () => ipcRenderer.send('globe:install-update'),
  randomizeColors: () => ipcRenderer.invoke('globe:randomize-colors'),
  registerSearchShortcut: (accelerator) =>
    ipcRenderer.invoke('globe:register-shortcut', 'search', accelerator),
  registerShortcut: (role, accelerator) =>
    ipcRenderer.invoke('globe:register-shortcut', role, accelerator),
  openSearchOverlay: () => ipcRenderer.send('globe:open-search'),
  notifySearchClosed: () => ipcRenderer.send('globe:search-closed'),
  resetGlobeRotation: () => ipcRenderer.send('globe:reset-rotation-req'),
  replaySlideOut: () => ipcRenderer.send('globe:trigger-slide-out'),
  hideGlobe: () => ipcRenderer.send('globe:hide'),
  quitApp: () => ipcRenderer.send('globe:quit'),
};

contextBridge.exposeInMainWorld('globeAPI', api);
