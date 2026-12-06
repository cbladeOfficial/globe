import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  Tray,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { getAutoStartEnabled, setAutoStartEnabled } from './autostart';
import { loadConfig, saveConfig } from './configStore';
import { extractFileInfo, launchTile } from './launcher';
import { LIGHTING_PRESETS, randomizeTilesFromReference } from '../src/shared/palette';
import type { ContextMenuPayload, GlobeConfig, LightingPreset } from '../src/shared/types';

const isDev = !app.isPackaged;
const DEV_SERVER_URL = 'http://localhost:5173';

let globeWindow: BrowserWindow | null = null;
let menuWindow: BrowserWindow | null = null;
let studioWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let currentConfig: GlobeConfig;
let isQuitting = false;

let dragInterval: NodeJS.Timeout | null = null;
let dragStartCursor: { x: number; y: number } | null = null;
let dragStartBounds: Electron.Rectangle | null = null;
let isSearchOpen = false;
let registeredShortcut: string | null = null;

function getStageDimensions(globeSize: number): { width: number; height: number } {
  return {
    width: Math.max(Math.round(globeSize * 1.48), 360),
    height: Math.max(Math.round(globeSize * 1.42), 300),
  };
}

function triggerSearchOverlay(): void {
  if (!globeWindow || globeWindow.isDestroyed()) {
    createGlobeWindow();
  }
  if (!globeWindow) return;

  if (!globeWindow.isVisible()) {
    globeWindow.show();
  }
  isSearchOpen = true;
  if (process.platform === 'win32' || process.platform === 'darwin') {
    globeWindow.setIgnoreMouseEvents(false);
  }
  globeWindow.focus();
  globeWindow.webContents.send('globe:toggle-search');
}

function registerGlobalSearchShortcut(accelerator: string): { ok: boolean; error?: string } {
  const trimmed = accelerator.trim();
  if (!trimmed) {
    return { ok: false, error: 'Shortcut cannot be empty.' };
  }
  if (registeredShortcut) {
    try {
      globalShortcut.unregister(registeredShortcut);
    } catch {
      // Ignore unregister errors
    }
    registeredShortcut = null;
  }
  try {
    const ok = globalShortcut.register(trimmed, () => {
      triggerSearchOverlay();
    });
    if (!ok) {
      return { ok: false, error: `Shortcut "${trimmed}" is unavailable or reserved by the OS.` };
    }
    registeredShortcut = trimmed;
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : `Invalid shortcut "${trimmed}"`,
    };
  }
}

function getAppIconPath(): string {
  const candidates = [
    path.join(__dirname, '..', '..', 'build', 'icon.png'),
    path.join(process.resourcesPath || '', 'build', 'icon.png'),
    path.join(app.getAppPath(), 'build', 'icon.png'),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return '';
}

function loadPage(win: BrowserWindow, pageFile: string): void {
  if (isDev) {
    win.loadURL(`${DEV_SERVER_URL}/${pageFile}`);
  } else {
    win.loadFile(path.join(__dirname, '..', '..', 'dist', pageFile));
  }
}

function broadcastConfig(cfg: GlobeConfig): void {
  const targets = [globeWindow, menuWindow, studioWindow];
  for (const win of targets) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('globe:config-updated', cfg);
    }
  }
}

function clampPositionToWorkArea(
  x: number,
  y: number,
  width: number,
  height: number
): { x: number; y: number } {
  const display = screen.getDisplayNearestPoint({ x, y });
  const wa = display.workArea;
  const clampedX = Math.max(wa.x - width * 0.35, Math.min(x, wa.x + wa.width - width * 0.65));
  const clampedY = Math.max(wa.y - height * 0.35, Math.min(y, wa.y + wa.height - height * 0.65));
  return { x: Math.round(clampedX), y: Math.round(clampedY) };
}

