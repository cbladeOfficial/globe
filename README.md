# Globe

A 3D spherical desktop shortcut and command launcher with interactive directional lighting, square and brick tile layouts, macOS-style frosted context menu, and native installers for Windows, macOS, and Linux.

## Features

- **Interactive 3D Sphere**: Left-click and drag in any direction to spin the globe with physical momentum and inertia. Left-click any tile to launch its application, file, folder, URL, or shell command.
- **Desktop Positioning and Proportional Scaling**: Right-click and drag anywhere on the sphere to move the launcher across your desktop. Resize the globe proportionally (`140px` to `480px`) from the Desktop settings dialog only.
- **Shortcut-Only macOS Search Overlay**: Press the configurable global shortcut (default `Ctrl+Shift+Space` / `Cmd+Shift+Space`) to summon a macOS-style frosted search textbox and companion close button centered directly over the globe to filter tiles or run commands, then close with the macOS close button or `Esc`.
- **macOS-Style Context Menu**: Right-click without dragging to open a frosted dark-glass quick menu for editing tiles, switching lighting, randomizing tile colors, toggling auto-start, or hiding to the system tray.
- **FL Studio-Inspired Slide-Out**: On launch (or via Replay Slide-Out), the sphere emerges along an origin meridian slit with spring deceleration and rotational braking.
- **Square Grid and Brick Layouts**: Tiles map as curved 3D square patches onto the sphere surface. Perfect-square counts (4, 9, 16, 25) arrange into an aligned square grid; non-square counts automatically stagger into a running-bond brick layout (or force Square / Brick manually).
- **Directional Lighting System**: Illuminate the top crown, left flank, right flank, dual sides, or configure custom azimuth, elevation, key/rim intensities, and light temperatures.
- **Flexible Tile Icons and Reference Palette**:
  - Auto-extract native icons from `.exe`, `.lnk`, `.app`, or custom uploaded `.png`/`.svg`/`.ico` images
  - Display bold typography monograms when an app icon is unavailable
  - Pick from built-in offline vector icons or search online via Iconify (cached locally for offline use)
  - Customize tile colors or randomize using the 9-color reference palette (Vibrant or Dark Satin harmonies)
- **Auto-Start with Desktop**: Native OS login-item integration on Windows, macOS, and Linux (`~/.config/autostart`).

## Development

```bash
npm install
npm run dev
```

## Building Setup Executables

Run `npm run icons` automatically during any build target. Outputs are written to `release/`.

- **Windows** (`Globe-Setup-1.0.0.exe` NSIS installer + portable `.exe`):
  ```bash
  npm run dist:win
  ```
- **macOS** (`Globe-1.0.0-universal.dmg` + `.zip`):
  ```bash
  npm run dist:mac
  ```
- **Linux** (`Globe-1.0.0-x64.AppImage`, `.deb`, `.rpm`):
  ```bash
  npm run dist:linux
  ```

Cross-platform builds for all three desktop operating systems can also be triggered via the GitHub Actions workflow in `.github/workflows/release.yml`.
