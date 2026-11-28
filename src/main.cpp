#include "game.hpp"

#include <GL/glut.h>

#include <algorithm>
#include <array>
#include <cstdlib>
#include <fstream>
#include <random>
#include <string>

namespace {
constexpr int WindowWidth = 500;
constexpr int WindowHeight = 600;
constexpr float Cell = 24.0f;

constexpr float BoardLeft = 30.0f;
constexpr float BoardBottom = 60.0f;
constexpr float BoardPixelWidth = Cell * Game::BoardWidth;    // 240
constexpr float BoardPixelHeight = Cell * Game::BoardHeight;  // 480
constexpr float BoardCenterX = BoardLeft + BoardPixelWidth / 2.0f;

constexpr float PanelLeft = 300.0f;
constexpr float PanelWidth = 170.0f;
constexpr float NextBoxBottom = 400.0f;
constexpr float NextBoxTop = 540.0f;

constexpr int AnimationMs = 50;
constexpr int ClearDurationMs = 400;  // line-break animation + pause
constexpr int PraiseDurationMs = 1500;
constexpr int RecordDurationMs = 2000;
const char* const HighScoreFile = "highscore.txt";

struct Color {
    float r, g, b;
};
using Palette = std::array<Color, Game::PieceTypes>;  // order: I O T S Z J L

const std::array<Palette, 4> Palettes = {{
    // Classic
    {{{0.00f, 0.90f, 0.90f}, {0.95f, 0.85f, 0.10f}, {0.65f, 0.20f, 0.85f}, {0.20f, 0.80f, 0.25f},
      {0.90f, 0.20f, 0.20f}, {0.20f, 0.35f, 0.95f}, {1.00f, 0.55f, 0.10f}}},
    // Neon
    {{{0.20f, 1.00f, 0.80f}, {1.00f, 1.00f, 0.30f}, {1.00f, 0.30f, 1.00f}, {0.40f, 1.00f, 0.30f},
      {1.00f, 0.30f, 0.50f}, {0.30f, 0.60f, 1.00f}, {1.00f, 0.70f, 0.20f}}},
    // Pastel
    {{{0.60f, 0.90f, 0.95f}, {0.98f, 0.93f, 0.60f}, {0.80f, 0.70f, 0.95f}, {0.70f, 0.92f, 0.70f},
      {0.97f, 0.65f, 0.65f}, {0.65f, 0.75f, 0.97f}, {0.98f, 0.80f, 0.60f}}},
    // Sunset
    {{{1.00f, 0.45f, 0.35f}, {1.00f, 0.75f, 0.30f}, {0.85f, 0.30f, 0.50f}, {0.95f, 0.60f, 0.40f},
      {0.75f, 0.20f, 0.30f}, {0.55f, 0.25f, 0.55f}, {1.00f, 0.85f, 0.55f}}},
}};

const std::array<const char*, 4> PraiseWords = {"BRAVO!", "NICE!", "AMAZING!", "WONDERFUL!"};

Game game;
std::mt19937 rng{std::random_device{}()};

int highScore = 0;             // best score stored on disk
bool highScoreBeaten = false;  // record already broken this game
bool gameOverHandled = false;  // high score saved for this game over
std::size_t paletteIndex = 0;

std::string praise;
int praiseUntil = 0;
int recordUntil = 0;
int clearStart = 0;
bool clearScheduled = false;

int now() { return glutGet(GLUT_ELAPSED_TIME); }

// ---------------------------------------------------------------- high score

void loadHighScore() {
    std::ifstream in(HighScoreFile);
    if (!(in >> highScore) || highScore < 0) highScore = 0;
}

void saveHighScore() {
    if (game.score() <= highScore) return;
    highScore = game.score();
    std::ofstream out(HighScoreFile);
    out << highScore << '\n';
}

// ---------------------------------------------------------------- drawing

void drawRect(float x, float y, float w, float h) {
    glBegin(GL_QUADS);
    glVertex2f(x, y);
    glVertex2f(x + w, y);
    glVertex2f(x + w, y + h);
    glVertex2f(x, y + h);
    glEnd();
}

void drawRectOutline(float x, float y, float w, float h) {
    glBegin(GL_LINE_LOOP);
    glVertex2f(x, y);
    glVertex2f(x + w, y);
    glVertex2f(x + w, y + h);
    glVertex2f(x, y + h);
    glEnd();
}

void drawBlock(float x, float y, const Color& c) {
    glColor3f(c.r, c.g, c.b);
    drawRect(x + 1.0f, y + 1.0f, Cell - 2.0f, Cell - 2.0f);
    glColor3f(c.r * 0.55f, c.g * 0.55f, c.b * 0.55f);
    drawRectOutline(x + 1.5f, y + 1.5f, Cell - 3.0f, Cell - 3.0f);
}

const Color& pieceColor(int type) { return Palettes[paletteIndex][type - 1]; }

// Board row 0 is the top, so flip y when converting to pixels.
float cellX(int col) { return BoardLeft + col * Cell; }
float cellY(int row) { return BoardBottom + (Game::BoardHeight - 1 - row) * Cell; }

int textWidth(void* font, const std::string& text) {
    int width = 0;
    for (unsigned char ch : text) width += glutBitmapWidth(font, ch);
    return width;
}

void drawText(float x, float y, const std::string& text, void* font = GLUT_BITMAP_9_BY_15) {
    glRasterPos2f(x, y);
    for (unsigned char ch : text) glutBitmapCharacter(font, ch);
}

void drawCenteredText(float cx, float y, const std::string& text, void* font) {
    drawText(cx - textWidth(font, text) / 2.0f, y, text, font);
}

void drawBanner(float y, float height, float alpha) {
    glColor4f(0.0f, 0.0f, 0.0f, alpha);
    drawRect(BoardLeft, y, BoardPixelWidth, height);
}

bool rowClearing(int row) {
    const std::vector<int>& rows = game.clearingRows();
    return std::find(rows.begin(), rows.end(), row) != rows.end();
}

// Completed rows flash white, then each block shrinks and fades away.
void drawClearingRows() {
    if (!game.isClearing()) return;
    const float p = std::min(1.0f, (now() - clearStart) / static_cast<float>(ClearDurationMs));
    const Game::Board& board = game.board();
    for (int row : game.clearingRows()) {
        for (int col = 0; col < Game::BoardWidth; ++col) {
            const Color& c = pieceColor(board[row][col]);
            const float x = cellX(col), y = cellY(row);
            if (p < 0.3f) {  // flash
                const float k = (static_cast<int>(p * 30.0f) % 2 == 0) ? 1.0f : 0.5f;
                drawBlock(x, y, {c.r + (1 - c.r) * k, c.g + (1 - c.g) * k, c.b + (1 - c.b) * k});
            } else {  // shatter: shrink toward cell center
                const float q = (p - 0.3f) / 0.7f;
                const float scale = 1.0f - q;
                const float inset = Cell * (1.0f - scale) / 2.0f;
                glColor4f(1.0f, 1.0f, 1.0f, scale);
                drawRect(x + inset, y + inset, Cell * scale, Cell * scale);
            }
        }
    }
}

void drawBoard() {
    glColor3f(0.05f, 0.06f, 0.09f);
    drawRect(BoardLeft, BoardBottom, BoardPixelWidth, BoardPixelHeight);

    glColor3f(0.12f, 0.14f, 0.19f);
    glBegin(GL_LINES);
    for (int c = 1; c < Game::BoardWidth; ++c) {
        glVertex2f(BoardLeft + c * Cell, BoardBottom);
        glVertex2f(BoardLeft + c * Cell, BoardBottom + BoardPixelHeight);
    }
    for (int r = 1; r < Game::BoardHeight; ++r) {
        glVertex2f(BoardLeft, BoardBottom + r * Cell);
        glVertex2f(BoardLeft + BoardPixelWidth, BoardBottom + r * Cell);
    }
    glEnd();

    const Game::Board& board = game.board();
    for (int row = 0; row < Game::BoardHeight; ++row) {
        for (int col = 0; col < Game::BoardWidth; ++col) {
            if (board[row][col] != 0 && !rowClearing(row)) drawBlock(cellX(col), cellY(row), pieceColor(board[row][col]));
        }
    }

    drawClearingRows();

    if (!game.isGameOver() && !game.isClearing()) {
        for (const Game::Cell& c : game.pieceCells()) {
            if (c.y >= 0) drawBlock(cellX(c.x), cellY(c.y), pieceColor(game.pieceType()));
        }
    }

    glColor3f(0.45f, 0.52f, 0.64f);
    drawRectOutline(BoardLeft - 1.0f, BoardBottom - 1.0f, BoardPixelWidth + 2.0f,
                    BoardPixelHeight + 2.0f);
}

void drawNextBox() {
    glColor3f(0.05f, 0.06f, 0.09f);
    drawRect(PanelLeft, NextBoxBottom, PanelWidth, NextBoxTop - NextBoxBottom);
    glColor3f(0.45f, 0.52f, 0.64f);
    drawRectOutline(PanelLeft, NextBoxBottom, PanelWidth, NextBoxTop - NextBoxBottom);

    glColor3f(0.88f, 0.91f, 0.96f);
    drawCenteredText(PanelLeft + PanelWidth / 2.0f, NextBoxTop - 22.0f, "NEXT",
                     GLUT_BITMAP_HELVETICA_18);

    const int type = game.nextPieceType();
    const Game::Cells cells = Game::shapeCells(type, 0);
    int minX = 4, maxX = -1, minY = 4, maxY = -1;
    for (const Game::Cell& c : cells) {
        minX = std::min(minX, c.x);
        maxX = std::max(maxX, c.x);
        minY = std::min(minY, c.y);
        maxY = std::max(maxY, c.y);
    }
    const float w = (maxX - minX + 1) * Cell;
    const float h = (maxY - minY + 1) * Cell;
    const float areaCenterY = NextBoxBottom + (NextBoxTop - 32.0f - NextBoxBottom) / 2.0f;
    const float originX = PanelLeft + (PanelWidth - w) / 2.0f;
    const float originTop = areaCenterY + h / 2.0f;
    for (const Game::Cell& c : cells) {
        drawBlock(originX + (c.x - minX) * Cell, originTop - (c.y - minY + 1) * Cell,
                  pieceColor(type));
    }
}

void drawPanel() {
    glColor3f(0.88f, 0.91f, 0.96f);
    drawText(PanelLeft, 565.0f, "TETRIS", GLUT_BITMAP_TIMES_ROMAN_24);

    drawNextBox();

    const int shownHigh = std::max(highScore, game.score());
    float y = 365.0f;
    const auto stat = [&y](const std::string& label, int value) {
        glColor3f(0.60f, 0.66f, 0.76f);
        drawText(PanelLeft, y, label);
        glColor3f(0.95f, 0.97f, 1.0f);
        drawText(PanelLeft, y - 20.0f, std::to_string(value), GLUT_BITMAP_HELVETICA_18);
        y -= 50.0f;
    };
    stat("SCORE", game.score());
    stat("HIGH SCORE", shownHigh);
    stat("LEVEL", game.level());
    stat("LINES", game.lines());

    glColor3f(0.50f, 0.56f, 0.66f);
    float cy = 150.0f;
    for (const char* line : {"Left/Right: move", "Up: rotate", "Down: hard drop",
                             "Space: soft drop", "R: restart", "Esc: quit"}) {
        drawText(PanelLeft, cy, line);
        cy -= 18.0f;
    }
}

void drawMessages() {
    const int t = now();
    const bool flash = (t / 150) % 2 == 0;

    if (t < praiseUntil && !game.isGameOver()) {
        drawBanner(330.0f, 46.0f, 0.55f);
        if (flash) glColor3f(1.0f, 0.90f, 0.20f);
        else glColor3f(1.0f, 0.45f, 0.85f);
        drawCenteredText(BoardCenterX, 345.0f, praise, GLUT_BITMAP_TIMES_ROMAN_24);
    }

    if (t < recordUntil && !game.isGameOver()) {
        drawBanner(268.0f, 38.0f, 0.55f);
        const Color& c = pieceColor(1 + (t / 150) % Game::PieceTypes);
        glColor3f(c.r, c.g, c.b);
        drawCenteredText(BoardCenterX, 281.0f, "NEW HIGH SCORE!", GLUT_BITMAP_HELVETICA_18);
    }

    if (game.isGameOver()) {
        glColor4f(0.0f, 0.0f, 0.0f, 0.65f);
        drawRect(BoardLeft, BoardBottom, BoardPixelWidth, BoardPixelHeight);
        glColor3f(1.0f, 0.35f, 0.35f);
        drawCenteredText(BoardCenterX, 340.0f, "GAME OVER", GLUT_BITMAP_TIMES_ROMAN_24);
        glColor3f(0.95f, 0.97f, 1.0f);
        drawCenteredText(BoardCenterX, 305.0f, "Score: " + std::to_string(game.score()),
                         GLUT_BITMAP_HELVETICA_18);
        glColor3f(0.70f, 0.76f, 0.86f);
        drawCenteredText(BoardCenterX, 270.0f, "Press R to restart", GLUT_BITMAP_9_BY_15);
    }
}

void display() {
    glClear(GL_COLOR_BUFFER_BIT);
    drawBoard();
    drawPanel();
    drawMessages();
    glutSwapBuffers();
}

// ---------------------------------------------------------------- game flow

void finishClearing(int);

// Reacts to whatever the last game action changed.
void afterAction(int linesBefore) {
    if (game.lines() != linesBefore && game.lastClearCount() == 4) {
        std::uniform_int_distribution<std::size_t> pick(0, PraiseWords.size() - 1);
        praise = PraiseWords[pick(rng)];
        praiseUntil = now() + PraiseDurationMs;
    }

    if (!highScoreBeaten && highScore > 0 && game.score() > highScore) {
        highScoreBeaten = true;
        paletteIndex = (paletteIndex + 1) % Palettes.size();
        recordUntil = now() + RecordDurationMs;
    }

    if (game.isGameOver() && !gameOverHandled) {
        gameOverHandled = true;
        saveHighScore();
    }

    if (game.isClearing() && !clearScheduled) {
        clearScheduled = true;
        clearStart = now();
        glutTimerFunc(ClearDurationMs, finishClearing, 0);
    }

    glutPostRedisplay();
}

template <typename Action>
void perform(Action action) {
    if (game.isGameOver()) return;
    const int linesBefore = game.lines();
    action();
    afterAction(linesBefore);
}

void finishClearing(int) {
    clearScheduled = false;
    if (!game.isClearing()) return;
    const int linesBefore = game.lines();
    game.finishClear();
    afterAction(linesBefore);
}

void restartGame() {
    saveHighScore();
    game.restart();
    clearScheduled = false;
    highScoreBeaten = false;
    gameOverHandled = false;
    praiseUntil = 0;
    recordUntil = 0;
    glutPostRedisplay();
}

void gravity(int) {
    perform([] { game.tick(); });
    glutTimerFunc(game.gravityIntervalMs(), gravity, 0);
}

void animate(int) {
    glutPostRedisplay();
    glutTimerFunc(AnimationMs, animate, 0);
}

void reshape(int width, int height) {
    glViewport(0, 0, width, height);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluOrtho2D(0.0, WindowWidth, 0.0, WindowHeight);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
}

void keyboard(unsigned char key, int, int) {
    switch (key) {
        case 27:
            saveHighScore();
            std::exit(0);
        case 'r':
        case 'R':
            restartGame();
            break;
        case ' ':
            perform([] { game.softDrop(); });
            break;
        default:
            break;
    }
}

void special(int key, int, int) {
    switch (key) {
        case GLUT_KEY_LEFT:
            perform([] { game.moveLeft(); });
            break;
        case GLUT_KEY_RIGHT:
            perform([] { game.moveRight(); });
            break;
        case GLUT_KEY_UP:
            perform([] { game.rotateClockwise(); });
            break;
        case GLUT_KEY_DOWN:
            perform([] { game.hardDrop(); });
            break;
        default:
            break;
    }
}
}  // namespace

int main(int argc, char** argv) {
    loadHighScore();
    game.setDeferredClear(true);

    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGB);
    glutInitWindowSize(WindowWidth, WindowHeight);
    glutCreateWindow("Tetris");
    glClearColor(0.08f, 0.10f, 0.14f, 1.0f);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);

    glutDisplayFunc(display);
    glutReshapeFunc(reshape);
    glutKeyboardFunc(keyboard);
    glutSpecialFunc(special);
    glutTimerFunc(game.gravityIntervalMs(), gravity, 0);
    glutTimerFunc(AnimationMs, animate, 0);
    glutMainLoop();
    return 0;
}
