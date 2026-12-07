import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { GlobeConfig } from '../src/shared/types';
import { createDefaultConfig } from '../src/shared/palette';

const CONFIG_FILENAME = 'globe-config.json';
const LEGACY_DEFAULT_TILE_IDS = new Set([
  'tile-1',
  'tile-2',
  'tile-3',
  'tile-4',
  'tile-5',
  'tile-6',
  'tile-7',
  'tile-8',
  'tile-9',
]);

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
      appearance: {
        ...defaults.appearance,
        ...(parsed.appearance ?? {}),
      },
      lighting: {
        ...defaults.lighting,
        ...(parsed.lighting ?? {}),
      },
      tiles: Array.isArray(parsed.tiles) ? parsed.tiles : defaults.tiles,
    };

    // Migrate pre-v3 configs: remove shipped default shortcuts and pause idle spin by default
    if (!parsed.configVersion || parsed.configVersion < 3) {
      merged.configVersion = 3;
      merged.alwaysOnTop = false;
      merged.launchAtCenterOnStart = true;
      merged.idleSpinSpeed = 0;
      merged.autoUpdate = parsed.autoUpdate ?? true;
      merged.tiles = merged.tiles.filter((t) => !LEGACY_DEFAULT_TILE_IDS.has(t.id));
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
  fs.writeFileSync(tmpPath, JSON.stringify({ ...config, configVersion: 3 }, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
  return { ...config, configVersion: 3 };
}
