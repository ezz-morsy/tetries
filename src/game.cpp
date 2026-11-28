#include "game.hpp"

#include <algorithm>
#include <numeric>

namespace {
enum PieceType { I = 1, O, T, S, Z, J, L };

// Box size each shape rotates within.
int boxSize(int type) {
    if (type == I) return 4;
    if (type == O) return 2;
    return 3;
}

// Spawn orientation of each piece, as (x, y) offsets with y pointing down.
const std::array<Game::Cells, Game::PieceTypes> BaseShapes = {{
    {{{0, 1}, {1, 1}, {2, 1}, {3, 1}}},  // I
    {{{0, 0}, {1, 0}, {0, 1}, {1, 1}}},  // O
    {{{1, 0}, {0, 1}, {1, 1}, {2, 1}}},  // T
    {{{1, 0}, {2, 0}, {0, 1}, {1, 1}}},  // S
    {{{0, 0}, {1, 0}, {1, 1}, {2, 1}}},  // Z
    {{{0, 0}, {0, 1}, {1, 1}, {2, 1}}},  // J
    {{{2, 0}, {0, 1}, {1, 1}, {2, 1}}},  // L
}};

constexpr std::array<int, 5> LineScores = {0, 40, 100, 300, 1200};
}  // namespace

Game::Game() : rng_(std::random_device{}()) { restart(); }

const Game::Board& Game::board() const { return board_; }
int Game::score() const { return score_; }
int Game::level() const { return level_; }
int Game::lines() const { return lines_; }
bool Game::isGameOver() const { return gameOver_; }
int Game::gravityIntervalMs() const { return std::max(100, 800 - 70 * level_); }
int Game::lastClearCount() const { return lastClear_; }

int Game::pieceType() const { return type_; }
int Game::pieceRotation() const { return rotation_; }
int Game::pieceX() const { return x_; }
int Game::pieceY() const { return y_; }
int Game::nextPieceType() const { return next_; }

Game::Cells Game::shapeCells(int type, int rotation) {
    Cells cells = BaseShapes[type - 1];
    const int size = boxSize(type);
    for (int r = 0; r < ((rotation % 4) + 4) % 4; ++r) {
        for (Cell& c : cells) {
            // Clockwise rotation inside the box (y points down).
            const int nx = size - 1 - c.y;
            const int ny = c.x;
            c = {nx, ny};
        }
    }
    return cells;
}

Game::Cells Game::pieceCells() const {
    Cells cells = shapeCells(type_, rotation_);
    for (Cell& c : cells) {
        c.x += x_;
        c.y += y_;
    }
    return cells;
}

bool Game::fits(int rotation, int x, int y) const {
    for (const Cell& c : shapeCells(type_, rotation)) {
        const int bx = x + c.x;
        const int by = y + c.y;
        if (bx < 0 || bx >= BoardWidth || by >= BoardHeight) return false;
        if (by >= 0 && board_[by][bx] != 0) return false;  // above the board is free
    }
    return true;
}

int Game::drawFromBag() {
    if (bagIndex_ >= PieceTypes) {
        std::iota(bag_.begin(), bag_.end(), 1);
        std::shuffle(bag_.begin(), bag_.end(), rng_);
        bagIndex_ = 0;
    }
    return bag_[bagIndex_++];
}

void Game::spawn() {
    type_ = next_;
    next_ = drawFromBag();
    rotation_ = 0;
    x_ = (BoardWidth - boxSize(type_)) / 2;
    y_ = 0;
    if (!fits(rotation_, x_, y_)) gameOver_ = true;
}

int Game::clearLines() {
    int cleared = 0;
    int write = BoardHeight - 1;
    for (int read = BoardHeight - 1; read >= 0; --read) {
        const bool full = std::all_of(board_[read].begin(), board_[read].end(),
                                      [](int v) { return v != 0; });
        if (full) {
            ++cleared;
            continue;
        }
        if (write != read) board_[write] = board_[read];
        --write;
    }
    for (; write >= 0; --write) board_[write] = {};
    return cleared;
}

void Game::lockPiece() {
    for (const Cell& c : pieceCells()) {
        if (c.y < 0) {
            gameOver_ = true;  // locked above the visible board
            continue;
        }
        board_[c.y][c.x] = type_;
    }

    lastClear_ = clearLines();
    score_ += LineScores[lastClear_] * (level_ + 1);
    lines_ += lastClear_;
    level_ = lines_ / 10;

    if (!gameOver_) spawn();
}

void Game::moveLeft() {
    if (!gameOver_ && fits(rotation_, x_ - 1, y_)) --x_;
}

void Game::moveRight() {
    if (!gameOver_ && fits(rotation_, x_ + 1, y_)) ++x_;
}

void Game::rotateClockwise() {
    const int next = (rotation_ + 1) % 4;
    if (!gameOver_ && fits(next, x_, y_)) rotation_ = next;
}

void Game::softDrop() {
    if (gameOver_) return;
    if (fits(rotation_, x_, y_ + 1)) {
        ++y_;
        score_ += 1;
    } else {
        lockPiece();
    }
}

void Game::hardDrop() {
    if (gameOver_) return;
    int distance = 0;
    while (fits(rotation_, x_, y_ + 1)) {
        ++y_;
        ++distance;
    }
    score_ += 2 * distance;
    lockPiece();
}

void Game::tick() {
    if (gameOver_) return;
    if (fits(rotation_, x_, y_ + 1)) {
        ++y_;
    } else {
        lockPiece();
    }
}

void Game::restart() {
    board_ = {};
    score_ = 0;
    level_ = 0;
    lines_ = 0;
    lastClear_ = 0;
    gameOver_ = false;
    bagIndex_ = PieceTypes;  // fresh bag
    next_ = drawFromBag();
    spawn();
}
