<div align="center">

# Globe

**A 3D spherical desktop shortcut and command launcher for Windows, macOS, and Linux.**

Map applications, shortcuts, folders, URLs, and shell commands onto a rotatable 3D sphere with real-time directional lighting, square and brick tile geometry, a centered macOS-style search overlay, and a frosted dark-glass context menu.

[Documentation](docs/DOCUMENTATION.md) | [Releases](https://github.com/BladeWorks-Organization/globe/releases) | [Build from Source](#building-setup-executables)

<br />

<img src="docs/screenshots/globe-hero.png" alt="Globe 3D desktop launcher sphere" width="440" />

</div>

---

## Overview

Globe lives on your desktop behind open application windows (or optionally pinned above windows). On launch, it slides and scales in from the center of your primary display, exposing a 3D obsidian sphere tiled with curved 1:1 square patches.

- **Desktop-Only Presence**: Launches centered on screen and stays behind active windows by default, keeping your workspace unobstructed.
- **360-Degree Spin and Vertical-Axis Rotate**: Left-click and drag to spin freely in any direction; hold `Alt + Right Click + Drag` to spin horizontally around the vertical axis. Adjust speed, tilt, and spin direction (left, right, pause, reverse) in Settings.
- **Square Grid, Brick Layout, and Search Overflow**: Perfect-square tile counts (`4`, `9`, `16`, `25`) arrange into aligned square grids; non-square counts stagger into a brick pattern. Up to `60` pinned tiles (`5 rings x 12 columns`) sit on the sphere, while any unpinned or overflow shortcuts remain indexed for instant launch via the centered search bar.
- **Directional Lighting**: Light the top, left side, right side, or both sides, or adjust angle, brightness, and tint without any outer shadow halo.
- **Centered Search Overlay**: Summon a frosted search box and close button directly across the sphere center via keyboard shortcut or the right-click menu.
- **Flexible Icon Sources and Colors**: Extract native `.exe`, `.lnk`, or `.app` icons, upload custom images, use bold text monograms, pick from built-in vector icons, or search online via Iconify. Randomize tile colors in Vibrant or Dark shades.
- **Customizable Empty Tile Surface**: Style the empty dark sphere tiles with any color, 6 procedural textures (`Smooth Dot`, `Grid`, `Brushed Metal`, `Carbon Weave`, `Perforated Dots`, `Circuit`), 4 finishes (`Matte`, `Satin`, `Gloss`, `Metallic`), inner core color, seam gap, and 1-click presets in **Globe Studio > Surface**.
- **Quality-of-Life Controls**: Duplicate tiles in 1 click, filter large shortcut lists, lock desktop position against accidental drags, require double-click to launch tiles, spin with the mouse wheel (`Shift + Wheel` to tilt), and export/import full JSON configuration backups.
- **Automatic OTA Updates**: Installed desktop builds check GitHub Releases in the background, download updates automatically, and install on restart. You can enable or disable Automatic OTA Updates or check manually from **Globe Studio > Desktop** or the system tray.
- **Local Offline Help Page**: Press `Ctrl+Shift+H` (`Cmd+Shift+H` on macOS), `F1`, or choose **Help & Shortcuts** from the right-click menu.

---

## Screenshots

| 3D Launcher & Search Overlay | macOS-Style Context Menu |
| :---: | :---: |
| <img src="docs/screenshots/globe-search.png" alt="Globe centered macOS search overlay" width="420" /> | <img src="docs/screenshots/context-menu.png" alt="Globe frosted dark-glass right-click context menu" width="240" /> |

| Globe Studio - Tile Inspector | Globe Studio - Lighting Rig |
| :---: | :---: |
| <img src="docs/screenshots/studio-tiles.png" alt="Globe Studio tile configuration" width="420" /> | <img src="docs/screenshots/studio-lighting.png" alt="Globe Studio directional lighting rig" width="420" /> |

| Local Offline Reference Guide |
| :---: |
| <img src="docs/screenshots/help-docs.png" alt="Globe local offline help documentation" width="540" /> |

---

## Controls and Shortcuts

| Input / Shortcut | Action |
| :--- | :--- |
| `Left Click + Drag` | Spin the 3D sphere freely in all directions with inertia |
| `Left Click` on Tile | Launch application, shortcut, folder, URL, or shell command |
| `Right Click + Drag` | Move the globe anywhere across your desktop |
| `Alt + Right Click + Drag` | Rotate the globe horizontally around the vertical axis |
| `Right Click` | Open the quick context menu |
| `Ctrl+Shift+Space` / `Cmd+Shift+Space` | Toggle the centered search box over the globe |
| `Ctrl+Shift+R` / `Cmd+Shift+R` | Smoothly reset the sphere to its initial starting rotation |
| `Ctrl+Shift+H` / `Cmd+Shift+H` / `F1` | Open the local offline Help & Shortcuts documentation window |
| `Ctrl+Shift+Q` / `Cmd+Shift+Q` | Exit Globe cleanly without touching other open apps |
| `Esc` | Dismiss the centered search overlay or context menu |

All global shortcuts can be customized under **Globe Studio > Desktop**.

---

## Installation

Download the latest setup executable or portable binary for your operating system from the [GitHub Releases](https://github.com/BladeWorks-Organization/globe/releases) page:

| Platform | Artifact | Notes |
| :--- | :--- | :--- |
| **Windows** | `Globe-Setup-<version>.exe` / `Globe-Portable-<version>.exe` | NSIS installer with Start Menu & Desktop shortcuts, plus standalone portable executable |
| **macOS** | `Globe-<version>-universal.dmg` / `.zip` | Universal Apple Silicon + Intel disk image |
| **Linux** | `Globe-<version>-x64.AppImage`, `.deb`, `.rpm` | Portable AppImage and native Debian/RPM packages |

---

## Development

```bash
git clone https://github.com/BladeWorks-Organization/globe.git
cd globe
npm install
npm run dev
```

Run typechecks across both renderer and Electron main process:

```bash
npm run typecheck
```

---

## Building Setup Executables

Generate icons (`build/icon.ico`, `build/icon.icns`, `build/icon.png`), compile TypeScript, bundle Vite assets, and build platform installers into `release/`:

```bash
# Windows (NSIS setup installer + portable executable)
npm run dist:win

# macOS (Universal DMG + ZIP)
npm run dist:mac

# Linux (AppImage + DEB + RPM)
npm run dist:linux
```

Pushing a version tag (`v*`) triggers [`.github/workflows/release.yml`](.github/workflows/release.yml) to build and attach Windows, macOS, and Linux installers to the GitHub Release automatically.

---

## License

MIT
