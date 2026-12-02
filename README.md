<div align="center">

# 🧱 Tetris

**Classic C++17 Tetris Engine — Dual Native OpenGL/FreeGLUT & Browser WebAssembly Platform**

[![C++17](https://img.shields.io/badge/C%2B%2B-17-00599C?style=for-the-badge&logo=cplusplus&logoColor=white)](https://isocpp.org/)
[![OpenGL](https://img.shields.io/badge/OpenGL-2D-5586A4?style=for-the-badge&logo=opengl&logoColor=white)](https://www.opengl.org/)
[![FreeGLUT](https://img.shields.io/badge/FreeGLUT-Desktop-2C3E50?style=for-the-badge)](https://freeglut.sourceforge.net/)
[![WebAssembly](https://img.shields.io/badge/WebAssembly-WASM-654FF0?style=for-the-badge&logo=webassembly&logoColor=white)](https://webassembly.org/)
[![Emscripten](https://img.shields.io/badge/Emscripten-em%2B%2B-4B32C3?style=for-the-badge)](https://emscripten.org/)
[![HTML5 Canvas](https://img.shields.io/badge/HTML5-Canvas-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Deployed-222222?style=for-the-badge&logo=githubpages&logoColor=white)](https://ezz-morsy.github.io/tetries/)
[![Live Demo](https://img.shields.io/badge/Play-Live%20Demo-2EA44F?style=for-the-badge)](https://ezz-morsy.github.io/tetries/)

[About](#-about) • [Features](#-features) • [Architecture](#-architecture) • [Engine Pipeline](#-engine--rendering-pipeline) • [API & WASM Bridge](#-core-c-api--webassembly-bridge) • [Gameplay](#-gameplay-reference) • [Quick Start](#-quick-start) • [CI/CD](#-cicd--deployment-pipeline) • [Structure](#-project-structure)

</div>

---

## 📖 About

**Tetris** (`tetries`) is a dual-target implementation of the classic falling-block puzzle game built around a single, strictly zero-dependency **C++17** game engine ([`include/game.hpp`](include/game.hpp) & [`src/game.cpp`](src/game.cpp)). The core `Game` class owns the entire domain model—the `10×20` board matrix, `7-bag` tetromino generator, bounding-box rotation, collision detection, progressive gravity curve, line compaction, scoring, and game-over conditions—without including a single OpenGL, GLUT, or Emscripten header.

By keeping the engine completely decoupled from I/O and rendering, the exact same C++17 source drives two feature-identical frontends: a **Native Desktop Application** ([`src/main.cpp`](src/main.cpp)) rendered in 2D with **OpenGL**, **GLU**, and **FreeGLUT**, and a **Browser Web Application** ([`web/`](web/)) compiled to **WebAssembly** via **Emscripten** ([`web/wasm_bindings.cpp`](web/wasm_bindings.cpp)) and rendered onto a HiDPI **HTML5 Canvas** ([`web/main.js`](web/main.js), [`web/index.html`](web/index.html), [`web/style.css`](web/style.css)). Both targets replicate the same `500×600` layout, `24 px` shaded block geometry, celebration banners, and mid-game palette shifts.

Every commit pushed to `main` triggers an automated **GitHub Actions** pipeline ([`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)) that installs the Emscripten SDK, compiles the C++17 engine to WebAssembly, bundles the static web assets, and deploys the playable build directly to **GitHub Pages**.

> 🌐 **Play Live Online:** [https://ezz-morsy.github.io/tetries/](https://ezz-morsy.github.io/tetries/)

---

## ✨ Features

### 🎮 Core Game Engine (C++17)

| Feature | Description |
|---|---|
| **10×20 Playfield** | Standard `Game::BoardWidth = 10` by `Game::BoardHeight = 20` grid (`std::array<std::array<int, 10>, 20>`) storing `0` for empty cells or `1–7` for locked piece IDs (`I, O, T, S, Z, J, L`) |
| **7-Bag Randomizer** | Fills a 7-element array with `1..7` (`std::iota`) and shuffles it with `std::mt19937` seeded from `std::random_device` so every piece appears once per 7-piece cycle |
| **Next Piece Preview** | Draws one piece ahead (`next_`) at spawn time and exposes `nextPieceType()` and `shapeCells(type, 0)` for centered preview rendering |
| **Bounding-Box Rotation** | Pure clockwise rotation inside each piece's local box (`4×4` for `I`, `2×2` for `O`, `3×3` for `T/S/Z/J/L`), strictly refused when blocked (no wall kicks) |
| **Progressive Gravity** | Speeds up linearly with level from `800 ms` down to a `100 ms` floor (`max(100, 800 - 70 * level)`), advancing 1 level per 10 cleared lines |
| **Classic Scoring** | Awards `40 / 100 / 300 / 1200 × (level + 1)` for 1–4 cleared lines, `+1` point per soft-drop row, and `+2` points per hard-drop row |
| **Clean Game-Over & Reset** | Detects game over when a newly spawned piece immediately collides or any cell locks above row `0` (`c.y < 0`), and resets all state cleanly via `restart()` |

### 🖥️ Native Desktop Frontend (OpenGL + FreeGLUT)

| Feature | Description |
|---|---|
| **Double-Buffered 2D Rendering** | Fixed `500×600` orthographic viewport (`gluOrtho2D`) using `GLUT_DOUBLE \| GLUT_RGB` and alpha blending (`GL_SRC_ALPHA`, `GL_ONE_MINUS_SRC_ALPHA`) |
| **Pixel-Exact Block Styling** | Draws `24 px` blocks with `1 px` spacing and a `55%` brightness outline border over a dark slate grid (`#0D0F17` board, `#1F2430` gridlines) |
| **Dual Timer Scheduling** | Runs an independent `50 ms` animation timer (`animate`) for flashing text alongside a dynamic `gravity` timer rescheduled from `game.gravityIntervalMs()` |
| **Desktop Input & Exit Handling** | Handles `glutKeyboardFunc` (`Space`, `R`, `Esc`) and `glutSpecialFunc` (`←`, `→`, `↑`, `↓`), saving the high score cleanly before `std::exit(0)` |
| **Local File Persistence** | Reads and writes the best score as a plain integer to [`highscore.txt`](highscore.txt) in the working directory |

### 🌐 Browser Frontend (WebAssembly + HTML5 Canvas)

| Feature | Description |
|---|---|
| **Zero-Overhead Emscripten Bridge** | Compiles `src/game.cpp` and `web/wasm_bindings.cpp` into a modularized `createTetrisModule` WASM module exposing 22 `EMSCRIPTEN_KEEPALIVE` C functions |
| **HiDPI Canvas Rendering** | Scales the `500×600` Canvas backing store by `window.devicePixelRatio` via `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` and renders smoothly via `requestAnimationFrame` |
| **Keyboard & Touch Controls** | Binds physical keys via `e.code` (preventing page scroll on arrows/Space) alongside responsive flex-wrapped touch buttons (`←`, `↻`, `→`, `Soft`, `Drop`, `Restart`) |
| **Resilient Loader & Storage** | Displays an inline status/error overlay while loading `tetris.js`, persists best scores under `localStorage["tetris_high_score"]` (guarded against restricted storage), and saves on `beforeunload` |

### 🎨 Visual Polish, Themes & Feedback

| Feature | Description |
|---|---|
| **4-Line Clear Celebrations** | Clearing 4 lines simultaneously selects a random banner (`BRAVO!`, `NICE!`, `AMAZING!`, `WONDERFUL!`) and flashes between gold and magenta every `150 ms` for `1500 ms` |
| **Mid-Game Record Banner** | Surpassing a positive saved high score mid-game triggers `NEW HIGH SCORE!` for `2000 ms`, cycling through all 7 colors of the active palette every `150 ms` |
| **Dynamic Palette Cycling** | Beating the saved high score mid-game automatically advances the block palette through `Classic → Neon → Pastel → Sunset` |
| **Game-Over Overlay** | Dims the `240×480` playfield (`rgba(0, 0, 0, 0.65)`) and displays `GAME OVER`, final `Score: <n>`, and `Press R to restart` |

---

## 🏗️ Architecture

### Game Lifecycle State Machine

Every match progresses through a deterministic lifecycle governed by the `Game` state machine and frontend post-action hooks:

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                       GAME LIFECYCLE STATE MACHINE                           │
│                                                                              │
│   ┌──────────────┐       ┌──────────────────┐       ┌────────────────────┐   │
│   │    SPAWN     │──────▶│   ACTIVE PLAY    │──────▶│   LOCK & CLEAR     │   │
│   │   (7-Bag)    │       │                  │       │                    │   │
│   │              │       │ • Move L / R     │       │ • Commit to board  │   │
│   │ • Pop next_  │       │ • Rotate CW      │       │ • Collapse rows    │   │
│   │ • Draw bag   │       │ • Soft/Hard Drop │       │ • Score & level    │   │
│   │ • Fit check  │       │ • Gravity tick   │       │ • Praise / Palette │   │
│   └──────┬───────┘       └──────────────────┘       └─────────┬──────────┘   │
│          │                                                    │              │
│          │ Blocked at spawn (y = 0)                           │ Loop to      │
│          │ or locked cell above board (c.y < 0)               │ next spawn   │
│          ▼                                                    │              │
│   ┌───────────────────────────────────────────────────────────┴──────────┐   │
│   │                             GAME OVER                                │   │
│   │   Freeze input ─▶ Persist High Score ─▶ Render Overlay ─▶ R / Reset  │   │
│   └──────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────┘
```

| Phase | Behavior & Edge Cases | Engine Methods |
|---|---|---|
| **Spawn** | Sets `type_ = next_`, draws a new `next_` from the 7-bag, resets `rotation_ = 0`, centers `x_ = (10 - boxSize) / 2`, sets `y_ = 0`, and marks `gameOver_ = true` if `!fits(...)` | `drawFromBag()`, `spawn()` |
| **Active Play** | Moves left/right by 1 column, rotates `(rotation_ + 1) % 4` if `fits()`, soft-drops 1 row (`+1` pt) or locks if blocked, hard-drops until collision (`+2 * distance` pts) and locks, or ticks gravity | `moveLeft()`, `moveRight()`, `rotateClockwise()`, `softDrop()`, `hardDrop()`, `tick()` |
| **Lock & Clear** | Writes `type_` into `board_[c.y][c.x]` (setting `gameOver_ = true` if any `c.y < 0`), shifts non-full rows down, scores `LineScores[lastClear_] * (level_ + 1)`, updates `level_ = lines_ / 10`, and spawns if not game over | `lockPiece()`, `clearLines()` |
| **Game Over** | Ignores movement/drop/tick mutations while `gameOver_ == true`; frontends persist the high score once via `gameOverHandled` and wait for `restart()` | `isGameOver()`, `restart()` |

### System Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                            FRONTEND LAYER                               │
│  ┌──────────────────────────────┐   ┌────────────────────────────────┐  │
│  │  Native Desktop App          │   │  Browser Web App               │  │
│  │  OpenGL + GLU + FreeGLUT     │   │  HTML5 Canvas + Vanilla JS     │  │
│  │  (src/main.cpp)              │   │  (web/main.js, index.html)     │  │
│  └──────────────┬───────────────┘   └───────────────┬────────────────┘  │
│                 │ Direct C++ method calls           │ C ABI calls       │
│                 │                                   ▼                   │
│                 │                   ┌────────────────────────────────┐  │
│                 │                   │  Emscripten WASM Bridge        │  │
│                 │                   │  (web/wasm_bindings.cpp)       │  │
│                 │                   │  22 extern "C" exports         │  │
│                 │                   └───────────────┬────────────────┘  │
└─────────────────┼───────────────────────────────────┼───────────────────┘
                  │                                   │
                  ▼                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          CORE ENGINE LAYER                              │
│      Zero-Dependency C++17 Engine (include/game.hpp, src/game.cpp)      │
│    • 10×20 Board Matrix        • 7-Bag RNG (std::mt19937)               │
│    • In-Box Rotation & Fits    • Gravity Curve, Line Clear & Scoring    │
└─────────────────┬───────────────────────────────────┬───────────────────┘
                  │                                   │
                  ▼                                   ▼
┌──────────────────────────────┐     ┌────────────────────────────────────┐
│  Desktop Persistence         │     │  Browser Persistence               │
│  highscore.txt (C++ fstream) │     │  localStorage["tetris_high_score"] │
└──────────────────────────────┘     └────────────────────────────────────┘
```

### Window & Coordinate Layout (`500 × 600 px`)

Both the native OpenGL window and the browser HTML5 Canvas share an identical `500 × 600` logical coordinate layout:

```text
x=0       x=30               x=270   x=300              x=470  x=500
┌──────────┬──────────────────┬───────┬──────────────────┬───────┐ y_canvas=0 (y_gl=600)
│          │                  │       │  TETRIS          │       │
│          │                  │       ├──────────────────┤       │ y_canvas=60 (y_gl=540)
│          │  10 × 20 BOARD   │       │      NEXT        │       │
│          │  240 × 480 px    │       │   (170 × 140)    │       │
│          │  (24 px / cell)  │       ├──────────────────┤       │ y_canvas=200 (y_gl=400)
│          │                  │       │  SCORE           │       │
│          │  [Praise Banner] │       │  HIGH SCORE      │       │
│          │  [Record Banner] │       │  LEVEL           │       │
│          │  [Game Over]     │       │  LINES           │       │
│          │                  │       │  Controls Legend │       │
├──────────┴──────────────────┴───────┴──────────────────┴───────┤ y_canvas=540 (y_gl=60)
└────────────────────────────────────────────────────────────────┘ y_canvas=600 (y_gl=0)
```

| Aspect | Native Desktop (`src/main.cpp`) | Browser Canvas (`web/main.js`) |
|---|---|---|
| **Coordinate Origin** | Bottom-left (`gluOrtho2D(0, 500, 0, 600)`), flips rows via `60 + (19 - row) * 24` | Top-left (`ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`), maps rows via `60 + row * 24` |
| **Render Loop** | `glutTimerFunc(50, animate, 0)` + `glutPostRedisplay()` | `window.requestAnimationFrame(animationLoop)` |
| **Gravity Loop** | `glutTimerFunc(game.gravityIntervalMs(), gravity, 0)` | Recursive `window.setTimeout(..., mod._game_gravity_interval_ms())` |
| **Typography** | `GLUT_BITMAP_TIMES_ROMAN_24`, `GLUT_BITMAP_HELVETICA_18`, `GLUT_BITMAP_9_BY_15` | `Georgia, serif`, `system-ui, sans-serif`, `monospace` |

---

## 🔬 Engine & Rendering Pipeline

Every player input or gravity tick flows through the same deterministic execution pipeline on both native and web frontends:

```text
Player Input (Keyboard / Touch)  OR  Gravity Timer Expiration
         │
         ▼
┌──────────────────────┐
│  perform(action)     │  ──▶  Guards against game over; snapshots linesBefore
└────────┬─────────────┘
         │
         ▼
┌──────────────────────┐
│  Game::fits(r, x, y) │  ──▶  Validates all 4 cells: 0 <= bx < 10, by < 20,
└────────┬─────────────┘       and board_[by][bx] == 0 (y < 0 treated as open)
         │  On lock (softDrop / hardDrop / tick collision)
         ▼
┌──────────────────────┐
│  lockPiece()         │  ──▶  Commits cells to board_ (gameOver_ if c.y < 0)
│  & clearLines()      │       Collapses full rows, adds score, updates level
└────────┬─────────────┘
         │
         ▼
┌──────────────────────┐
│  afterAction()       │  ──▶  • lastClearCount() == 4 ─▶ 1500 ms Praise Banner
└────────┬─────────────┘       • score > highScore (mid-game) ─▶ Next Palette +
         │                       2000 ms "NEW HIGH SCORE!" Banner
         ▼                     • isGameOver() ─▶ Persist high score once
┌──────────────────────┐
│  Render Frame        │  ──▶  OpenGL glutSwapBuffers() / HTML5 Canvas 2D draw
└──────────────────────┘
```

### Rotation & Collision Mathematics

- **Shape Offsets & Rotation (`Game::shapeCells`)**: Each tetromino starts from its canonical `BaseShapes` spawn orientation in `src/game.cpp`. Rotating clockwise `r` times (`((rotation % 4) + 4) % 4`) inside a square bounding box of side `size` (`4` for `I`, `2` for `O`, `3` for `T, S, Z, J, L`) transforms each cell `(c.x, c.y)` via:
  ```cpp
  const int nx = size - 1 - c.y;
  const int ny = c.x;
  ```
- **Spawn & Boundary Rules**: Pieces spawn at `x = (10 - boxSize(type)) / 2`, `y = 0`, `rotation = 0`. During movement and rotation, cells with `by < 0` are permitted as long as `0 <= bx < 10`; however, if a piece locks while any of its cells remains at `c.y < 0`, `lockPiece()` sets `gameOver_ = true`.

---

## 🔌 Core C++ API & WebAssembly Bridge

### C++17 `Game` Class Contract (`include/game.hpp`)

| Category | Symbols | Description |
|---|---|---|
| **Constants** | `BoardWidth` (`10`), `BoardHeight` (`20`), `PieceTypes` (`7`) | Compile-time grid dimensions and tetromino count |
| **State Accessors** | `board()`, `score()`, `level()`, `lines()`, `isGameOver()`, `gravityIntervalMs()`, `lastClearCount()` | Read-only getters for board matrix, progression metrics, game-over flag, current tick interval, and lines cleared on the last lock |
| **Piece Accessors** | `pieceType()`, `pieceRotation()`, `pieceX()`, `pieceY()`, `pieceCells()`, `nextPieceType()`, `shapeCells(type, rotation)` | Active piece transform, absolute board coordinates (`std::array<Cell, 4>`), next queued piece, and static box-relative shape helper |
| **Action Mutators** | `moveLeft()`, `moveRight()`, `rotateClockwise()`, `softDrop()`, `hardDrop()`, `tick()`, `restart()` | Player commands, gravity step, and full match reset |

### Exported WebAssembly C ABI (`web/wasm_bindings.cpp`)

`web/wasm_bindings.cpp` holds a singleton `Game` instance and exposes **22** `extern "C" EMSCRIPTEN_KEEPALIVE` functions invoked by `web/main.js` as `mod._game_*()`:

| Group | Exported C Functions | Purpose |
|---|---|---|
| **Actions (7)** | `game_restart()`, `game_move_left()`, `game_move_right()`, `game_rotate_cw()`, `game_soft_drop()`, `game_hard_drop()`, `game_tick()` | Drive `Game` mutations from keyboard, touch buttons, and `setTimeout` gravity |
| **Game State (6)** | `game_score()`, `game_level()`, `game_lines()`, `game_is_game_over()`, `game_gravity_interval_ms()`, `game_last_clear_count()` | Query HUD counters, game-over state (`1` / `0`), dynamic tick interval, and 4-line clear detection |
| **Board Access (3)** | `game_board_width()`, `game_board_height()`, `game_board_cell(row, col)` | Read board bounds and safely fetch cell values (`0` if out of bounds) |
| **Active / Next Piece (4)** | `game_piece_type()`, `game_next_piece_type()`, `game_piece_cell_x(index)`, `game_piece_cell_y(index)` | Query active/next piece type (`1–7`) and the 4 absolute coordinates of the falling piece |
| **Shape Lookup (2)** | `game_shape_cell_x(type, rotation, index)`, `game_shape_cell_y(type, rotation, index)` | Retrieve local box coordinates for rendering the centered **NEXT** preview |

---

## 🛠️ Tech Stack

| Layer | Technology | Version / Spec | Purpose |
|---|---|---|---|
| **Core Engine** | C++ & STL | C++17 (`<array>`, `<random>`, `<algorithm>`, `<numeric>`) | Platform-independent game state, 7-bag RNG, collision, gravity, and scoring |
| **Native Build** | GCC (`g++`) & GNU Make | `-std=c++17 -Wall -Wextra -pedantic -O2` | Compiles native object files and links the `tetris` executable |
| **Native Graphics** | OpenGL, GLU & FreeGLUT | `-lglut -lGLU -lGL` | Double-buffered 2D rendering, timers, and keyboard/special-key input |
| **Web Compilation** | Emscripten (`em++`) | `MODULARIZE=1`, `ENVIRONMENT=web` | Compiles `src/game.cpp` + `web/wasm_bindings.cpp` to `tetris.js` + `tetris.wasm` |
| **Web Frontend** | HTML5 Canvas, Vanilla JS, CSS3 | HiDPI (`devicePixelRatio`) | Browser rendering, `e.code` keyboard + touch controls, and `localStorage` |
| **CI/CD & Hosting** | GitHub Actions & GitHub Pages | `setup-emsdk@v14`, `deploy-pages@v4` | Automated WASM compilation and static deployment on push to `main` |

---

## 🎯 Gameplay Reference

### 🧩 Tetromino Roster

| ID | Piece | Box Size | Spawn Offsets `(x, y)` | Classic Palette Color |
|---|---|---|---|---|
| `1` | **I** | `4×4` | `(0,1), (1,1), (2,1), (3,1)` | Cyan `#00E6E6` |
| `2` | **O** | `2×2` | `(0,0), (1,0), (0,1), (1,1)` | Yellow `#F2D91A` |
| `3` | **T** | `3×3` | `(1,0), (0,1), (1,1), (2,1)` | Purple `#A633D9` |
| `4` | **S** | `3×3` | `(1,0), (2,0), (0,1), (1,1)` | Green `#33CC40` |
| `5` | **Z** | `3×3` | `(0,0), (1,0), (1,1), (2,1)` | Red `#E63333` |
| `6` | **J** | `3×3` | `(0,0), (0,1), (1,1), (2,1)` | Blue `#3359F2` |
| `7` | **L** | `3×3` | `(2,0), (0,1), (1,1), (2,1)` | Orange `#FF8C1A` |

### ⌨️ Controls

| Desktop Key | Web Keyboard (`e.code`) | Web Touch Button | Action & Score Effect |
|---|---|---|---|
| `←` / `→` | `ArrowLeft` / `ArrowRight` | `←` / `→` | Move active piece 1 column left or right |
| `↑` | `ArrowUp` | `↻` | Rotate clockwise inside bounding box (ignored if blocked) |
| `↓` | `ArrowDown` | `Drop` | Hard drop — instantly drops to lowest valid row and locks (`+2 pts/row`) |
| `Space` | `Space` | `Soft` | Soft drop — moves down 1 row (`+1 pt/row`), or locks if at bottom |
| `R` / `r` | `KeyR` | `Restart` | Save high score (if beaten) and reset the game |
| `Esc` | — | — | Save high score and exit native application (`std::exit(0)`) |

### 📊 Scoring Rules

| Event | Formula / Effect |
|---|---|
| **1 Line Clear (Single)** | `40 × (level + 1)` points |
| **2 Line Clear (Double)** | `100 × (level + 1)` points |
| **3 Line Clear (Triple)** | `300 × (level + 1)` points |
| **4 Line Clear (Tetris)** | `1200 × (level + 1)` points + random flashing praise (`BRAVO!`, `NICE!`, `AMAZING!`, `WONDERFUL!`) |
| **Soft Drop** | `+1` point per row moved downward before locking |
| **Hard Drop** | `+2` points per row dropped (`2 * distance`) |
| **Level Progression** | `level = lines / 10` (evaluated immediately after each lock) |

### ⏱️ Gravity Speed Curve

Gravity interval is computed by `std::max(100, 800 - 70 * level_)`:

| Level | Cleared Lines | Drop Interval | Level | Cleared Lines | Drop Interval |
|---|---|---|---|---|---|
| **0** | `0 – 9` | `800 ms` | **6** | `60 – 69` | `380 ms` |
| **1** | `10 – 19` | `730 ms` | **7** | `70 – 79` | `310 ms` |
| **2** | `20 – 29` | `660 ms` | **8** | `80 – 89` | `240 ms` |
| **3** | `30 – 39` | `590 ms` | **9** | `90 – 99` | `170 ms` |
| **4** | `40 – 49` | `520 ms` | **10+** | `100+` | `100 ms` *(floor)* |
| **5** | `50 – 59` | `450 ms` | | | |

### 🎨 Dynamic Color Palettes

When a player already has a saved high score (`highScore > 0`) and surpasses it mid-game (`score > highScore`) for the first time in that match, both frontends flash `NEW HIGH SCORE!` for `2000 ms` and advance `(paletteIndex + 1) % 4`:

| Index | Theme | Visual Character |
|---|---|---|
| `0` | **Classic** *(Default)* | Traditional high-contrast arcade colors (cyan, yellow, purple, green, red, blue, orange) |
| `1` | **Neon** | High-saturation electric mint, bright yellow, magenta, lime, hot pink, sky blue, amber |
| `2` | **Pastel** | Soft desaturated tones across cyan, cream, lavender, mint, coral, periwinkle, peach |
| `3` | **Sunset** | Warm dusk gradient spanning coral, gold, rose, tangerine, crimson, plum, warm sand |

---

## 🚀 Quick Start

### Prerequisites

- **Native Desktop Build:** Linux with `g++` (C++17), GNU `make`, and OpenGL / GLU / FreeGLUT development headers.
- **Local WebAssembly Build (Optional):** [Emscripten SDK (`em++`)](https://emscripten.org/docs/getting_started/downloads.html) and Python 3 (or another local HTTP static server).

### 1. Clone the Repository

```sh
git clone https://github.com/ezz-morsy/tetries.git
cd tetries
```

### 2. Native Desktop Build (OpenGL + FreeGLUT)

Install the OpenGL/FreeGLUT development dependencies for your distribution:

```sh
# Ubuntu / Debian
sudo apt install build-essential freeglut3-dev libglu1-mesa-dev

# Fedora
sudo dnf install gcc-c++ make freeglut-devel mesa-libGLU-devel

# Arch Linux
sudo pacman -S base-devel freeglut glu
```

Build and run the native executable:

```sh
make
./tetris
```

You can also override compiler flags at build time, or clean build artifacts:

```sh
make CXX=clang++ CXXFLAGS="-std=c++17 -O3 -Wall -Wextra"
make clean
```

### 3. WebAssembly Build (Local Browser Test)

With Emscripten activated (`source emsdk_env.sh`), compile the exact same bundle produced by CI and serve `dist/` over HTTP (required so the browser can fetch `.wasm` properly):

```sh
mkdir -p dist
cp web/index.html web/style.css web/main.js web/rooms.js dist/
em++ -std=c++17 -Wall -Wextra -O2 -Iinclude \
  src/game.cpp web/wasm_bindings.cpp \
  -s MODULARIZE=1 \
  -s EXPORT_NAME=createTetrisModule \
  -s ENVIRONMENT=web \
  -o dist/tetris.js
python3 -m http.server -d dist 8000
```

Then open `http://localhost:8000` in your browser.

### 4. Survival Rooms

Create a room, send the invite link to friends, and start when at least two players have joined. Everyone gets the same piece sequence. The last player still in the round wins, and the host can start a rematch.

For local multiplayer, build `dist/` using the WebAssembly steps above, then run `node server.mjs` with Node.js 22 or newer. Open `http://localhost:3000` in two independent browser windows to try a round. You can also build and run the complete service with Docker:

```sh
docker build -t tetries-survival .
docker run --rm -p 8080:8080 tetries-survival
```

To publish the multiplayer version, push the source to a repository that Render can access and connect that repository as a [Render Blueprint](https://render.com/docs/infrastructure-as-code). The included `render.yaml` creates a single Docker web service. Share the HTTPS `onrender.com` URL that Render assigns. The service hosts both the game and the room API, and GitHub Pages serves the solo game.

Rooms live in the server's memory and expire when the service restarts. Keep the service on one instance so all players in a room reach the same process.

---

## 🔄 CI/CD & Deployment Pipeline

[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) automates building and publishing the WebAssembly frontend on every push to `main` or manual `workflow_dispatch`:

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    GITHUB PAGES DEPLOYMENT PIPELINE                     │
│                                                                         │
│   push (main) / workflow_dispatch                                       │
│         │                                                               │
│         ▼                                                               │
│   ┌─────────────────────────────────────────────────────────────────┐   │
│   │  JOB: build (ubuntu-latest)                                     │   │
│   │  1. actions/checkout@v4                                         │   │
│   │  2. mymindstorm/setup-emsdk@v14                                 │   │
│   │  3. Copy web/{index.html,style.css,main.js} ─▶ dist/            │   │
│   │  4. em++ src/game.cpp web/wasm_bindings.cpp ─▶ dist/tetris.js   │   │
│   │  5. actions/configure-pages@v5                                  │   │
│   │  6. actions/upload-pages-artifact@v3 (path: dist)               │   │
│   └───────────────────────────────┬─────────────────────────────────┘   │
│                                   │                                     │
│                                   ▼                                     │
│   ┌─────────────────────────────────────────────────────────────────┐   │
│   │  JOB: deploy (environment: github-pages)                        │   │
│   │  1. actions/deploy-pages@v4 ─▶ Live at ezz-morsy.github.io      │   │
│   └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

| Emscripten Flag | Purpose |
|---|---|
| `-std=c++17 -Wall -Wextra -O2 -Iinclude` | Compiles C++17 engine with optimization and warnings enabled, resolving `include/game.hpp` |
| `-s MODULARIZE=1` | Wraps initialization in an async factory function returning a Promise for clean JS integration |
| `-s EXPORT_NAME=createTetrisModule` | Names the factory function consumed by `web/main.js` (`await createTetrisModule()`) |
| `-s ENVIRONMENT=web` | Strips Node/shell environment checks to keep the generated loader minimal for browsers |

---

## ⚙️ Build & Storage Configuration

### Makefile Variables

[`Makefile`](Makefile) uses `?=` defaults so all toolchain settings can be overridden cleanly:

| Variable | Default | Description |
|---|---|---|
| `CXX` | `g++` | C++ compiler binary |
| `CXXFLAGS` | `-std=c++17 -Wall -Wextra -pedantic -O2` | Language standard, warning flags, and optimization level |
| `LDLIBS` | `-lglut -lGLU -lGL` | Linker libraries for FreeGLUT, GLU, and OpenGL |

### Persistence & Timing Constants

| Constant / Target | Value / Location | Behavior |
|---|---|---|
| **Desktop High Score** | [`highscore.txt`](highscore.txt) | Plain-text integer read at startup; written if `score > highScore` on game over, restart, or `Esc` |
| **Web High Score** | `localStorage["tetris_high_score"]` | Stringified integer loaded on init; saved on game over, restart, and `beforeunload` |
| **Animation Refresh** | `50 ms` *(Native)* / `rAF` *(Web)* | Controls banner flash cadence (`150 ms` color/state alternation) |
| **Praise Banner Duration** | `1500 ms` | Display window for `BRAVO!`, `NICE!`, `AMAZING!`, `WONDERFUL!` on 4-line clears |
| **Record Banner Duration** | `2000 ms` | Display window for `NEW HIGH SCORE!` upon beating a saved record mid-game |

---

## 📁 Project Structure

```text
tetries/
│
├── .github/
│   └── workflows/
│       └── deploy-pages.yml    # Automated Emscripten build & GitHub Pages deployment
│
├── include/
│   └── game.hpp                # Game class interface, constants & public contract
│
├── src/
│   ├── game.cpp                # Core C++17 Tetris engine (7-bag, rotation, gravity, scoring)
│   └── main.cpp                # Native OpenGL + GLU + FreeGLUT desktop frontend
│
├── web/
│   ├── index.html              # Responsive page layout, Canvas stage & touch buttons
│   ├── style.css               # Dark theme styling (#141a24) & mobile touch button layout
│   ├── main.js                 # HiDPI Canvas renderer, input handlers, localStorage & WASM init
│   └── wasm_bindings.cpp       # 22 extern "C" EMSCRIPTEN_KEEPALIVE exports wrapping Game
│
├── Makefile                    # Native g++ + OpenGL/GLU/FreeGLUT build rules
├── highscore.txt               # Persistent high score file for native desktop sessions
└── README.md                   # Project documentation
```

---

## 👤 Author & Credits

| Name | Role |
|---|---|
| **ezz-morsy** | Creator & Developer — C++17 Engine and OpenGL/GLUT Desktop Frontend |
| **OMAR HOSSAM** | WebAssembly Port, Browser Frontend, and CI/CD |

---

## 🔗 Links

| Resource | URL |
|---|---|
| 🌐 **Live Web Demo** | [https://ezz-morsy.github.io/tetries/](https://ezz-morsy.github.io/tetries/) |
| 📦 **GitHub Repository** | [https://github.com/ezz-morsy/tetries](https://github.com/ezz-morsy/tetries) |
| ⚙️ **Pages Deployment Workflow** | [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) |

---

## 📄 License

All rights reserved by the author.

<div align="center">

Built with ❤️ using C++17, OpenGL/FreeGLUT, Emscripten & HTML5 Canvas

</div>
