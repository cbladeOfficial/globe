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
import { attachWindowToDesktop, detachWindowFromDesktop } from './desktopAttach';
import { extractFileInfo, launchTile } from './launcher';
import {
  checkForUpdatesNow,
  getOtaUpdateStatus,
  initAutoUpdater,
  quitAndInstallUpdate,
  setAutoUpdateEnabled,
} from './updater';
import { LIGHTING_PRESETS, randomizeTilesFromReference } from '../src/shared/palette';
import type {
  ContextMenuPayload,
  GlobeConfig,
  LightingPreset,
  OtaUpdateStatus,
} from '../src/shared/types';
import type { ShortcutRole } from './preload';

const isDev = !app.isPackaged;
const DEV_SERVER_URL = 'http://localhost:5173';

let globeWindow: BrowserWindow | null = null;
let menuWindow: BrowserWindow | null = null;
let studioWindow: BrowserWindow | null = null;
let helpWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let currentConfig: GlobeConfig;
let isQuitting = false;

let dragInterval: NodeJS.Timeout | null = null;
let dragStartCursor: { x: number; y: number } | null = null;
let dragStartBounds: Electron.Rectangle | null = null;
let isSearchOpen = false;
let lastMenuOpenAt = 0;
let menuBlurIgnoreUntil = 0;
let isRevealingMenu = false;
let pendingLayerDrop = false;
let menuRequestSeq = 0;
let pendingMenuReveal: {
  requestId: number;
  screenX: number;
  screenY: number;
  fallbackTimer?: NodeJS.Timeout;
} | null = null;
let pendingMenuPaint: {
  requestId: number;
  fallbackTimer?: NodeJS.Timeout;
} | null = null;
let launchSurfaceTimer: NodeJS.Timeout | null = null;

const registeredShortcuts: Record<ShortcutRole, string | null> = {
  search: null,
  resetRotation: null,
  help: null,
  exit: null,
};

function getStageDimensions(globeSize: number): { width: number; height: number } {
  return {
    width: Math.max(Math.round(globeSize * 1.48), 400),
    height: Math.max(Math.round(globeSize * 1.42), 320),
  };
}

function getAdaptiveDialogSize(
  preferredWidth: number,
  preferredHeight: number,
  minWidth: number,
  minHeight: number
): { width: number; height: number; minWidth: number; minHeight: number } {
  const cursor = screen.getCursorScreenPoint();
  const wa = screen.getDisplayNearestPoint(cursor).workArea;
  const maxW = Math.max(480, wa.width - 48);
  const maxH = Math.max(400, wa.height - 48);
  const effMinW = Math.min(minWidth, maxW);
  const effMinH = Math.min(minHeight, maxH);
  return {
    width: Math.max(effMinW, Math.min(preferredWidth, maxW)),
    height: Math.max(effMinH, Math.min(preferredHeight, maxH)),
    minWidth: effMinW,
    minHeight: effMinH,
  };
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
  const targets = [globeWindow, menuWindow, studioWindow, helpWindow];
  for (const win of targets) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('globe:config-updated', cfg);
    }
  }
}

