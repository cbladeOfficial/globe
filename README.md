<div align="center">

# Globe

**A 3D spherical desktop shortcut and command launcher for Windows, macOS, and Linux.**

Map applications, shortcuts, folders, URLs, and shell commands onto a rotatable 3D sphere with real-time directional lighting, square and brick tile geometry, a centered macOS-style search overlay, and a frosted dark-glass context menu.

[Documentation](docs/DOCUMENTATION.md) | [Releases](https://github.com/cbladeOfficial/globe/releases) | [Build from Source](#building-setup-executables)

<br />

<img src="docs/screenshots/globe-hero.png" alt="Globe 3D desktop launcher sphere" width="440" />

</div>

---

## Overview

Globe lives on your desktop behind open application windows (or optionally pinned above windows). On launch, it slides and scales in from the center of your primary display, exposing a 3D obsidian sphere tiled with curved 1:1 square patches.

- **Desktop-Only Presence**: Launches centered on screen and stays behind active windows by default, keeping your workspace unobstructed.
- **360-Degree Quaternion Spin**: Left-click and drag in any direction to spin the sphere with physical momentum and inertia; left-click any tile to launch its target.
- **Square Grid and Brick Tile Layouts**: Perfect-square tile counts (`4`, `9`, `16`, `25`) arrange into aligned square grids; non-square counts automatically stagger alternating rows into a running-bond brick pattern.
- **Directional Lighting Rig**: Illuminate the top crown, left flank, right flank, dual sides, or tune azimuth, elevation, intensity, and light tint without outer halo artifacts.
- **Centered macOS Search Overlay**: Summon a frosted dark-glass search textbox and macOS close button directly across the sphere equator via global keyboard shortcut or the right-click context menu.
- **Flexible Icon Sources and Reference Palette**: Extract native `.exe`, `.lnk`, or `.app` icons, upload custom PNG/SVG/ICO images, render bold typography monograms, pick from built-in offline vector icons, or search online via Iconify. Randomize tile colors using the 9-hue Reference Vibrant or Dark Satin palette.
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
| `Right Click` | Open the macOS-style frosted quick context menu |
| `Ctrl+Shift+Space` / `Cmd+Shift+Space` | Toggle the centered macOS search box over the globe |
| `Ctrl+Shift+R` / `Cmd+Shift+R` | Smoothly reset the sphere to its initial starting rotation |
| `Ctrl+Shift+H` / `Cmd+Shift+H` / `F1` | Open the local offline Help & Shortcuts documentation window |
| `Esc` | Dismiss the centered search overlay or context menu |

All global shortcuts can be customized under **Globe Studio > Desktop**.

---

## Installation

Download the latest setup executable or portable binary for your operating system from the [GitHub Releases](https://github.com/cbladeOfficial/globe/releases) page:

| Platform | Artifact | Notes |
| :--- | :--- | :--- |
| **Windows** | `Globe-Setup-<version>.exe` / `Globe-Portable-<version>.exe` | NSIS installer with Start Menu & Desktop shortcuts, plus standalone portable executable |
| **macOS** | `Globe-<version>-universal.dmg` / `.zip` | Universal Apple Silicon + Intel disk image |
| **Linux** | `Globe-<version>-x64.AppImage`, `.deb`, `.rpm` | Portable AppImage and native Debian/RPM packages |

---

## Development

```bash
git clone https://github.com/cbladeOfficial/globe.git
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
