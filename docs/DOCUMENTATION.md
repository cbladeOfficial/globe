# Globe Documentation

Complete user and architecture reference for **Globe**, the 3D spherical desktop shortcut and command launcher.

---

## Table of Contents

1. [Desktop Behavior and Positioning](#desktop-behavior-and-positioning)
2. [Spherical Tile Geometry and Layouts](#spherical-tile-geometry-and-layouts)
3. [Directional Lighting System](#directional-lighting-system)
4. [Centered macOS Search Overlay](#centered-macos-search-overlay)
5. [Tile Customization and Icon Sources](#tile-customization-and-icon-sources)
6. [Auto-Start, OTA Updates, and System Tray](#auto-start-ota-updates-and-system-tray)
7. [Project Architecture](#project-architecture)

---

## Desktop Behavior and Positioning

- **Desktop-Only Mode**: By default, `alwaysOnTop` and `minimizable` are disabled so the sphere rests on your desktop behind open windows and stays visible when minimizing apps. Toggle **Float Above Windows** in Globe Studio or the right-click context menu if you want it pinned on top.
- **Launch Centered on Start**: By default, Globe opens at the center of your primary display (`launchAtCenterOnStart: true`) and plays a smooth center slide-and-scale reveal animation. Its speed (`180 ms` to `1200 ms`) can be tuned in **Globe Studio > Desktop**. Disable **Launch Centered on Screen** to preserve your last right-dragged screen coordinates across restarts.
- **Spinning & Rotation Controls**: Left-click and drag to spin in any direction, hold `Alt + Right Click + Drag` to rotate horizontally around the vertical axis, or adjust idle spin speed, tilt, and direction (`Left`, `Pause`, `Right`, `Reverse`) in **Globe Studio > Desktop**.
- **Proportional Sizing**: The floating sphere window cannot be resized by dragging window borders. Use **Globe Size** (`140 px` to `480 px`) in **Globe Studio > Desktop** so the 3D canvas, hover label, and centered search overlay scale together proportionally.

---

## Spherical Tile Geometry and Layouts

<p align="center">
  <img src="screenshots/globe-hero.png" alt="3D sphere showing curved square tiles" width="380" />
</p>

Each tile is generated as a curved 3D spherical patch with beveled side skirts over a recessed matte obsidian core (`#0C0E13`). To keep circular and rectangular icons free of latitude distortion, `computeGlobeLayout` calculates each tile's `surfaceAspect` (`(thetaSpan * cos(phiCenter)) / phiSpan`), and `createTileTexture` applies inverse horizontal aspect scaling prior to mipmapped texture upload.

- **Auto Mode**:
  - Perfect-square tile counts (`1`, `4`, `9`, `16`, `25`, ...) arrange into aligned vertical and horizontal grids.
  - Non-square counts (`5`, `6`, `7`, `8`, `10`, `11`, ...) distribute symmetrically across rows and offset alternating rows by half a tile width for a brick layout.
- **Manual Overrides**: Force **Square** or **Brick** at any time from the macOS-style right-click context menu or the **Grid Mode** toggle in **Globe Studio**.
- **Adaptive Density & Search-First Overflow**: The 3D sphere displays up to `60` pinned tiles (`5` rings x `12` columns) so icons stay readable. Any additional shortcuts beyond `60`—or shortcuts explicitly unpinned via the Pin toggle in Studio—stay in the search index and launch instantly through the centered search bar (`Ctrl+Shift+Space`).

---

## Directional Lighting System

<p align="center">
  <img src="screenshots/studio-lighting.png" alt="Globe Studio lighting rig" width="640" />
</p>

Lighting operates strictly on the 3D sphere surface with zero outer drop-shadow or circular backdrop halo:

- **Top + Side**: Balanced overhead light paired with a subtle edge highlight.
- **Top Light**: Illumination directly from above.
- **Left Side / Right Side**: Edge lighting from the left or right side.
- **Both Sides**: Opposing left and right edge lights.
- **Custom Light Controls**: Adjust horizontal angle (`-180 deg` to `+180 deg`), vertical angle (`-85 deg` to `+90 deg`), key light intensity, side rim intensity, ambient fill, and custom tints with smooth live updates.

---

## Centered macOS Search Overlay

<p align="center">
  <img src="screenshots/globe-search.png" alt="Centered macOS search bar and close button" width="420" />
</p>

The search bar stays hidden during normal desktop use with no permanent button cluttering the sphere. Summon it using:

- The global keyboard shortcut (default `Ctrl+Shift+Space` / `Cmd+Shift+Space`)
- **Search Tiles & Commands...** in the right-click context menu or system tray

Type to filter configured tiles by label, target path, or launch kind, navigate results with `ArrowUp`/`ArrowDown`, and press `Enter` to launch. If no tile matches, pressing `Enter` executes the query directly as a URL or shell command. Dismiss via the macOS close button positioned beside the textbox, pressing `Esc`, or clicking outside.

---

## Tile Customization and Icon Sources

<p align="center">
  <img src="screenshots/studio-tiles.png" alt="Globe Studio tile editor" width="640" />
</p>

Each tile supports four launch kinds (**Application / Shortcut**, **Shell Command**, **Web URL**, **Folder**) and four icon modes:

1. **App / Custom Image**: Extracts native icons from `.exe`, `.lnk`, or `.app` targets via `app.getFileIcon`, or imports custom `.png`, `.svg`, `.ico`, or `.webp` files. Dragging and dropping files or shortcuts onto Globe Studio extracts and adds tiles automatically.
2. **Text Monogram**: Renders crisp 1-4 character display typography directly on the tile with automatic or custom contrast coloring.
3. **Stock Library (Offline)**: Instant search across bundled uniform-stroke Lucide vector icons.
4. **Online Stock Search**: Searches Iconify's stock catalog and caches the selected SVG markup inside `globe-config.json` for offline availability.

Tile backgrounds can be randomized from the 9-color **Reference Vibrant** or **Dark Satin** palettes, selected from dark architectural neutrals, or picked individually. You can also filter the shortcut list by label, path, or launch kind, and duplicate any existing tile in one click.

---

## Sphere Surface & Quality-of-Life Controls

In **Globe Studio > Surface**, you can customize the empty non-shortcut tiles and sphere casing:

- **Empty Tile Color & Core Color**: Pick any custom hex color or 9 dark architectural swatches for unused structural tiles, plus a matching or contrasting inner sphere core and seam base (`#0C0E13` by default).
- **Empty Tile Texture**: Choose from **Matte**, **Subtle Grid**, **Brushed Metal**, **Carbon Weave**, **Perforated Dots**, or **Micro Circuit** generated on the 3D surface.
- **Material Finish & Seam Gap**: Switch surface reflectivity between **Matte**, **Satin**, **Gloss**, and **Metallic**, and adjust tile seam spacing (`0.02` to `0.18`).
- **Quick Surface Presets**: Apply curated surface looks (**Obsidian Satin**, **Carbon Stealth**, **Brushed Alloy**, **Precision Grid**, **Perforated Pine**) in one click.

Additional quality-of-life controls live in **Globe Studio > Desktop** and the right-click context menu:

- **Lock Desktop Position**: Prevent accidental dragging (`Alt + Left Drag` or `Right-Drag`) when positioned where you want it.
- **Double-Click to Launch Tiles**: Require a double-click before launching so single clicks never trigger apps by mistake.
- **Mouse Wheel to Spin**: Scroll over the sphere to spin horizontally, or hold `Shift + Wheel` to tilt vertically.
- **Backup & Restore**: Export your complete shortcuts, lighting, surface, and desktop preferences to a portable `.json` file, or import an existing backup anytime.

---

## Auto-Start, OTA Updates, and System Tray

- **Windows / macOS**: Uses Electron's `app.setLoginItemSettings` to register or remove desktop login startup.
- **Linux**: Writes or removes `~/.config/autostart/globe-launcher.desktop`.
- **Automatic OTA Updates**: Uses `electron-updater` against the GitHub Releases feed (`BladeWorks-Organization/globe`). Installed builds (`Globe-Setup` on Windows, `DMG`/`ZIP` on macOS, `AppImage` on Linux) check for updates quietly 6 seconds after startup and every 6 hours while running, downloading new releases in the background and applying them on restart. You can toggle **Automatic OTA Updates** on or off, trigger a manual **Check for Updates**, or click **Restart & Install** anytime in **Globe Studio > Desktop** or the system tray.
- **System Tray**: Provides instant access to **Slide In Globe**, **Search Tiles & Commands**, **Reset Rotation**, **Open Globe Studio**, **Help & Shortcuts**, **Lighting Preset**, **Auto-Start**, **Automatic OTA Updates**, **Check for Updates**, and **Quit Globe**.

---

## Project Architecture

```text
Globe/
├── electron/
│   ├── main.ts            # Window lifecycle, global shortcuts, drag IPC, tray
│   ├── preload.ts         # Context-isolated renderer bridge
│   ├── launcher.ts        # Cross-platform app, URL, folder, command runner
│   ├── autostart.ts       # Windows/macOS/Linux login item integration
│   ├── updater.ts         # GitHub Releases automatic OTA updater
│   └── configStore.ts     # Atomic JSON persistence and schema migration
├── src/
│   ├── shared/            # Types, tile layout math, palettes, stock icons
│   ├── globe/             # Three.js sphere renderer, tile textures, search overlay
│   ├── menu/              # macOS-style frosted right-click context menu
│   ├── studio/            # Tile, lighting, and desktop configurator window
│   ├── help/              # Local offline Help & Shortcuts reference window
│   └── styles/tokens.css  # Bundled fonts and dark-mode design tokens
├── scripts/
│   ├── generateIcons.mjs  # Procedural multi-resolution PNG/ICO/ICNS generator
│   └── captureScreenshots.cjs
└── .github/workflows/release.yml
```