function getCenteredWorkAreaPosition(width: number, height: number): { x: number; y: number } {
  const wa = screen.getPrimaryDisplay().workArea;
  return {
    x: Math.round(wa.x + (wa.width - width) / 2),
    y: Math.round(wa.y + (wa.height - height) / 2),
  };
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

function applyGlobeWindowLayer(floatAboveWindows: boolean): void {
  if (!globeWindow || globeWindow.isDestroyed()) return;
  if (floatAboveWindows) {
    detachWindowFromDesktop(globeWindow);
    globeWindow.setAlwaysOnTop(true);
    if (process.platform === 'darwin') {
      globeWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    }
  } else {
    globeWindow.setAlwaysOnTop(false);
    if (process.platform === 'darwin') {
      globeWindow.setVisibleOnAllWorkspaces(false);
    }
    attachWindowToDesktop(globeWindow);
  }
}

function surfaceGlobeTemporarily(durationMs = 2400): void {
  if (!globeWindow || globeWindow.isDestroyed()) return;
  if (launchSurfaceTimer) {
    clearTimeout(launchSurfaceTimer);
    launchSurfaceTimer = null;
  }
  if (globeWindow.isMinimized()) {
    globeWindow.restore();
  }
  detachWindowFromDesktop(globeWindow);
  globeWindow.setAlwaysOnTop(true);
  globeWindow.show();
  globeWindow.moveTop();
  if (!currentConfig.alwaysOnTop) {
    launchSurfaceTimer = setTimeout(() => {
      launchSurfaceTimer = null;
      if (!isSearchOpen) {
        if (menuWindow && !menuWindow.isDestroyed() && (menuWindow.isVisible() || isRevealingMenu)) {
          pendingLayerDrop = true;
        } else {
          applyGlobeWindowLayer(Boolean(currentConfig.alwaysOnTop));
        }
      }
    }, durationMs);
  }
}

/**
 * Prevents Windows from burying an already-visible Globe behind background apps
 * when Studio or Help closes and Windows shifts focus to another window.
 */
function attachAuxCloseGuard(auxWin: BrowserWindow): void {
  let holdingTop = false;
  auxWin.on('close', () => {
    if (isQuitting || !globeWindow || globeWindow.isDestroyed() || !globeWindow.isVisible()) return;
    if (currentConfig.alwaysOnTop || isSearchOpen) return;
    holdingTop = true;
    if (launchSurfaceTimer) {
      clearTimeout(launchSurfaceTimer);
      launchSurfaceTimer = null;
    }
    detachWindowFromDesktop(globeWindow);
    globeWindow.setAlwaysOnTop(true);
  });

  auxWin.on('closed', () => {
    if (!holdingTop || isQuitting || !globeWindow || globeWindow.isDestroyed()) return;
    holdingTop = false;
    launchSurfaceTimer = setTimeout(() => {
      launchSurfaceTimer = null;
      if (!currentConfig.alwaysOnTop && !isSearchOpen) {
        if (menuWindow && !menuWindow.isDestroyed() && (menuWindow.isVisible() || isRevealingMenu)) {
          pendingLayerDrop = true;
        } else {
          applyGlobeWindowLayer(false);
        }
      }
    }, 180);
  });
}

function triggerSearchOverlay(): void {
  if (!globeWindow || globeWindow.isDestroyed()) {
    createGlobeWindow();
  }
  if (!globeWindow) return;

  if (launchSurfaceTimer) {
    clearTimeout(launchSurfaceTimer);
    launchSurfaceTimer = null;
  }
  if (globeWindow.isMinimized()) {
    globeWindow.restore();
  }
  detachWindowFromDesktop(globeWindow);
  globeWindow.setAlwaysOnTop(true);
  if (!globeWindow.isVisible()) {
    globeWindow.show();
  }
  globeWindow.moveTop();
  isSearchOpen = true;
  if (process.platform === 'win32' || process.platform === 'darwin') {
    globeWindow.setIgnoreMouseEvents(false);
  }
  globeWindow.focus();
  globeWindow.webContents.send('globe:toggle-search');
}

function triggerResetRotation(): void {
  if (!globeWindow || globeWindow.isDestroyed()) return;
  surfaceGlobeTemporarily(1800);
  globeWindow.webContents.send('globe:reset-rotation');
}

function registerShortcutForRole(
  role: ShortcutRole,
  accelerator: string
): { ok: boolean; error?: string } {
  const trimmed = accelerator.trim();
  if (!trimmed) {
    return { ok: false, error: 'Shortcut cannot be empty.' };
  }

  const prev = registeredShortcuts[role];
  if (prev) {
    try {
      globalShortcut.unregister(prev);
    } catch {
      // Ignore unregister errors
    }
    registeredShortcuts[role] = null;
  }

  const action =
    role === 'search'
      ? triggerSearchOverlay
      : role === 'resetRotation'
        ? triggerResetRotation
        : role === 'help'
          ? openHelpWindow
          : () => {
              isQuitting = true;
              app.quit();
            };

  try {
    const ok = globalShortcut.register(trimmed, action);
    if (!ok) {
      return { ok: false, error: `Shortcut "${trimmed}" is unavailable or reserved by the OS.` };
    }
    registeredShortcuts[role] = trimmed;
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : `Invalid shortcut "${trimmed}"`,
    };
  }
}

