# Tetris (OpenGL + GLUT)

## Build and run

On Linux with GCC, OpenGL, GLU, and FreeGLUT development packages installed:

```sh
make
./tetris
```

Press Escape to close the window. Use `make clean` to remove generated files.

## Divide the work

- **Person A — game logic (`include/game.hpp`, `src/game.cpp`):** implement the 10×20 board, tetrominoes, movement and rotation checks, gravity, locking, line clearing, scoring, game over, and restart. Keep the public `Game` interface in `game.hpp` stable; coordinate before changing it.
- **Person B — frontend (`src/main.cpp`):** draw occupied cells and the active piece, add keyboard controls using the `Game` methods, drive gravity with a GLUT timer, and display score/game-over state.
- **Together:** integrate small commits on separate branches and verify the game builds and runs after each merge.

The current source is a buildable window and shared interface scaffold, not a playable game yet.
