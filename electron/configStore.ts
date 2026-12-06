import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { GlobeConfig } from '../src/shared/types';
import { createDefaultConfig } from '../src/shared/palette';

const CONFIG_FILENAME = 'globe-config.json';

function getConfigPath(): string {
  return path.join(app.getPath('userData'), CONFIG_FILENAME);
}

export function loadConfig(): GlobeConfig {
  const filePath = getConfigPath();
  const defaults = createDefaultConfig();
  try {
    if (!fs.existsSync(filePath)) {
      saveConfig(defaults);
      return defaults;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<GlobeConfig>;
    const merged: GlobeConfig = {
      ...defaults,
      ...parsed,
      lighting: {
        ...defaults.lighting,
        ...(parsed.lighting ?? {}),
      },
      tiles: Array.isArray(parsed.tiles) ? parsed.tiles : defaults.tiles,
    };

    // Migrate v1 configs to v2 defaults (desktop-only behind windows, center launch)
    if (!parsed.configVersion || parsed.configVersion < 2) {
      merged.configVersion = 2;
      merged.alwaysOnTop = false;
      merged.launchAtCenterOnStart = true;
      saveConfig(merged);
    }

    return merged;
  } catch {
    return defaults;
  }
}

export function saveConfig(config: GlobeConfig): GlobeConfig {
  const filePath = getConfigPath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify({ ...config, configVersion: 2 }, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
  return { ...config, configVersion: 2 };
}
