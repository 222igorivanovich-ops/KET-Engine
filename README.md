# KET Engine v2.0.2.1 Beta

A lightweight 2D game engine for building browser and cross-platform games with **TypeScript**, **PixiJS 8 (WebGL)**, **HTML5**, and **CSS** — no React or unnecessary bloat.
Official Website https://222igorivanovich-ops.github.io/KET-Engine/

## Features
- **Project Manager**: create projects (empty project or Platformer template), pick a project folder, search, rename, delete, and import/export full project backups (`.ketbak.json`).
- **Scenes & Tabs**: multiple open scenes (`.ketscene`), autosave, scene hierarchy, parent reassignment, duplicate (`Ctrl+D`), copy/paste (`Ctrl+C / Ctrl+V`), and Undo/Redo (`Ctrl+Z / Ctrl+Y`).
- **PixiJS Viewport**: on-demand rendering, texture caching, drag-and-drop node positioning, grid & snap, pan and zoom.
- **Core Systems**:
  - **TileMap Editor** (brush, eraser, layers, `TileSet`, textures from `res://assets/`, tile collisions).
  - **Physics 2D** (static & dynamic bodies, `Box`/`Circle` colliders, gravity, friction, restitution, `Area2D` triggers).
  - **Camera 2D** (multiple cameras, smooth follow target, camera bounds, zoom).
  - **Animation** (keyframes, tracks, `Sprite Animation`, `Animation State Machine`).
  - **Audio System** (`AudioPlayer`, volume, loop, autoplay, script API).
  - **Visual Logic** and **Code Editor** (JS scripts with access to `node`, `scene`, `input`, `time`, `audio`, `log`).
- **Export**: standalone single-file `.html` build (`Project → Export to HTML5`).
- **Settings**: themes (`Auto / Dark / Light`), UI mode (`Full / Simple`), languages (`Русский / English / Українська`), UI scale, grid settings, and autosave.
- **Linux Desktop**: packages into a single executable `KET-Engine` using system `GTK 3 + WebKit2GTK 4.1`, with native project saving to disk (`~/KET-Projects/`).

## Run & Build
```bash
npm install
npm run dev          # development server
npm run build        # TypeScript check + production dist/ build
npm run build:linux  # single-file Linux executable (KET-Engine)
```

## License
Released under the **MIT License** (see [LICENSE](LICENSE)).
For third-party open-source components and licenses, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
