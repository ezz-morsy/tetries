# Tetris (OpenGL + GLUT)

## Play online (GitHub Pages)

Play directly in your browser at: **https://ezz-morsy.github.io/tetries/**

The browser build compiles the same C++17 game engine (`include/game.hpp`, `src/game.cpp`) to WebAssembly via Emscripten and pairs it with an HTML5 Canvas frontend in `web/`, deployed automatically by `.github/workflows/deploy-pages.yml`.

## Build and run

On Linux with GCC, OpenGL, GLU, and FreeGLUT development packages installed:

```sh
make
./tetris
```

Use `make clean` to remove generated files.

## Controls

| Key | Action |
|---|---|
| ← / → | Move left / right |
| ↑ | Rotate clockwise |
| ↓ | Hard drop (instantly drops and locks) |
| Space | Soft drop (one row, +1 point) |
| R | Restart |
| Esc | Quit |

## Rules and features

- 10×20 board, 7 tetrominoes drawn from a shuffled 7-bag. The next piece is shown in the **NEXT** box.
- Simple clockwise rotation (refused when blocked, no wall kicks). Pieces lock as soon as they can't fall further.
- Scoring: 40 / 100 / 300 / 1200 × (level + 1) for 1–4 lines, +1 per soft-drop row, +2 per hard-drop row.
- Level goes up every 10 lines. Gravity speeds up from 800 ms down to 100 ms per row.
- A 4-line clear flashes **BRAVO! / NICE! / AMAZING! / WONDERFUL!**
- The best score is saved in `highscore.txt` in the working directory. Beating it mid-game flashes **NEW HIGH SCORE!** and switches the block colors to the next theme (Classic → Neon → Pastel → Sunset).

## Code layout

- **Game logic (`include/game.hpp`, `src/game.cpp`):** board, pieces, movement/rotation checks, gravity, locking, line clearing, scoring, levels, game over, and restart. No OpenGL dependencies.
- **Frontend (`src/main.cpp`):** GLUT rendering in pixel coordinates (24 px cells), keyboard input, gravity timer, messages, and the high-score file.
