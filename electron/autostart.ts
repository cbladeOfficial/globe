import { app } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const LINUX_DESKTOP_NAME = 'globe-launcher.desktop';

function getLinuxAutostartPath(): string {
  const configHome = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(configHome, 'autostart', LINUX_DESKTOP_NAME);
}

export function getAutoStartEnabled(): boolean {
  if (process.platform === 'linux') {
    return fs.existsSync(getLinuxAutostartPath());
  }
  const settings = app.getLoginItemSettings();
  return settings.openAtLogin;
}

export function setAutoStartEnabled(enabled: boolean): boolean {
  if (process.platform === 'linux') {
    const desktopPath = getLinuxAutostartPath();
    const dir = path.dirname(desktopPath);
    if (enabled) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const execPath = process.env.APPIMAGE || process.execPath;
      const content = [
        '[Desktop Entry]',
        'Type=Application',
        'Version=1.0',
        'Name=Globe Launcher',
        'Comment=3D Spherical Desktop Shortcut & Command Launcher',
        `Exec="${execPath}"`,
        'Terminal=false',
        'X-GNOME-Autostart-enabled=true',
        '',
      ].join('\n');
      fs.writeFileSync(desktopPath, content, 'utf-8');
    } else if (fs.existsSync(desktopPath)) {
      fs.unlinkSync(desktopPath);
    }
    return enabled;
  }

  app.setLoginItemSettings({
    openAtLogin: enabled,
    path: process.execPath,
  });
  return app.getLoginItemSettings().openAtLogin;
}