function createGlobeWindow(): void {
  const { width, height } = getStageDimensions(currentConfig.globeSize);
  const primary = screen.getPrimaryDisplay().workArea;

  const initialPos = currentConfig.windowPosition
    ? clampPositionToWorkArea(
        currentConfig.windowPosition.x,
        currentConfig.windowPosition.y,
        width,
        height
      )
    : {
        x: Math.round(primary.x + primary.width - width - 48),
        y: Math.round(primary.y + (primary.height - height) / 2),
      };

  globeWindow = new BrowserWindow({
    width,
    height,
    x: initialPos.x,
    y: initialPos.y,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: currentConfig.alwaysOnTop,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.platform === 'darwin') {
    globeWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  loadPage(globeWindow, 'index.html');

  globeWindow.once('ready-to-show', () => {
    if (!globeWindow) return;
    globeWindow.showInactive();
    if (process.platform === 'win32' || process.platform === 'darwin') {
      globeWindow.setIgnoreMouseEvents(true, { forward: true });
    }
    if (currentConfig.slideOutOnLaunch) {
      globeWindow.webContents.send('globe:replay-slide-out');
    }
  });

  globeWindow.on('closed', () => {
    globeWindow = null;
  });
}

function createMenuWindow(): void {
  menuWindow = new BrowserWindow({
    width: 278,
    height: 504,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  loadPage(menuWindow, 'menu.html');

  menuWindow.on('blur', () => {
    if (menuWindow && menuWindow.isVisible()) {
      menuWindow.hide();
    }
  });

  menuWindow.on('closed', () => {
    menuWindow = null;
  });
}

function openStudioWindow(editTileId: string | null = null): void {
  if (studioWindow && !studioWindow.isDestroyed()) {
    if (studioWindow.isMinimized()) studioWindow.restore();
    studioWindow.show();
    studioWindow.focus();
    studioWindow.webContents.send('studio:edit-tile', editTileId);
    return;
  }

  const iconPath = getAppIconPath();

  studioWindow = new BrowserWindow({
    width: 940,
    height: 676,
    minWidth: 780,
    minHeight: 560,
    frame: false,
    backgroundColor: '#0C0D10',
    show: false,
    icon: iconPath || undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  loadPage(studioWindow, 'studio.html');

  studioWindow.once('ready-to-show', () => {
    if (!studioWindow) return;
    studioWindow.show();
    if (editTileId) {
      studioWindow.webContents.send('studio:edit-tile', editTileId);
    }
  });

  studioWindow.on('closed', () => {
    studioWindow = null;
  });
}

function showGlobeAndSlideOut(): void {
  if (!globeWindow || globeWindow.isDestroyed()) {
    createGlobeWindow();
    return;
  }
  if (!globeWindow.isVisible()) {
    globeWindow.showInactive();
  }
  globeWindow.webContents.send('globe:replay-slide-out');
}

function applyLightingPreset(preset: Exclude<LightingPreset, 'custom'>): void {
  currentConfig = saveConfig({
    ...currentConfig,
    lighting: {
      preset,
      ...LIGHTING_PRESETS[preset],
    },
  });
  broadcastConfig(currentConfig);
  updateTrayMenu();
}

function updateTrayMenu(): void {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    {
      label: 'Slide Out Globe',
      click: () => showGlobeAndSlideOut(),
    },
    {
      label: 'Hide Globe',
      click: () => {
        if (globeWindow && !globeWindow.isDestroyed()) globeWindow.hide();
      },
    },
    { type: 'separator' },
    {
      label: 'Open Globe Studio',
      click: () => openStudioWindow(null),
    },
    {
      label: 'Randomize Tile Colors',
      click: () => {
        currentConfig = saveConfig({
          ...currentConfig,
          tiles: randomizeTilesFromReference(currentConfig.tiles, currentConfig.paletteStyle),
        });
        broadcastConfig(currentConfig);
      },
    },
    {
      label: 'Lighting Preset',
      submenu: [
        {
          label: 'Studio Top + Side',
          type: 'radio',
          checked: currentConfig.lighting.preset === 'studio-top-side',
          click: () => applyLightingPreset('studio-top-side'),
        },
        {
          label: 'Top Zenith',
          type: 'radio',
          checked: currentConfig.lighting.preset === 'top-zenith',
          click: () => applyLightingPreset('top-zenith'),
        },
        {
          label: 'Left Side Rim',
          type: 'radio',
          checked: currentConfig.lighting.preset === 'left-rim',
          click: () => applyLightingPreset('left-rim'),
        },
        {
          label: 'Right Side Rim',
          type: 'radio',
          checked: currentConfig.lighting.preset === 'right-rim',
          click: () => applyLightingPreset('right-rim'),
        },
        {
          label: 'Dual Sides Rim',
          type: 'radio',
          checked: currentConfig.lighting.preset === 'dual-sides',
          click: () => applyLightingPreset('dual-sides'),
        },
      ],
    },
    { type: 'separator' },
    {
      label: 'Auto-Start with Desktop',
      type: 'checkbox',
      checked: currentConfig.autoStart,
      click: (item) => {
        const active = setAutoStartEnabled(item.checked);
        currentConfig = saveConfig({ ...currentConfig, autoStart: active });
        broadcastConfig(currentConfig);
      },
    },
    {
      label: 'Always on Top',
      type: 'checkbox',
      checked: currentConfig.alwaysOnTop,
      click: (item) => {
        currentConfig = saveConfig({ ...currentConfig, alwaysOnTop: item.checked });
        if (globeWindow && !globeWindow.isDestroyed()) {
          globeWindow.setAlwaysOnTop(item.checked);
        }
        broadcastConfig(currentConfig);
      },
    },
    { type: 'separator' },
    {
      label: 'Quit Globe',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
}

function createTray(): void {
  const iconPath = getAppIconPath();
  let trayImg = iconPath ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
  if (!trayImg.isEmpty()) {
    trayImg = trayImg.resize({ width: 18, height: 18 });
  }
  tray = new Tray(trayImg);
  tray.setToolTip('Globe Launcher');
  tray.on('click', () => {
    showGlobeAndSlideOut();
  });
  updateTrayMenu();
}

function registerIpcHandlers(): void {
  ipcMain.handle('globe:get-config', () => currentConfig);

  ipcMain.handle('globe:save-config', (_e, next: GlobeConfig) => {
    const prevSize = currentConfig.globeSize;
    const prevAlwaysOnTop = currentConfig.alwaysOnTop;
    currentConfig = saveConfig(next);

    if (globeWindow && !globeWindow.isDestroyed()) {
      if (prevSize !== currentConfig.globeSize) {
        const bounds = globeWindow.getBounds();
        const centerX = bounds.x + bounds.width / 2;
        const centerY = bounds.y + bounds.height / 2;
        const dims = getStageDimensions(currentConfig.globeSize);
        globeWindow.setBounds({
          x: Math.round(centerX - dims.width / 2),
          y: Math.round(centerY - dims.height / 2),
          width: dims.width,
          height: dims.height,
        });
      }
      if (prevAlwaysOnTop !== currentConfig.alwaysOnTop) {
        globeWindow.setAlwaysOnTop(currentConfig.alwaysOnTop);
      }
    }

    broadcastConfig(currentConfig);
    updateTrayMenu();
    return currentConfig;
  });

  ipcMain.handle('globe:launch-tile', async (_e, tile) => {
    return launchTile(tile);
  });

  ipcMain.handle('globe:pick-file', async () => {
    const parent = studioWindow && !studioWindow.isDestroyed() ? studioWindow : undefined;
    const res = await dialog.showOpenDialog(parent as BrowserWindow, {
      title: 'Select Application, Shortcut, or File',
      properties: ['openFile'],
      filters:
        process.platform === 'win32'
          ? [
              { name: 'Applications & Shortcuts', extensions: ['exe', 'lnk', 'bat', 'cmd', 'ps1'] },
              { name: 'All Files', extensions: ['*'] },
            ]
          : process.platform === 'darwin'
            ? [
                { name: 'Applications', extensions: ['app'] },
                { name: 'All Files', extensions: ['*'] },
              ]
            : [{ name: 'All Files', extensions: ['*'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return extractFileInfo(res.filePaths[0]);
  });

  ipcMain.handle('globe:pick-folder', async () => {
    const parent = studioWindow && !studioWindow.isDestroyed() ? studioWindow : undefined;
    const res = await dialog.showOpenDialog(parent as BrowserWindow, {
      title: 'Select Folder',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return extractFileInfo(res.filePaths[0]);
  });

  ipcMain.handle('globe:pick-image', async () => {
    const parent = studioWindow && !studioWindow.isDestroyed() ? studioWindow : undefined;
    const res = await dialog.showOpenDialog(parent as BrowserWindow, {
      title: 'Select Custom Icon Image',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'svg', 'ico', 'webp'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const imgPath = res.filePaths[0];
    if (imgPath.toLowerCase().endsWith('.svg')) {
      const svgText = fs.readFileSync(imgPath, 'utf-8');
      return `data:image/svg+xml;base64,${Buffer.from(svgText, 'utf-8').toString('base64')}`;
    }
    const img = nativeImage.createFromPath(imgPath);
    if (!img.isEmpty()) {
      return img.resize({ width: 128, height: 128 }).toDataURL();
    }
    const raw = fs.readFileSync(imgPath);
    const ext = path.extname(imgPath).slice(1).toLowerCase() || 'png';
    return `data:image/${ext};base64,${raw.toString('base64')}`;
  });

  ipcMain.handle('globe:extract-file-info', async (_e, filePath: string) => {
    return extractFileInfo(filePath);
  });

  ipcMain.on('globe:set-ignore-mouse', (_e, ignore: boolean) => {
    if (!globeWindow || globeWindow.isDestroyed()) return;
    if (isSearchOpen) return;
    if (process.platform === 'win32' || process.platform === 'darwin') {
      globeWindow.setIgnoreMouseEvents(ignore, { forward: true });
    }
  });

  ipcMain.on('globe:search-closed', () => {
    isSearchOpen = false;
  });

  ipcMain.handle('globe:register-search-shortcut', (_e, accelerator: string) => {
    const prev = currentConfig.searchShortcut;
    const res = registerGlobalSearchShortcut(accelerator);
    if (!res.ok) {
      // Restore previous shortcut if the new one failed
      if (prev) registerGlobalSearchShortcut(prev);
      return { ok: false, error: res.error, config: currentConfig };
    }
    currentConfig = saveConfig({ ...currentConfig, searchShortcut: accelerator.trim() });
    broadcastConfig(currentConfig);
    return { ok: true, config: currentConfig };
  });

  ipcMain.on('globe:drag-start', () => {
    if (!globeWindow || globeWindow.isDestroyed()) return;
    if (dragInterval) clearInterval(dragInterval);
    dragStartCursor = screen.getCursorScreenPoint();
    dragStartBounds = globeWindow.getBounds();

    dragInterval = setInterval(() => {
      if (!globeWindow || globeWindow.isDestroyed() || !dragStartCursor || !dragStartBounds) return;
      const now = screen.getCursorScreenPoint();
      const dx = now.x - dragStartCursor.x;
      const dy = now.y - dragStartCursor.y;
      globeWindow.setBounds({
        x: Math.round(dragStartBounds.x + dx),
        y: Math.round(dragStartBounds.y + dy),
        width: dragStartBounds.width,
        height: dragStartBounds.height,
      });
    }, 8);
  });

  ipcMain.on('globe:drag-end', () => {
    if (dragInterval) {
      clearInterval(dragInterval);
      dragInterval = null;
    }
    dragStartCursor = null;
    dragStartBounds = null;
    if (globeWindow && !globeWindow.isDestroyed()) {
      const bounds = globeWindow.getBounds();
      currentConfig = saveConfig({
        ...currentConfig,
        windowPosition: { x: bounds.x, y: bounds.y },
      });
    }
  });

  ipcMain.handle('globe:reset-position', () => {
    if (!globeWindow || globeWindow.isDestroyed()) return;
    const { width, height } = getStageDimensions(currentConfig.globeSize);
    const wa = screen.getPrimaryDisplay().workArea;
    const x = Math.round(wa.x + wa.width - width - 48);
    const y = Math.round(wa.y + (wa.height - height) / 2);
    globeWindow.setBounds({ x, y, width, height });
    currentConfig = saveConfig({ ...currentConfig, windowPosition: { x, y } });
  });

  ipcMain.on('globe:open-context-menu', (_e, payload: ContextMenuPayload) => {
    if (!menuWindow || menuWindow.isDestroyed()) {
      createMenuWindow();
    }
    if (!menuWindow) return;

    const menuWidth = 278;
    const menuHeight = 504;
    const display = screen.getDisplayNearestPoint({
      x: Math.round(payload.screenX),
      y: Math.round(payload.screenY),
    });
    const wa = display.workArea;

    let x = Math.round(payload.screenX + 6);
    let y = Math.round(payload.screenY + 6);
    if (x + menuWidth > wa.x + wa.width) {
      x = Math.round(payload.screenX - menuWidth - 6);
    }
    if (y + menuHeight > wa.y + wa.height) {
      y = Math.round(wa.y + wa.height - menuHeight - 8);
    }
    x = Math.max(wa.x + 6, x);
    y = Math.max(wa.y + 6, y);

    menuWindow.setBounds({ x, y, width: menuWidth, height: menuHeight });
    menuWindow.webContents.send('menu:opened', {
      config: currentConfig,
      hoveredTileId: payload.hoveredTileId ?? null,
    });
    menuWindow.show();
    menuWindow.focus();
  });

  ipcMain.on('menu:close', () => {
    if (menuWindow && !menuWindow.isDestroyed() && menuWindow.isVisible()) {
      menuWindow.hide();
    }
  });

  ipcMain.on('studio:open', (_e, tileId: string | null = null) => {
    openStudioWindow(tileId);
  });

  ipcMain.on('studio:close', () => {
    if (studioWindow && !studioWindow.isDestroyed()) {
      studioWindow.close();
    }
  });

  ipcMain.on('studio:minimize', () => {
    if (studioWindow && !studioWindow.isDestroyed()) {
      studioWindow.minimize();
    }
  });

  ipcMain.handle('globe:toggle-autostart', (_e, enabled: boolean) => {
    const actual = setAutoStartEnabled(enabled);
    currentConfig = saveConfig({ ...currentConfig, autoStart: actual });
    broadcastConfig(currentConfig);
    updateTrayMenu();
    return currentConfig;
  });

  ipcMain.handle('globe:randomize-colors', () => {
    currentConfig = saveConfig({
      ...currentConfig,
      tiles: randomizeTilesFromReference(currentConfig.tiles, currentConfig.paletteStyle),
    });
    broadcastConfig(currentConfig);
    return currentConfig;
  });

  ipcMain.on('globe:trigger-slide-out', () => {
    showGlobeAndSlideOut();
  });

  ipcMain.on('globe:hide', () => {
    if (globeWindow && !globeWindow.isDestroyed()) {
      globeWindow.hide();
    }
  });

  ipcMain.on('globe:quit', () => {
    isQuitting = true;
    app.quit();
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showGlobeAndSlideOut();
  });

  app.whenReady().then(() => {
    currentConfig = loadConfig();
    // Sync initial login item setting status
    try {
      const osAuto = getAutoStartEnabled();
      if (osAuto !== currentConfig.autoStart && app.isPackaged) {
        currentConfig = saveConfig({ ...currentConfig, autoStart: osAuto });
      }
    } catch {
      // Ignore login item read issues in unpackaged environments
    }

    registerIpcHandlers();
    createGlobeWindow();
    createMenuWindow();
    createTray();
    registerGlobalSearchShortcut(currentConfig.searchShortcut || 'CommandOrControl+Shift+Space');

    app.on('activate', () => {
      showGlobeAndSlideOut();
    });
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
  });

  app.on('window-all-closed', () => {
    // Keep desktop launcher alive in system tray unless explicitly quit
    if (isQuitting) {
      app.quit();
    }
  });
}
