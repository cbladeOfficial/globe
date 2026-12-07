const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const OUT_DIR = path.resolve(process.cwd(), 'docs', 'screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

const DEFAULT_CONFIG = {
  configVersion: 2,
  tiles: [
    { id: 't1', label: 'Terminal', kind: 'command', target: 'cmd.exe', iconMode: 'stock', stockIconName: 'Terminal', color: '#D45B2C' },
    { id: 't2', label: 'Files', kind: 'command', target: 'explorer.exe', iconMode: 'stock', stockIconName: 'FolderOpen', color: '#D4882A' },
    { id: 't3', label: 'Browser', kind: 'url', target: 'https://duckduckgo.com', iconMode: 'stock', stockIconName: 'Compass', color: '#D6B227' },
    { id: 't4', label: 'Code', kind: 'command', target: 'code', iconMode: 'text', textGlyph: 'A', color: '#27A9D6' },
    { id: 't5', label: 'Notes', kind: 'url', target: 'https://obsidian.md', iconMode: 'stock', stockIconName: 'FileText', color: '#23AE68' },
    { id: 't6', label: 'Audio', kind: 'url', target: 'https://music.youtube.com', iconMode: 'stock', stockIconName: 'Disc3', color: '#7EC965' },
    { id: 't7', label: 'GitHub', kind: 'url', target: 'https://github.com', iconMode: 'stock', stockIconName: 'GitBranch', color: '#8A58D6' },
    { id: 't8', label: 'System', kind: 'command', target: 'taskmgr', iconMode: 'stock', stockIconName: 'Cpu', color: '#BA52D6' },
    { id: 't9', label: 'Search', kind: 'url', target: 'https://www.wikipedia.org', iconMode: 'text', textGlyph: 'W', color: '#DF56CC' },
  ],
  layoutMode: 'auto',
  paletteStyle: 'reference-vibrant',
  globeSize: 320,
  alwaysOnTop: false,
  launchAtCenterOnStart: true,
  lockPosition: false,
  launchOnDoubleClick: false,
  scrollToSpin: true,
  autoStart: false,
  autoUpdate: true,
  slideOutOnLaunch: false,
  slideDurationMs: 460,
  appearance: {
    emptyTileColor: '#161920',
    emptyTileTexture: 'matte',
    emptyTileFinish: 'satin',
    coreColor: '#0C0E13',
    tileGap: 0.09,
  },
  lighting: {
    preset: 'studio-top-side',
    azimuth: -42,
    elevation: 54,
    intensity: 1.75,
    ambientIntensity: 0.34,
    rimIntensity: 1.15,
    lightColor: '#FFF7EC',
    rimColor: '#9ED8FF',
  },
  idleSpinSpeed: 0,
  idleSpinDirection: 1,
  idleSpinPitch: 0,
  showTileLabelsOnHover: true,
  searchShortcut: 'CommandOrControl+Shift+Space',
  resetRotationShortcut: 'CommandOrControl+Shift+R',
  helpShortcut: 'CommandOrControl+Shift+H',
  exitShortcut: 'CommandOrControl+Shift+Q',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  ipcMain.handle('globe:get-config', () => DEFAULT_CONFIG);
  ipcMain.handle('globe:save-config', (_e, cfg) => cfg);
  ipcMain.handle('globe:get-update-status', () => ({ state: 'idle', currentVersion: '1.0.0' }));
  ipcMain.on('globe:set-ignore-mouse', () => {});
  ipcMain.on('menu:resize', () => {});

  const preloadPath = path.resolve(process.cwd(), 'dist-electron', 'electron', 'preload.js');

  // 1. Capture Globe hero over clean dark desktop background
  const globeWin = new BrowserWindow({
    width: 520,
    height: 460,
    show: true,
    frame: false,
    backgroundColor: '#0A0C10',
    webPreferences: { preload: preloadPath, contextIsolation: true, nodeIntegration: false },
  });
  await globeWin.loadFile(path.resolve(process.cwd(), 'dist', 'index.html'));
  await globeWin.webContents.executeJavaScript(`
    document.documentElement.style.background = 'radial-gradient(circle at 50% 48%, #141821 0%, #090B0F 72%)';
    document.body.style.background = 'transparent';
  `);
  await sleep(900);
  const heroImg = await globeWin.webContents.capturePage();
  fs.writeFileSync(path.join(OUT_DIR, 'globe-hero.png'), heroImg.toPNG());

  // 2. Capture Globe with centered macOS search bar open
  globeWin.webContents.send('globe:toggle-search');
  await sleep(300);
  await globeWin.webContents.executeJavaScript(`
    const inp = document.querySelector('.macos-search-input');
    if (inp) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, 'te');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }
  `);
  await sleep(350);
  const searchImg = await globeWin.webContents.capturePage();
  fs.writeFileSync(path.join(OUT_DIR, 'globe-search.png'), searchImg.toPNG());
  globeWin.close();

  // 3. Capture macOS-style frosted context menu
  const menuWin = new BrowserWindow({
    width: 440,
    height: 640,
    show: true,
    frame: false,
    backgroundColor: '#0D1016',
    webPreferences: { preload: preloadPath, contextIsolation: true, nodeIntegration: false },
  });
  await menuWin.loadFile(path.resolve(process.cwd(), 'dist', 'menu.html'));
  await menuWin.webContents.executeJavaScript(`
    document.body.style.padding = '18px';
    document.body.style.background = 'radial-gradient(circle at 30% 20%, #1B2130 0%, #0A0C10 80%)';
  `);
  await sleep(450);
  const menuImg = await menuWin.webContents.capturePage();
  fs.writeFileSync(path.join(OUT_DIR, 'context-menu.png'), menuImg.toPNG());
  menuWin.close();

  // 4. Capture Globe Studio (Tiles + Lighting)
  const studioWin = new BrowserWindow({
    width: 960,
    height: 690,
    show: true,
    frame: false,
    backgroundColor: '#0C0D10',
    webPreferences: { preload: preloadPath, contextIsolation: true, nodeIntegration: false },
  });
  await studioWin.loadFile(path.resolve(process.cwd(), 'dist', 'studio.html'));
  await sleep(600);
  const studioTilesImg = await studioWin.webContents.capturePage();
  fs.writeFileSync(path.join(OUT_DIR, 'studio-tiles.png'), studioTilesImg.toPNG());

  await studioWin.webContents.executeJavaScript(`
    const btns = Array.from(document.querySelectorAll('.studio-tab-btn'));
    const lightBtn = btns.find(b => b.textContent.includes('Lighting'));
    if (lightBtn) lightBtn.click();
  `);
  await sleep(300);
  const studioLightImg = await studioWin.webContents.capturePage();
  fs.writeFileSync(path.join(OUT_DIR, 'studio-lighting.png'), studioLightImg.toPNG());
  studioWin.close();

  // 5. Capture Local Help page
  const helpWin = new BrowserWindow({
    width: 840,
    height: 630,
    show: true,
    frame: false,
    backgroundColor: '#0C0D10',
    webPreferences: { preload: preloadPath, contextIsolation: true, nodeIntegration: false },
  });
  await helpWin.loadFile(path.resolve(process.cwd(), 'dist', 'help.html'));
  await sleep(500);
  const helpImg = await helpWin.webContents.capturePage();
  fs.writeFileSync(path.join(OUT_DIR, 'help-docs.png'), helpImg.toPNG());
  helpWin.close();

  console.log('Captured screenshots to docs/screenshots/');
  app.quit();
});
