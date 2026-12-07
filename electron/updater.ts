import { app } from 'electron';
import type { AppUpdater } from 'electron-updater';
import type { OtaUpdateStatus } from '../src/shared/types';

type StatusListener = (status: OtaUpdateStatus) => void;

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

let cachedUpdater: AppUpdater | null = null;
let listenersInitialized = false;

function getAutoUpdater(): AppUpdater {
  if (!cachedUpdater) {
    // Lazy-load electron-updater so startup does not parse updater dependencies
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedUpdater = (require('electron-updater') as { autoUpdater: AppUpdater }).autoUpdater;
  }
  return cachedUpdater;
}
let periodicTimer: NodeJS.Timeout | null = null;
let startupTimer: NodeJS.Timeout | null = null;
let onStatusChange: StatusListener | null = null;

let currentStatus: OtaUpdateStatus = {
  state: 'idle',
  currentVersion: app.getVersion(),
};

function emitStatus(patch: Partial<OtaUpdateStatus>): OtaUpdateStatus {
  currentStatus = {
    ...currentStatus,
    currentVersion: app.getVersion(),
    ...patch,
  };
  onStatusChange?.(currentStatus);
  return currentStatus;
}

function isUpdaterSupportedInRuntime(): { ok: boolean; reason?: string } {
  if (!app.isPackaged) {
    return { ok: false, reason: 'Automatic OTA updates run in packaged desktop builds.' };
  }
  if (process.platform === 'win32' && process.env.PORTABLE_EXECUTABLE_DIR) {
    return {
      ok: false,
      reason: 'Portable builds do not auto-replace; install via Setup for automatic OTA updates.',
    };
  }
  return { ok: true };
}

function ensureUpdaterListeners(): AppUpdater {
  const autoUpdater = getAutoUpdater();
  if (!listenersInitialized) {
    listenersInitialized = true;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('checking-for-update', () => {
      emitStatus({ state: 'checking', progress: undefined, message: 'Checking for updates...' });
    });

    autoUpdater.on('update-available', (info) => {
      emitStatus({
        state: 'available',
        version: info.version,
        progress: 0,
        message: `Update v${info.version} found. Downloading in background...`,
      });
    });

    autoUpdater.on('update-not-available', () => {
      emitStatus({
        state: 'not-available',
        progress: undefined,
        message: `Up to date (v${app.getVersion()}).`,
      });
    });

    autoUpdater.on('download-progress', (prog) => {
      emitStatus({
        state: 'downloading',
        progress: Math.round(prog.percent),
        message: `Downloading update... ${Math.round(prog.percent)}%`,
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      emitStatus({
        state: 'downloaded',
        version: info.version,
        progress: 100,
        message: `Update v${info.version} ready. Installs automatically on restart.`,
      });
    });

    autoUpdater.on('error', (err) => {
      emitStatus({
        state: 'error',
        progress: undefined,
        message: err ? err.message : 'Update check failed.',
      });
    });
  }
  return autoUpdater;
}

export function initAutoUpdater(enabled: boolean, listener: StatusListener): void {
  onStatusChange = listener;
  setAutoUpdateEnabled(enabled, true);
}

export function setAutoUpdateEnabled(enabled: boolean, isInitialBoot = false): void {
  if (startupTimer) {
    clearTimeout(startupTimer);
    startupTimer = null;
  }
  if (periodicTimer) {
    clearInterval(periodicTimer);
    periodicTimer = null;
  }

  if (!enabled) {
    emitStatus({
      state: 'disabled',
      progress: undefined,
      message: 'Automatic updates are turned off.',
    });
    return;
  }

  emitStatus({
    state: 'idle',
    progress: undefined,
    message: 'Automatic OTA updates enabled.',
  });

  const support = isUpdaterSupportedInRuntime();
  if (!support.ok) {
    return;
  }

  // Defer initial check so startup latency stays zero
  const initialDelay = isInitialBoot ? 6000 : 1200;
  startupTimer = setTimeout(() => {
    void checkForUpdatesNow();
  }, initialDelay);

  periodicTimer = setInterval(() => {
    void checkForUpdatesNow();
  }, SIX_HOURS_MS);
}

export async function checkForUpdatesNow(): Promise<OtaUpdateStatus> {
  const support = isUpdaterSupportedInRuntime();
  if (!support.ok) {
    return emitStatus({
      state: 'idle',
      message: support.reason,
    });
  }

  try {
    emitStatus({ state: 'checking', progress: undefined, message: 'Checking for updates...' });
    const autoUpdater = ensureUpdaterListeners();
    await autoUpdater.checkForUpdates();
    return currentStatus;
  } catch (err) {
    return emitStatus({
      state: 'error',
      message: err instanceof Error ? err.message : 'Unable to reach update server.',
    });
  }
}

export function quitAndInstallUpdate(): void {
  ensureUpdaterListeners().quitAndInstall(false, true);
}

export function getOtaUpdateStatus(): OtaUpdateStatus {
  return currentStatus;
}
