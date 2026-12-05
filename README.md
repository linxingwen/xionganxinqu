# Xiongan Civic Knowledge & Spatial Documentary Pipeline (`xionganxinqu`)

An end-to-end **local civic data & spatial documentary production pipeline** built for **Builder / Creator** workflows. It transforms public government announcements, official WGS-84 administrative boundaries, Sentinel-2 satellite imagery, and local GPU text-to-speech into **1080×1920 60fps CFR spatial documentary videos** and structured Obsidian knowledge bases.

Published on Douyin under the creator channel **“淀边儿生活” (Dianbianer Life)**, reaching **63k+ views** and **38k+ views** on flagship spatial data episodes.

---

## Showcase & Creator Impact

![Dianbianer Life Douyin Channel Showcase](docs/assets/douyin_showcase.jpg)

| Episode / Output | Format | Verified Reach |
|---|---|---|
| *Rongcheng New Area? 3 Counter-Intuitive Official Facts* | 60fps Spatial Documentary (Satellite + WGS-84 Boundaries) | **63,000+ views** (`6.3万`) |
| *0.2 Mu vs. 7,450 Mu: Three Faces of Xiongan* | 60fps Spatial Documentary (Data-Driven Map Storytelling) | **38,000+ views** (`3.8万`) |
| *K1 Expressway & Jingxiong R1 Line Field Checks* | 60fps Route & Transit Overlays (OSM / Amap Geometry) | **8,953** & **5,192 views** |

---

## System Architecture

```text
xionganxinqu/
├── juya-video/          # 60fps Spatial Documentary Engine (Canvas + Playwright + FFmpeg)
│   ├── geo_lookup.mjs   # Amap / OSM Overpass lookup, GCJ-02 -> WGS-84, county boundary check
│   ├── auto_mix_audio.py# RMS-based voiceover ducking + SFX timeline beat-sync
│   ├── assets/          # Sentinel-2 base maps, WGS-84 county polygons, 48kHz PCM SFX
│   └── pilot_*/         # Reproducible episode workspaces (scene.html, render_cinema.mjs, make_cover.mjs)
├── omnivoice/           # Local GPU TTS & Word-Level Alignment (Python + CUDA + faster-whisper)
│   └── tts.py           # Dual-track pronunciation syntax (Display || Phonetic) -> WAV + timeline.json
├── 控制台/               # Local Operator Console (Next.js @ 127.0.0.1:3100, cross-process locks, 31 tests)
└── 新区笔记/             # Obsidian-compatible Civic Knowledge Graph (announcements, orgs, zones)
```

> **Note on companion repositories:** Data ingestion scripts (`信息收集制作项目/`) and static card rendering (`juya-news-card/`) are maintained in separate repositories and excluded via `.gitignore`.

---

## Core Capabilities

1. **Zero-Hallucination GIS & Map Rendering (`juya-video/`)**
   - **`geo_lookup.mjs`**: Queries Amap REST APIs (`poi`, `geocode`, `route`) and OpenStreetMap Overpass (`osm-rail`, `osm-way`), converts `GCJ-02` coordinates to `WGS-84` with sub-centimeter precision, and validates points against official three-county polygons (`three_counties_official.json`).
   - **Deterministic 60fps CFR Rendering**: Every frame is driven by `window.renderAt(t)` inside HTML5 Canvas (`scene.html`), captured via headless Chromium (Playwright) and piped directly to FFmpeg (`image2pipe`) for true `60/1` CFR MP4 output.
   - **Dual-Aspect Cover Generation**: `make_cover.mjs` renders both `1080×1440` (3:4 portrait) and `1440×1080` (4:3 landscape) covers in one pass to prevent feed cropping.

2. **Local GPU Voiceover & Audio Mastering (`omnivoice/` & `auto_mix_audio.py`)**
   - **`tts.py`**: Synthesizes Mandarin voiceovers on local CUDA GPUs using locked voice profiles (`male_young_low`), supporting dual-track correction (`显示文本 || 发音文本`) and extracting word-level millisecond timestamps via `faster-whisper`.
   - **`auto_mix_audio.py`**: Automatically ducks background ambience against voiceover RMS levels and snaps SFX cues to scene transitions.

3. **Localhost Operator Console (`控制台/`)**
   - A Next.js local workbench bound strictly to `127.0.0.1:3100` with loopback-only middleware, path allowlists, cross-process file locks, and real-time log streaming.

4. **Civic Knowledge Graph (`新区笔记/`)**
   - Markdown vault organizing regional public notices, administrative agencies, and geographic zones for fast fact-checking prior to scriptwriting.

---

## Quick Start

### Prerequisites
- **Node.js** `>= 20`
- **Python** `3.11+` (with CUDA-enabled PyTorch + `omnivoice` + `faster-whisper` for local TTS)
- **FFmpeg** & **Playwright** (Chromium)
- Optional: `AMAP_REST_KEY` in `juya-video/.env` for live geocoding and road-polyline lookups

### 1. Verify Geographic Coordinates
```bash
node juya-video/geo_lookup.mjs check "115.9426,39.0074" --json
```

### 2. Generate Voiceover & Word-Level Timeline
```powershell
.\omnivoice\.conda\python.exe omnivoice/tts.py `
  --text-file "juya-video/pilot_008_cinema/vo_lines.txt" `
  --voice male_young_low `
  --out "juya-video/pilot_008_cinema/vo.wav" `
  --timeline "juya-video/pilot_008_cinema/timeline.json"
```

### 3. Mix Audio, Render 60fps Video & Dual Covers
```bash
python juya-video/pilot_008_cinema/make_cinema_audio.py
node juya-video/pilot_008_cinema/render_cinema.mjs
node juya-video/pilot_008_cinema/make_cover.mjs
```

### 4. Run the Local Operator Console & Tests
```bash
cd 控制台
npm install
npm test      # Runs 31 unit & integration tests (node:test + tsx)
npm run dev   # Starts local console on http://127.0.0.1:3100
```

---

## Attribution & Data Hygiene
- **Satellite Imagery**: `Copernicus Sentinel-2 · 2025 (EOX)`.
- **Secrets & Logs**: All `.env` files, local runtime caches, and large intermediate render artifacts (`.mp4`, `.wav`, map tile caches) are excluded via `.gitignore`.