function registerAllShortcuts(): void {
  registerShortcutForRole('search', currentConfig.searchShortcut || 'CommandOrControl+Shift+Space');
  registerShortcutForRole(
    'resetRotation',
    currentConfig.resetRotationShortcut || 'CommandOrControl+Shift+R'
  );
  registerShortcutForRole('help', currentConfig.helpShortcut || 'CommandOrControl+Shift+H');
  registerShortcutForRole('exit', currentConfig.exitShortcut || 'CommandOrControl+Shift+Q');
}

function createGlobeWindow(): void {
  const { width, height } = getStageDimensions(currentConfig.globeSize);
  const useCenter = currentConfig.launchAtCenterOnStart !== false || !currentConfig.windowPosition;
  const initialPos = useCenter
    ? getCenteredWorkAreaPosition(width, height)
    : clampPositionToWorkArea(
        currentConfig.windowPosition!.x,
        currentConfig.windowPosition!.y,
        width,
        height
      );

  globeWindow = new BrowserWindow({
    width,
    height,
    x: initialPos.x,
    y: initialPos.y,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: currentConfig.alwaysOnTop,
    backgroundColor: '#00000000',
    show: false,
    paintWhenInitiallyHidden: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.platform === 'darwin' && currentConfig.alwaysOnTop) {
    globeWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  loadPage(globeWindow, 'index.html');

  let revealed = false;
  const revealGlobeWindow = () => {
    if (revealed || !globeWindow || globeWindow.isDestroyed()) return;
    revealed = true;
    surfaceGlobeTemporarily(2400);
    if (process.platform === 'win32' || process.platform === 'darwin') {
      globeWindow.setIgnoreMouseEvents(true, { forward: true });
    }
    if (currentConfig.slideOutOnLaunch) {
      globeWindow.webContents.send('globe:replay-slide-out');
    }
    // Defer tray, shortcuts, and auxiliary context menu until after the globe is visible for fast boot
    setTimeout(() => {
      if (!tray) createTray();
      registerAllShortcuts();
      try {
        const osAuto = getAutoStartEnabled();
        if (osAuto !== currentConfig.autoStart && app.isPackaged) {
          currentConfig = saveConfig({ ...currentConfig, autoStart: osAuto });
        }
      } catch {
        // Ignore login item read issues in unpackaged environments
      }
    }, 60);
    setTimeout(() => {
      if (!menuWindow || menuWindow.isDestroyed()) {
        createMenuWindow();
      }
    }, 1000);
    setTimeout(() => {
      initAutoUpdater(currentConfig.autoUpdate !== false, (status: OtaUpdateStatus) => {
        if (studioWindow && !studioWindow.isDestroyed()) {
          studioWindow.webContents.send('globe:update-status', status);
        }
        updateTrayMenu();
      });
    }, 2500);
  };

  globeWindow.once('ready-to-show', revealGlobeWindow);
  globeWindow.webContents.once('dom-ready', revealGlobeWindow);
  setTimeout(revealGlobeWindow, 250);

  globeWindow.on('minimize', () => {
    if (!isQuitting && globeWindow && !globeWindow.isDestroyed()) {
      globeWindow.restore();
    }
  });

  globeWindow.on('closed', () => {
    if (launchSurfaceTimer) {
      clearTimeout(launchSurfaceTimer);
      launchSurfaceTimer = null;
    }
    globeWindow = null;
  });
}

function createMenuWindow(): void {
  if (menuWindow && !menuWindow.isDestroyed()) return;
  menuWindow = new BrowserWindow({
    width: 560,
    height: 640,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    paintWhenInitiallyHidden: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  menuWindow.setAlwaysOnTop(true, 'screen-saver', 1);
  loadPage(menuWindow, 'menu.html');

  menuWindow.on('blur', () => {
    if (isRevealingMenu || Date.now() < menuBlurIgnoreUntil) return;
    if (menuWindow && menuWindow.isVisible()) {
      menuWindow.setOpacity(0);
      menuWindow.hide();
    }
  });

  menuWindow.on('hide', () => {
    if (pendingMenuReveal?.fallbackTimer) {
      clearTimeout(pendingMenuReveal.fallbackTimer);
    }
    if (pendingMenuPaint?.fallbackTimer) {
      clearTimeout(pendingMenuPaint.fallbackTimer);
    }
    pendingMenuReveal = null;
    pendingMenuPaint = null;
    isRevealingMenu = false;
    if (pendingLayerDrop && !currentConfig.alwaysOnTop && !isSearchOpen) {
      pendingLayerDrop = false;
      applyGlobeWindowLayer(false);
    }
  });

  menuWindow.on('closed', () => {
    if (pendingMenuReveal?.fallbackTimer) {
      clearTimeout(pendingMenuReveal.fallbackTimer);
    }
    if (pendingMenuPaint?.fallbackTimer) {
      clearTimeout(pendingMenuPaint.fallbackTimer);
    }
    pendingMenuReveal = null;
    pendingMenuPaint = null;
    isRevealingMenu = false;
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
  const dims = getAdaptiveDialogSize(1040, 720, 780, 560);

  studioWindow = new BrowserWindow({
    width: dims.width,
    height: dims.height,
    minWidth: dims.minWidth,
    minHeight: dims.minHeight,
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

  attachAuxCloseGuard(studioWindow);

  studioWindow.on('closed', () => {
    studioWindow = null;
  });
}

function openHelpWindow(): void {
  if (helpWindow && !helpWindow.isDestroyed()) {
    if (helpWindow.isMinimized()) helpWindow.restore();
    helpWindow.show();
    helpWindow.focus();
    return;
  }

  const iconPath = getAppIconPath();
  const dims = getAdaptiveDialogSize(900, 660, 660, 480);

  helpWindow = new BrowserWindow({
    width: dims.width,
    height: dims.height,
    minWidth: dims.minWidth,
    minHeight: dims.minHeight,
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

  loadPage(helpWindow, 'help.html');

  helpWindow.once('ready-to-show', () => {
    if (!helpWindow) return;
    helpWindow.show();
  });

  attachAuxCloseGuard(helpWindow);

  helpWindow.on('closed', () => {
    helpWindow = null;
  });
}

function showGlobeAndSlideOut(): void {
  if (!globeWindow || globeWindow.isDestroyed()) {
    createGlobeWindow();
    return;
  }
  surfaceGlobeTemporarily(2400);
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
      label: 'Slide In Globe',
      click: () => showGlobeAndSlideOut(),
    },
    {
      label: 'Search Tiles & Commands...',
      click: () => triggerSearchOverlay(),
    },
    {
      label: 'Reset Rotation',
      click: () => triggerResetRotation(),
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
      label: 'Help & Shortcuts',
      click: () => openHelpWindow(),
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
      label: 'Float Above Windows',
      type: 'checkbox',
      checked: currentConfig.alwaysOnTop,
      click: (item) => {
        currentConfig = saveConfig({ ...currentConfig, alwaysOnTop: item.checked });
        if (launchSurfaceTimer) {
          clearTimeout(launchSurfaceTimer);
          launchSurfaceTimer = null;
        }
        applyGlobeWindowLayer(item.checked);
        broadcastConfig(currentConfig);
      },
    },
    {
      label: 'Automatic OTA Updates',
      type: 'checkbox',
      checked: currentConfig.autoUpdate !== false,
      click: (item) => {
        currentConfig = saveConfig({ ...currentConfig, autoUpdate: item.checked });
        setAutoUpdateEnabled(item.checked);
        broadcastConfig(currentConfig);
        updateTrayMenu();
      },
    },
    getOtaUpdateStatus().state === 'downloaded'
      ? {
          label: `Restart to Install Update (v${getOtaUpdateStatus().version})`,
          click: () => quitAndInstallUpdate(),
        }
      : {
          label: 'Check for Updates',
          click: () => {
            void checkForUpdatesNow();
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
    const prevAutoUpdate = currentConfig.autoUpdate;
    currentConfig = saveConfig(next);

    if (prevAutoUpdate !== currentConfig.autoUpdate) {
      setAutoUpdateEnabled(currentConfig.autoUpdate !== false);
    }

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
        if (launchSurfaceTimer) {
          clearTimeout(launchSurfaceTimer);
          launchSurfaceTimer = null;
        }
        applyGlobeWindowLayer(Boolean(currentConfig.alwaysOnTop));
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

  ipcMain.on('globe:open-search', () => {
    triggerSearchOverlay();
  });

  ipcMain.on('globe:search-closed', () => {
    isSearchOpen = false;
    if (!launchSurfaceTimer) {
      applyGlobeWindowLayer(Boolean(currentConfig.alwaysOnTop));
    }
  });

  ipcMain.on('globe:reset-rotation-req', () => {
    triggerResetRotation();
  });

  ipcMain.handle('globe:register-shortcut', (_e, role: ShortcutRole, accelerator: string) => {
    const fieldMap: Record<
      ShortcutRole,
      'searchShortcut' | 'resetRotationShortcut' | 'helpShortcut' | 'exitShortcut'
    > = {
      search: 'searchShortcut',
      resetRotation: 'resetRotationShortcut',
      help: 'helpShortcut',
      exit: 'exitShortcut',
    };
    const key = fieldMap[role];
    const prev = currentConfig[key];
    const res = registerShortcutForRole(role, accelerator);
    if (!res.ok) {
      if (prev) registerShortcutForRole(role, prev);
      return { ok: false, error: res.error, config: currentConfig };
    }
    currentConfig = saveConfig({ ...currentConfig, [key]: accelerator.trim() });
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
    const pos = getCenteredWorkAreaPosition(width, height);
    globeWindow.setBounds({ x: pos.x, y: pos.y, width, height });
    currentConfig = saveConfig({ ...currentConfig, windowPosition: pos });
  });

  const finishMenuReveal = (requestId: number) => {
    if (!pendingMenuPaint || pendingMenuPaint.requestId !== requestId) return;
    if (pendingMenuPaint.fallbackTimer) {
      clearTimeout(pendingMenuPaint.fallbackTimer);
    }
    pendingMenuPaint = null;
    isRevealingMenu = false;
    if (!menuWindow || menuWindow.isDestroyed()) return;

    lastMenuOpenAt = Date.now();
    menuBlurIgnoreUntil = Date.now() + 520;
    menuWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    menuWindow.setOpacity(1);
    menuWindow.moveTop();
    menuWindow.focus();
    setImmediate(() => {
      if (menuWindow && !menuWindow.isDestroyed() && menuWindow.isVisible()) {
        menuWindow.setAlwaysOnTop(true, 'screen-saver', 1);
        menuWindow.moveTop();
      }
    });
  };

  const revealMenuAtMeasuredBounds = (
    screenX: number,
    screenY: number,
    width: number,
    height: number,
    requestId: number
  ) => {
    if (!menuWindow || menuWindow.isDestroyed()) return;
    const display = screen.getDisplayNearestPoint({
      x: Math.round(screenX),
      y: Math.round(screenY),
    });
    const wa = display.workArea;
    const maxW = Math.max(320, wa.width - 16);
    const maxH = Math.max(320, wa.height - 16);
    const menuWidth = Math.max(Math.min(332, maxW), Math.min(maxW, Math.ceil(width) + 2));
    const menuHeight = Math.max(320, Math.min(maxH, Math.ceil(height) + 4));

    let x = Math.round(screenX + 6);
    let y = Math.round(screenY + 6);
    if (x + menuWidth > wa.x + wa.width) {
      x = Math.round(screenX - menuWidth - 6);
    }
    if (y + menuHeight > wa.y + wa.height) {
      y = Math.round(wa.y + wa.height - menuHeight - 8);
    }
    x = Math.max(wa.x + 6, x);
    y = Math.max(wa.y + 6, y);

    if (pendingMenuPaint?.fallbackTimer) {
      clearTimeout(pendingMenuPaint.fallbackTimer);
    }
    isRevealingMenu = true;
    menuBlurIgnoreUntil = Date.now() + 750;
    menuWindow.setOpacity(0);
    menuWindow.setBounds({ x, y, width: menuWidth, height: menuHeight });
    if (!menuWindow.isVisible()) {
      menuWindow.showInactive();
    }
    menuWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    menuWindow.moveTop();

    const fallbackTimer = setTimeout(() => {
      finishMenuReveal(requestId);
    }, 140);
    pendingMenuPaint = { requestId, fallbackTimer };
    menuWindow.webContents.send('menu:prepare-paint', requestId);
  };

  ipcMain.on('globe:open-context-menu', (_e, payload: ContextMenuPayload) => {
    if (isRevealingMenu || Date.now() - lastMenuOpenAt < 380) return;
    if (!menuWindow || menuWindow.isDestroyed()) {
      createMenuWindow();
    }
    if (!menuWindow) return;

    if (pendingMenuReveal?.fallbackTimer) {
      clearTimeout(pendingMenuReveal.fallbackTimer);
    }
    if (pendingMenuPaint?.fallbackTimer) {
      clearTimeout(pendingMenuPaint.fallbackTimer);
    }
    pendingMenuPaint = null;

    if (menuWindow.isVisible()) {
      menuWindow.setOpacity(0);
      menuWindow.hide();
    } else {
      menuWindow.setOpacity(0);
    }

    const display = screen.getDisplayNearestPoint({
      x: Math.round(payload.screenX),
      y: Math.round(payload.screenY),
    });
    const measureW = Math.min(560, Math.max(340, display.workArea.width - 16));
    const curBounds = menuWindow.getBounds();
    if (curBounds.width < measureW) {
      menuWindow.setBounds({
        x: curBounds.x,
        y: curBounds.y,
        width: measureW,
        height: curBounds.height,
      });
    }

    const requestId = ++menuRequestSeq;
    const fallbackTimer = setTimeout(() => {
      if (pendingMenuReveal && pendingMenuReveal.requestId === requestId && menuWindow && !menuWindow.isDestroyed()) {
        const b = menuWindow.getBounds();
        pendingMenuReveal = null;
        revealMenuAtMeasuredBounds(payload.screenX, payload.screenY, 380, b.height || 580, requestId);
      }
    }, 360);

    pendingMenuReveal = {
      requestId,
      screenX: payload.screenX,
      screenY: payload.screenY,
      fallbackTimer,
    };

    const dispatchOpen = () => {
      if (!menuWindow || menuWindow.isDestroyed()) return;
      menuWindow.webContents.send('menu:opened', {
        config: currentConfig,
        hoveredTileId: payload.hoveredTileId ?? null,
        requestId,
      });
    };

    if (menuWindow.webContents.isLoadingMainFrame()) {
      menuWindow.webContents.once('did-finish-load', dispatchOpen);
    } else {
      dispatchOpen();
    }
  });

  ipcMain.on('menu:ready', (_e, data: { requestId: number; width: number; height: number }) => {
    if (!pendingMenuReveal || pendingMenuReveal.requestId !== data.requestId) return;
    if (pendingMenuReveal.fallbackTimer) {
      clearTimeout(pendingMenuReveal.fallbackTimer);
    }
    const { screenX, screenY } = pendingMenuReveal;
    pendingMenuReveal = null;
    revealMenuAtMeasuredBounds(screenX, screenY, data.width, data.height, data.requestId);
  });

  ipcMain.on('menu:painted', (_e, requestId: number) => {
    finishMenuReveal(requestId);
  });

  ipcMain.on('menu:resize', (_e, height: number) => {
    if (!menuWindow || menuWindow.isDestroyed() || menuWindow.isVisible()) return;
    const bounds = menuWindow.getBounds();
    const clampedH = Math.max(320, Math.min(680, Math.ceil(height) + 4));
    if (Math.abs(bounds.height - clampedH) > 2) {
      menuWindow.setBounds({ x: bounds.x, y: bounds.y, width: bounds.width, height: clampedH });
    }
  });

  ipcMain.on('menu:close', () => {
    if (menuWindow && !menuWindow.isDestroyed() && menuWindow.isVisible()) {
      menuWindow.setOpacity(0);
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

  ipcMain.on('help:open', () => {
    openHelpWindow();
  });

  ipcMain.on('help:close', () => {
    if (helpWindow && !helpWindow.isDestroyed()) {
      helpWindow.close();
    }
  });

  ipcMain.on('help:minimize', () => {
    if (helpWindow && !helpWindow.isDestroyed()) {
      helpWindow.minimize();
    }
  });

  ipcMain.handle('globe:toggle-autostart', (_e, enabled: boolean) => {
    const actual = setAutoStartEnabled(enabled);
    currentConfig = saveConfig({ ...currentConfig, autoStart: actual });
    broadcastConfig(currentConfig);
    updateTrayMenu();
    return currentConfig;
  });

  ipcMain.handle('globe:toggle-autoupdate', (_e, enabled: boolean) => {
    currentConfig = saveConfig({ ...currentConfig, autoUpdate: enabled });
    setAutoUpdateEnabled(enabled);
    broadcastConfig(currentConfig);
    updateTrayMenu();
    return currentConfig;
  });

  ipcMain.handle('globe:export-config', async () => {
    const parent = studioWindow && !studioWindow.isDestroyed() ? studioWindow : undefined;
    const res = await dialog.showSaveDialog(parent as BrowserWindow, {
      title: 'Export Globe Configuration Backup',
      defaultPath: 'globe-backup.json',
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false };
    try {
      fs.writeFileSync(res.filePath, JSON.stringify(currentConfig, null, 2), 'utf-8');
      return { ok: true, path: res.filePath };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle('globe:import-config', async () => {
    const parent = studioWindow && !studioWindow.isDestroyed() ? studioWindow : undefined;
    const res = await dialog.showOpenDialog(parent as BrowserWindow, {
      title: 'Import Globe Configuration Backup',
      properties: ['openFile'],
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return { ok: false };
    try {
      const raw = fs.readFileSync(res.filePaths[0], 'utf-8');
      const parsed = JSON.parse(raw) as Partial<GlobeConfig>;
      if (!Array.isArray(parsed.tiles)) {
        return { ok: false, error: 'Invalid backup file: missing tiles array.' };
      }
      const next: GlobeConfig = {
        ...currentConfig,
        ...parsed,
        appearance: {
          ...currentConfig.appearance,
          ...(parsed.appearance ?? {}),
        },
        lighting: {
          ...currentConfig.lighting,
          ...(parsed.lighting ?? {}),
        },
        tiles: parsed.tiles,
      };
      currentConfig = saveConfig(next);
      broadcastConfig(currentConfig);
      updateTrayMenu();
      return { ok: true, config: currentConfig };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle('globe:get-update-status', () => getOtaUpdateStatus());

  ipcMain.handle('globe:check-updates', () => checkForUpdatesNow());

  ipcMain.on('globe:install-update', () => {
    quitAndInstallUpdate();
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
    registerIpcHandlers();
    createGlobeWindow();

    app.on('activate', () => {
      showGlobeAndSlideOut();
    });
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
  });

  app.on('window-all-closed', () => {
    if (isQuitting) {
      app.quit();
    }
  });
}
