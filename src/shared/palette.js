"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LIGHTING_PRESETS = exports.DARK_NEUTRAL_SWATCHES = exports.REFERENCE_TILE_SWATCHES = void 0;
exports.pickRandomReferenceColor = pickRandomReferenceColor;
exports.randomizeTilesFromReference = randomizeTilesFromReference;
exports.getContrastTextColor = getContrastTextColor;
exports.createDefaultTiles = createDefaultTiles;
exports.createDefaultConfig = createDefaultConfig;
/**
 * Exact 9 chromatic tile swatches sampled from the user's reference grid,
 * paired with deep dark-palette satin equivalents so dark mode remains cohesive.
 */
exports.REFERENCE_TILE_SWATCHES = [
    { name: 'Terracotta', vibrant: '#D45B2C', satin: '#6E321B' },
    { name: 'Ochre Amber', vibrant: '#D4882A', satin: '#6E4919' },
    { name: 'Mustard Gold', vibrant: '#D6B227', satin: '#6E5B17' },
    { name: 'Cerulean', vibrant: '#27A9D6', satin: '#18566D' },
    { name: 'Emerald', vibrant: '#23AE68', satin: '#155A37' },
    { name: 'Sage Lime', vibrant: '#7EC965', satin: '#426835' },
    { name: 'Indigo Violet', vibrant: '#8A58D6', satin: '#472E6E' },
    { name: 'Orchid Purple', vibrant: '#BA52D6', satin: '#5F2B6E' },
    { name: 'Magenta Rose', vibrant: '#DF56CC', satin: '#712C68' },
];
exports.DARK_NEUTRAL_SWATCHES = [
    { name: 'Obsidian', hex: '#181A20' },
    { name: 'Graphite', hex: '#222630' },
    { name: 'Slate', hex: '#2B303C' },
    { name: 'Basalt Bronze', hex: '#2B241E' },
    { name: 'Deep Pine', hex: '#1B2A24' },
];
exports.LIGHTING_PRESETS = {
    'studio-top-side': {
        azimuth: -42,
        elevation: 54,
        intensity: 1.75,
        ambientIntensity: 0.34,
        rimIntensity: 1.15,
        lightColor: '#FFF7EC',
        rimColor: '#9ED8FF',
    },
    'top-zenith': {
        azimuth: 0,
        elevation: 86,
        intensity: 2.0,
        ambientIntensity: 0.24,
        rimIntensity: 0.55,
        lightColor: '#FFFFFF',
        rimColor: '#D4A56A',
    },
    'left-rim': {
        azimuth: -88,
        elevation: 12,
        intensity: 1.9,
        ambientIntensity: 0.22,
        rimIntensity: 1.35,
        lightColor: '#FFE8C8',
        rimColor: '#67C8F0',
    },
    'right-rim': {
        azimuth: 88,
        elevation: 12,
        intensity: 1.9,
        ambientIntensity: 0.22,
        rimIntensity: 1.35,
        lightColor: '#D4EEFF',
        rimColor: '#E59B56',
    },
    'dual-sides': {
        azimuth: -86,
        elevation: 6,
        intensity: 1.5,
        ambientIntensity: 0.18,
        rimIntensity: 1.85,
        lightColor: '#F6B46C',
        rimColor: '#5BC2E7',
    },
};
function pickRandomReferenceColor(style, index) {
    const pool = exports.REFERENCE_TILE_SWATCHES;
    const chosen = typeof index === 'number'
        ? pool[((index % pool.length) + pool.length) % pool.length]
        : pool[Math.floor(Math.random() * pool.length)];
    return style === 'dark-satin' ? chosen.satin : chosen.vibrant;
}
function randomizeTilesFromReference(tiles, style) {
    // Shuffle swatches so adjacent tiles vary cleanly while keeping every hue from the reference
    const shuffled = [...exports.REFERENCE_TILE_SWATCHES].sort(() => Math.random() - 0.5);
    return tiles.map((tile, idx) => {
        const swatch = shuffled[idx % shuffled.length];
        return {
            ...tile,
            color: style === 'dark-satin' ? swatch.satin : swatch.vibrant,
        };
    });
}
function getContrastTextColor(hex) {
    const clean = hex.replace('#', '');
    if (clean.length !== 6)
        return '#F4F4F6';
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    // Relative luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.62 ? '#111318' : '#F6F7F9';
}
function createDefaultTiles() {
    const isWin = typeof process !== 'undefined' && process.platform === 'win32';
    const isMac = typeof process !== 'undefined' && process.platform === 'darwin';
    const terminalTarget = isWin ? 'cmd.exe' : isMac ? 'open -a Terminal' : 'x-terminal-emulator';
    const filesTarget = isWin ? 'explorer.exe' : isMac ? 'open ~' : 'xdg-open ~';
    return [
        {
            id: 'tile-1',
            label: 'Terminal',
            kind: 'command',
            target: terminalTarget,
            iconMode: 'stock',
            stockIconName: 'Terminal',
            color: exports.REFERENCE_TILE_SWATCHES[0].vibrant,
        },
        {
            id: 'tile-2',
            label: 'Files',
            kind: 'command',
            target: filesTarget,
            iconMode: 'stock',
            stockIconName: 'FolderOpen',
            color: exports.REFERENCE_TILE_SWATCHES[1].vibrant,
        },
        {
            id: 'tile-3',
            label: 'Browser',
            kind: 'url',
            target: 'https://duckduckgo.com',
            iconMode: 'stock',
            stockIconName: 'Compass',
            color: exports.REFERENCE_TILE_SWATCHES[2].vibrant,
        },
        {
            id: 'tile-4',
            label: 'Code',
            kind: 'command',
            target: 'code',
            iconMode: 'text',
            textGlyph: 'A',
            color: exports.REFERENCE_TILE_SWATCHES[3].vibrant,
        },
        {
            id: 'tile-5',
            label: 'Notes',
            kind: 'url',
            target: 'https://obsidian.md',
            iconMode: 'stock',
            stockIconName: 'FileText',
            color: exports.REFERENCE_TILE_SWATCHES[4].vibrant,
        },
        {
            id: 'tile-6',
            label: 'Audio',
            kind: 'url',
            target: 'https://music.youtube.com',
            iconMode: 'stock',
            stockIconName: 'Disc3',
            color: exports.REFERENCE_TILE_SWATCHES[5].vibrant,
        },
        {
            id: 'tile-7',
            label: 'GitHub',
            kind: 'url',
            target: 'https://github.com',
            iconMode: 'stock',
            stockIconName: 'GitBranch',
            color: exports.REFERENCE_TILE_SWATCHES[6].vibrant,
        },
        {
            id: 'tile-8',
            label: 'System',
            kind: 'command',
            target: isWin ? 'taskmgr' : isMac ? 'open -a "Activity Monitor"' : 'htop',
            iconMode: 'stock',
            stockIconName: 'Cpu',
            color: exports.REFERENCE_TILE_SWATCHES[7].vibrant,
        },
        {
            id: 'tile-9',
            label: 'Search',
            kind: 'url',
            target: 'https://www.wikipedia.org',
            iconMode: 'text',
            textGlyph: 'W',
            color: exports.REFERENCE_TILE_SWATCHES[8].vibrant,
        },
    ];
}
function createDefaultConfig() {
    return {
        tiles: createDefaultTiles(),
        layoutMode: 'auto',
        paletteStyle: 'reference-vibrant',
        globeSize: 272,
        alwaysOnTop: true,
        autoStart: false,
        slideOutOnLaunch: true,
        lighting: {
            preset: 'studio-top-side',
            ...exports.LIGHTING_PRESETS['studio-top-side'],
        },
        idleSpinSpeed: 0.08,
        showTileLabelsOnHover: true,
    };
}
