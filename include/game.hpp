#pragma once

#include <array>
#include <cstdint>
#include <random>
#include <vector>

// Shared contract: the game model owns rules and state; the GLUT frontend reads
// this state and sends player actions through the methods below.
//
// Coordinates: x = column (0 = left), y = row (0 = top). Board cells hold 0 for
// empty or a piece type 1-7 (I, O, T, S, Z, J, L).
class Game {
public:
    static constexpr int BoardWidth = 10;
    static constexpr int BoardHeight = 20;
    static constexpr int PieceTypes = 7;

    using Board = std::array<std::array<int, BoardWidth>, BoardHeight>;

    struct Cell {
        int x;
        int y;
    };
    using Cells = std::array<Cell, 4>;

    Game();

    // State
    const Board& board() const;
    int score() const;
    int level() const;
    int lines() const;
    bool isGameOver() const;
    int gravityIntervalMs() const;
    int lastClearCount() const;  // lines cleared by the most recent lock

    // Active / next piece
    int pieceType() const;
    int pieceRotation() const;
    int pieceX() const;
    int pieceY() const;
    Cells pieceCells() const;  // absolute board coordinates
    int nextPieceType() const;
    static Cells shapeCells(int type, int rotation);  // offsets within the piece box

    // Line-clear animation support (opt-in). When enabled, a lock that completes
    // rows pauses the game: the rows stay on the board and are listed by
    // clearingRows() until the frontend calls finishClear().
    void setDeferredClear(bool enabled);
    bool isClearing() const;
    const std::vector<int>& clearingRows() const;
    void finishClear();

    // Actions
    void moveLeft();
    void moveRight();
    void rotateClockwise();
    void softDrop();
    void hardDrop();
    void tick();
    void restart();
    void restart(std::uint32_t seed);

private:
    bool fits(int rotation, int x, int y) const;
    int drawFromBag();
    void spawn();
    void lockPiece();
    int clearLines();
    void applyClear();

    Board board_{};
    int score_ = 0;
    int level_ = 0;
    int lines_ = 0;
    int lastClear_ = 0;
    bool gameOver_ = false;
    bool deferClear_ = false;
    std::vector<int> clearing_;

    int type_ = 1;
    int rotation_ = 0;
    int x_ = 0;
    int y_ = 0;
    int next_ = 1;

    std::array<int, PieceTypes> bag_{};
    int bagIndex_ = PieceTypes;
    std::mt19937 rng_;
};
