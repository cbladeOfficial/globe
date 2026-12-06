"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OFFLINE_STOCK_ICONS = void 0;
exports.buildStockSvg = buildStockSvg;
exports.searchOnlineStockIcons = searchOnlineStockIcons;
exports.fetchOnlineIconSvg = fetchOnlineIconSvg;
/**
 * Curated offline Lucide-style vector icon library (24x24, uniform 1.75 stroke).
 * Ensures instant icon selection even with zero internet connection.
 */
exports.OFFLINE_STOCK_ICONS = [
    {
        name: 'Terminal',
        label: 'Terminal',
        category: 'Dev',
        paths: '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
    },
    {
        name: 'Code2',
        label: 'Code',
        category: 'Dev',
        paths: '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
    },
    {
        name: 'GitBranch',
        label: 'Git',
        category: 'Dev',
        paths: '<line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
    },
    {
        name: 'Database',
        label: 'Database',
        category: 'Dev',
        paths: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',
    },
    {
        name: 'Cpu',
        label: 'System',
        category: 'System',
        paths: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
    },
    {
        name: 'FolderOpen',
        label: 'Files',
        category: 'System',
        paths: '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>',
    },
    {
        name: 'Compass',
        label: 'Browser',
        category: 'Web',
        paths: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    },
    {
        name: 'Globe',
        label: 'Web',
        category: 'Web',
        paths: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    },
    {
        name: 'FileText',
        label: 'Notes',
        category: 'Productivity',
        paths: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    },
    {
        name: 'Mail',
        label: 'Mail',
        category: 'Productivity',
        paths: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    },
    {
        name: 'Calendar',
        label: 'Calendar',
        category: 'Productivity',
        paths: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    },
    {
        name: 'Disc3',
        label: 'Audio',
        category: 'Media',
        paths: '<circle cx="12" cy="12" r="10"/><path d="M6 12c0-1.7.7-3.2 1.8-4.2"/><circle cx="12" cy="12" r="2"/><path d="M18 12c0 1.7-.7 3.2-1.8 4.2"/>',
    },
    {
        name: 'Headphones',
        label: 'Music',
        category: 'Media',
        paths: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    },
    {
        name: 'Film',
        label: 'Video',
        category: 'Media',
        paths: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
    },
    {
        name: 'Camera',
        label: 'Photo',
        category: 'Media',
        paths: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    },
    {
        name: 'Palette',
        label: 'Design',
        category: 'Creative',
        paths: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
    },
    {
        name: 'Sliders',
        label: 'Audio Mix',
        category: 'Creative',
        paths: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
    },
    {
        name: 'Layers',
        label: 'Layers',
        category: 'Creative',
        paths: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    },
    {
        name: 'Gamepad2',
        label: 'Games',
        category: 'Media',
        paths: '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>',
    },
    {
        name: 'Shield',
        label: 'Security',
        category: 'System',
        paths: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    },
    {
        name: 'Key',
        label: 'Vault',
        category: 'System',
        paths: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
    },
    {
        name: 'Search',
        label: 'Search',
        category: 'Web',
        paths: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    },
    {
        name: 'MessageSquare',
        label: 'Chat',
        category: 'Web',
        paths: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    },
    {
        name: 'Zap',
        label: 'Action',
        category: 'Dev',
        paths: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    },
    {
        name: 'Cloud',
        label: 'Cloud',
        category: 'Web',
        paths: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    },
    {
        name: 'Download',
        label: 'Downloads',
        category: 'System',
        paths: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    },
    {
        name: 'BookOpen',
        label: 'Docs',
        category: 'Productivity',
        paths: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    },
    {
        name: 'Settings',
        label: 'Settings',
        category: 'System',
        paths: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    },
];
function buildStockSvg(name, color) {
    if (!name)
        return null;
    const entry = exports.OFFLINE_STOCK_ICONS.find((i) => i.name.toLowerCase() === name.toLowerCase());
    if (!entry)
        return null;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${entry.paths}</svg>`;
}
/**
 * Queries Iconify's public stock icon API (includes Lucide, Simple Icons, Tabler, MDI, etc.)
 * and fetches crisp SVG markup for caching inside tile config.
 */
async function searchOnlineStockIcons(query) {
    const trimmed = query.trim();
    if (!trimmed)
        return [];
    const url = `https://api.iconify.design/search?query=${encodeURIComponent(trimmed)}&limit=24`;
    const res = await fetch(url);
    if (!res.ok)
        throw new Error(`Online icon search failed (${res.status})`);
    const data = (await res.json());
    const list = data.icons ?? [];
    return list.map((fullId) => {
        const [prefix, ...rest] = fullId.split(':');
        return {
            id: fullId,
            prefix: prefix || 'icon',
            name: rest.join(':') || fullId,
        };
    });
}
async function fetchOnlineIconSvg(iconId) {
    const [prefix, name] = iconId.split(':');
    if (!prefix || !name)
        throw new Error('Invalid icon identifier');
    const url = `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg`;
    const res = await fetch(url);
    if (!res.ok)
        throw new Error(`Failed to fetch SVG (${res.status})`);
    return res.text();
}
