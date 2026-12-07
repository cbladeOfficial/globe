import type { BrowserWindow } from 'electron';

interface Win32Api {
  GetShellWindow: () => number | bigint;
  FindWindowW: (cls: string | null, title: string | null) => number | bigint;
  FindWindowExW: (
    parent: number | bigint,
    childAfter: number | bigint,
    cls: string | null,
    title: string | null
  ) => number | bigint;
  SetWindowLongPtrW: (hwnd: number | bigint, index: number, newLong: number | bigint) => number | bigint;
  SetWindowPos: (
    hwnd: number | bigint,
    insertAfter: number | bigint,
    x: number,
    y: number,
    cx: number,
    cy: number,
    flags: number
  ) => boolean;
}

const GWLP_HWNDPARENT = -8;
const SWP_NOSIZE = 0x0001;
const SWP_NOMOVE = 0x0002;
const SWP_NOZORDER = 0x0004;
const SWP_NOACTIVATE = 0x0010;
const SWP_FRAMECHANGED = 0x0020;

let cachedWin32: Win32Api | null | undefined;
const attachedWindows = new WeakSet<BrowserWindow>();

function getWin32(): Win32Api | null {
  if (process.platform !== 'win32') return null;
  if (cachedWin32 !== undefined) return cachedWin32;

  try {
    // Load lazily on Windows so macOS/Linux builds remain unaffected
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    const is64Bit = process.arch === 'x64' || process.arch === 'arm64';
    const setLongName = is64Bit ? 'SetWindowLongPtrW' : 'SetWindowLongW';

    cachedWin32 = {
      GetShellWindow: user32.func('intptr __stdcall GetShellWindow()'),
      FindWindowW: user32.func('intptr __stdcall FindWindowW(const char16_t *cls, const char16_t *title)'),
      FindWindowExW: user32.func(
        'intptr __stdcall FindWindowExW(intptr parent, intptr childAfter, const char16_t *cls, const char16_t *title)'
      ),
      SetWindowLongPtrW: user32.func(
        `intptr __stdcall ${setLongName}(intptr hWnd, int nIndex, intptr dwNewLong)`
      ),
      SetWindowPos: user32.func(
        'bool __stdcall SetWindowPos(intptr hWnd, intptr hWndInsertAfter, int X, int Y, int cx, int cy, uint32 uFlags)'
      ),
    };
  } catch {
    cachedWin32 = null;
  }
  return cachedWin32;
}

function readWindowHandle(win: BrowserWindow): bigint | null {
  if (win.isDestroyed()) return null;
  try {
    const buf = win.getNativeWindowHandle();
    if (!buf || buf.length === 0) return null;
    return buf.length >= 8 ? buf.readBigInt64LE(0) : BigInt(buf.readInt32LE(0));
  } catch {
    return null;
  }
}

/**
 * Resolves the active Windows Desktop host window (Progman or WorkerW hosting SHELLDLL_DefView)
 * so owned widgets stay visible above the wallpaper and survive Win+D / Show Desktop.
 */
function findDesktopHostHwnd(api: Win32Api): bigint {
  const progman = BigInt(api.FindWindowW('Progman', null) || 0);
  if (progman !== 0n) {
    const defView = BigInt(api.FindWindowExW(progman, 0, 'SHELLDLL_DefView', null) || 0);
    if (defView !== 0n) return progman;
  }

  let worker = BigInt(api.FindWindowExW(0, 0, 'WorkerW', null) || 0);
  while (worker !== 0n) {
    const defView = BigInt(api.FindWindowExW(worker, 0, 'SHELLDLL_DefView', null) || 0);
    if (defView !== 0n) return worker;
    worker = BigInt(api.FindWindowExW(0, worker, 'WorkerW', null) || 0);
  }

  const shell = BigInt(api.GetShellWindow() || 0);
  return shell !== 0n ? shell : progman;
}

export function attachWindowToDesktop(win: BrowserWindow): boolean {
  const api = getWin32();
  if (!api) return false;
  const hwnd = readWindowHandle(win);
  if (!hwnd) return false;

  try {
    const host = findDesktopHostHwnd(api);
    if (host === 0n) return false;
    api.SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, host);
    api.SetWindowPos(
      hwnd,
      0,
      0,
      0,
      0,
      0,
      SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED
    );
    attachedWindows.add(win);
    return true;
  } catch {
    return false;
  }
}

export function detachWindowFromDesktop(win: BrowserWindow): void {
  if (!attachedWindows.has(win)) return;
  const api = getWin32();
  if (!api) return;
  const hwnd = readWindowHandle(win);
  if (!hwnd) return;

  try {
    api.SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, 0);
    api.SetWindowPos(
      hwnd,
      0,
      0,
      0,
      0,
      0,
      SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED
    );
    attachedWindows.delete(win);
  } catch {
    // Ignore cleanup errors on shutdown
  }
}
