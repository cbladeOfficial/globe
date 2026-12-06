import { app, shell } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { ExtractedFileInfo, LaunchResult, TileItem } from '../src/shared/types';

function splitArgs(raw?: string): string[] {
  if (!raw || !raw.trim()) return [];
  const matches = raw.match(/(?:[^\s"]+|"[^"]*")+/g) ?? [];
  return matches.map((part) => part.replace(/^"|"$/g, ''));
}

export async function launchTile(tile: TileItem): Promise<LaunchResult> {
  const target = tile.target.trim();
  if (!target) {
    return { ok: false, error: 'Empty target configured for this tile.' };
  }

  try {
    if (tile.kind === 'url') {
      const normalized = /^https?:\/\//i.test(target) ? target : `https://${target}`;
      await shell.openExternal(normalized);
      return { ok: true };
    }

    if (tile.kind === 'folder') {
      const errMsg = await shell.openPath(target);
      if (errMsg) return { ok: false, error: errMsg };
      return { ok: true };
    }

    if (tile.kind === 'app') {
      const args = splitArgs(tile.args);
      if (args.length === 0) {
        const errMsg = await shell.openPath(target);
        if (errMsg) return { ok: false, error: errMsg };
        return { ok: true };
      }

      if (process.platform === 'darwin' && target.endsWith('.app')) {
        const child = spawn('open', ['-a', target, '--args', ...args], {
          detached: true,
          stdio: 'ignore',
        });
        child.unref();
        return { ok: true };
      }

      const child = spawn(target, args, {
        detached: true,
        stdio: 'ignore',
        cwd: tile.workingDir || undefined,
      });
      child.unref();
      return { ok: true };
    }

    // Command execution
    const fullCommand = tile.args ? `${target} ${tile.args}` : target;
    const child = spawn(fullCommand, {
      shell: true,
      detached: true,
      stdio: 'ignore',
      cwd: tile.workingDir || undefined,
      windowsHide: false,
    });
    child.unref();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function extractFileInfo(filePath: string): Promise<ExtractedFileInfo> {
  let resolvedTarget = filePath;
  let resolvedLabel = path.basename(filePath, path.extname(filePath));
  let isDirectory = false;

  try {
    const stat = fs.statSync(filePath);
    isDirectory = stat.isDirectory();
  } catch {
    isDirectory = false;
  }

  if (process.platform === 'win32' && filePath.toLowerCase().endsWith('.lnk')) {
    try {
      const shortcut = shell.readShortcutLink(filePath);
      if (shortcut.target) {
        resolvedTarget = shortcut.target;
      }
    } catch {
      // Keep original .lnk path if reading shortcut fails
    }
  }

  let iconDataUrl: string | undefined;
  try {
    const img = await app.getFileIcon(resolvedTarget, { size: 'large' });
    if (!img.isEmpty()) {
      iconDataUrl = img.toDataURL();
    }
  } catch {
    iconDataUrl = undefined;
  }

  if (!iconDataUrl && resolvedTarget !== filePath) {
    try {
      const img = await app.getFileIcon(filePath, { size: 'large' });
      if (!img.isEmpty()) {
        iconDataUrl = img.toDataURL();
      }
    } catch {
      iconDataUrl = undefined;
    }
  }

  return {
    target: filePath,
    label: resolvedLabel || 'Shortcut',
    kind: isDirectory ? 'folder' : 'app',
    iconDataUrl,
  };
}
