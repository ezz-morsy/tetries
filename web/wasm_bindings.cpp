#include "game.hpp"

#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define EXPORT extern "C" EMSCRIPTEN_KEEPALIVE
#else
#define EXPORT extern "C"
#endif

namespace {
Game game;
}  // namespace

EXPORT void game_restart() { game.restart(); }
EXPORT void game_restart_seeded(std::uint32_t seed) { game.restart(seed); }
EXPORT void game_move_left() { game.moveLeft(); }
EXPORT void game_move_right() { game.moveRight(); }
EXPORT void game_rotate_cw() { game.rotateClockwise(); }
EXPORT void game_soft_drop() { game.softDrop(); }
EXPORT void game_hard_drop() { game.hardDrop(); }
EXPORT void game_tick() { game.tick(); }

EXPORT int game_score() { return game.score(); }
EXPORT int game_level() { return game.level(); }
EXPORT int game_lines() { return game.lines(); }
EXPORT int game_is_game_over() { return game.isGameOver() ? 1 : 0; }
EXPORT int game_gravity_interval_ms() { return game.gravityIntervalMs(); }
EXPORT int game_last_clear_count() { return game.lastClearCount(); }

EXPORT int game_board_width() { return Game::BoardWidth; }
EXPORT int game_board_height() { return Game::BoardHeight; }

EXPORT int game_board_cell(int row, int col) {
    if (row < 0 || row >= Game::BoardHeight || col < 0 || col >= Game::BoardWidth) return 0;
    return game.board()[row][col];
}

EXPORT int game_piece_type() { return game.pieceType(); }
EXPORT int game_next_piece_type() { return game.nextPieceType(); }

EXPORT int game_piece_cell_x(int index) {
    if (index < 0 || index >= 4) return 0;
    return game.pieceCells()[index].x;
}

EXPORT int game_piece_cell_y(int index) {
    if (index < 0 || index >= 4) return 0;
    return game.pieceCells()[index].y;
}

EXPORT int game_shape_cell_x(int type, int rotation, int index) {
    if (type < 1 || type > Game::PieceTypes || index < 0 || index >= 4) return 0;
    return Game::shapeCells(type, rotation)[index].x;
}

EXPORT int game_shape_cell_y(int type, int rotation, int index) {
    if (type < 1 || type > Game::PieceTypes || index < 0 || index >= 4) return 0;
    return Game::shapeCells(type, rotation)[index].y;
}
