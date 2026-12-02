(() => {
  const WINDOW_WIDTH = 500;
  const WINDOW_HEIGHT = 600;
  const CELL = 24;

  const BOARD_LEFT = 30;
  const BOARD_TOP = 60;
  const BOARD_WIDTH = 10;
  const BOARD_HEIGHT = 20;
  const BOARD_PIXEL_WIDTH = CELL * BOARD_WIDTH;   // 240
  const BOARD_PIXEL_HEIGHT = CELL * BOARD_HEIGHT; // 480
  const BOARD_CENTER_X = BOARD_LEFT + BOARD_PIXEL_WIDTH / 2;

  const PANEL_LEFT = 300;
  const PANEL_WIDTH = 170;
  const NEXT_BOX_TOP = 60;
  const NEXT_BOX_BOTTOM = 200;

  const PRAISE_DURATION_MS = 1500;
  const RECORD_DURATION_MS = 2000;
  const HIGH_SCORE_KEY = "tetris_high_score";

  // Palettes in piece order: I, O, T, S, Z, J, L
  const PALETTES = [
    // Classic
    [
      [0.00, 0.90, 0.90], [0.95, 0.85, 0.10], [0.65, 0.20, 0.85], [0.20, 0.80, 0.25],
      [0.90, 0.20, 0.20], [0.20, 0.35, 0.95], [1.00, 0.55, 0.10],
    ],
    // Neon
    [
      [0.20, 1.00, 0.80], [1.00, 1.00, 0.30], [1.00, 0.30, 1.00], [0.40, 1.00, 0.30],
      [1.00, 0.30, 0.50], [0.30, 0.60, 1.00], [1.00, 0.70, 0.20],
    ],
    // Pastel
    [
      [0.60, 0.90, 0.95], [0.98, 0.93, 0.60], [0.80, 0.70, 0.95], [0.70, 0.92, 0.70],
      [0.97, 0.65, 0.65], [0.65, 0.75, 0.97], [0.98, 0.80, 0.60],
    ],
    // Sunset
    [
      [1.00, 0.45, 0.35], [1.00, 0.75, 0.30], [0.85, 0.30, 0.50], [0.95, 0.60, 0.40],
      [0.75, 0.20, 0.30], [0.55, 0.25, 0.55], [1.00, 0.85, 0.55],
    ],
  ];

  const PRAISE_WORDS = ["BRAVO!", "NICE!", "AMAZING!", "WONDERFUL!"];

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("status");

  let mod = null;
  let highScore = 0;
  let highScoreBeaten = false;
  let gameOverHandled = false;
  let paletteIndex = 0;
  let praise = "";
  let praiseUntil = 0;
  let recordUntil = 0;
  let gravityTimerId = null;
  let nextGravityAt = 0;
  let inRoom = false;
  let canPlay = true;
  const restartButton = document.querySelector('[data-action="restart"]');

  function rgb(color, scale = 1) {
    const r = Math.round(color[0] * scale * 255);
    const g = Math.round(color[1] * scale * 255);
    const b = Math.round(color[2] * scale * 255);
    return `rgb(${r}, ${g}, ${b})`;
  }

  function pieceColor(type) {
    return PALETTES[paletteIndex][type - 1];
  }

  function configureCanvasDpr() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = WINDOW_WIDTH * dpr;
    canvas.height = WINDOW_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function loadHighScore() {
    try {
      const raw = window.localStorage.getItem(HIGH_SCORE_KEY);
      const parsed = raw === null ? 0 : Number.parseInt(raw, 10);
      highScore = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      highScore = 0;
    }
  }

  function saveHighScore() {
    if (!mod) return;
    const score = mod._game_score();
    if (score <= highScore) return;
    highScore = score;
    try {
      window.localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
    } catch {
      // Ignore storage failures (private browsing / restricted storage).
    }
  }

  function drawBlock(x, y, color) {
    ctx.fillStyle = rgb(color, 1);
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    ctx.strokeStyle = rgb(color, 0.55);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
  }

  function drawBoard() {
    ctx.fillStyle = "rgb(13, 15, 23)";
    ctx.fillRect(BOARD_LEFT, BOARD_TOP, BOARD_PIXEL_WIDTH, BOARD_PIXEL_HEIGHT);

    ctx.strokeStyle = "rgb(31, 36, 48)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < BOARD_WIDTH; c++) {
      const x = BOARD_LEFT + c * CELL + 0.5;
      ctx.moveTo(x, BOARD_TOP);
      ctx.lineTo(x, BOARD_TOP + BOARD_PIXEL_HEIGHT);
    }
    for (let r = 1; r < BOARD_HEIGHT; r++) {
      const y = BOARD_TOP + r * CELL + 0.5;
      ctx.moveTo(BOARD_LEFT, y);
      ctx.lineTo(BOARD_LEFT + BOARD_PIXEL_WIDTH, y);
    }
    ctx.stroke();

    for (let row = 0; row < BOARD_HEIGHT; row++) {
      for (let col = 0; col < BOARD_WIDTH; col++) {
        const cell = mod._game_board_cell(row, col);
        if (cell !== 0) {
          drawBlock(BOARD_LEFT + col * CELL, BOARD_TOP + row * CELL, pieceColor(cell));
        }
      }
    }

    if (!mod._game_is_game_over()) {
      const activeType = mod._game_piece_type();
      const color = pieceColor(activeType);
      for (let i = 0; i < 4; i++) {
        const x = mod._game_piece_cell_x(i);
        const y = mod._game_piece_cell_y(i);
        if (y >= 0) {
          drawBlock(BOARD_LEFT + x * CELL, BOARD_TOP + y * CELL, color);
        }
      }
    }

    ctx.strokeStyle = "rgb(115, 133, 163)";
    ctx.lineWidth = 1;
    ctx.strokeRect(
      BOARD_LEFT - 0.5,
      BOARD_TOP - 0.5,
      BOARD_PIXEL_WIDTH + 1,
      BOARD_PIXEL_HEIGHT + 1
    );
  }

  function drawNextBox() {
    const boxH = NEXT_BOX_BOTTOM - NEXT_BOX_TOP;
    ctx.fillStyle = "rgb(13, 15, 23)";
    ctx.fillRect(PANEL_LEFT, NEXT_BOX_TOP, PANEL_WIDTH, boxH);
    ctx.strokeStyle = "rgb(115, 133, 163)";
    ctx.lineWidth = 1;
    ctx.strokeRect(PANEL_LEFT + 0.5, NEXT_BOX_TOP + 0.5, PANEL_WIDTH - 1, boxH - 1);

    ctx.fillStyle = "rgb(224, 232, 245)";
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("NEXT", PANEL_LEFT + PANEL_WIDTH / 2, NEXT_BOX_TOP + 24);

    const nextType = mod._game_next_piece_type();
    const cells = [];
    let minX = 4;
    let maxX = -1;
    let minY = 4;
    let maxY = -1;
    for (let i = 0; i < 4; i++) {
      const cx = mod._game_shape_cell_x(nextType, 0, i);
      const cy = mod._game_shape_cell_y(nextType, 0, i);
      cells.push({ x: cx, y: cy });
      minX = Math.min(minX, cx);
      maxX = Math.max(maxX, cx);
      minY = Math.min(minY, cy);
      maxY = Math.max(maxY, cy);
    }

    const w = (maxX - minX + 1) * CELL;
    const h = (maxY - minY + 1) * CELL;
    const areaCenterY = NEXT_BOX_TOP + 32 + (NEXT_BOX_BOTTOM - (NEXT_BOX_TOP + 32)) / 2;
    const originX = PANEL_LEFT + (PANEL_WIDTH - w) / 2;
    const originTop = areaCenterY - h / 2;
    const color = pieceColor(nextType);

    for (const c of cells) {
      drawBlock(originX + (c.x - minX) * CELL, originTop + (c.y - minY) * CELL, color);
    }
  }

  function drawPanel() {
    ctx.fillStyle = "rgb(224, 232, 245)";
    ctx.font = "bold 24px Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("TETRIS", PANEL_LEFT, 38);

    drawNextBox();

    const score = mod._game_score();
    const shownHigh = Math.max(highScore, score);
    const stats = [
      ["SCORE", score],
      ["HIGH SCORE", shownHigh],
      ["LEVEL", mod._game_level()],
      ["LINES", mod._game_lines()],
    ];

    let y = 235;
    for (const [label, value] of stats) {
      ctx.fillStyle = "rgb(153, 168, 194)";
      ctx.font = "13px monospace";
      ctx.textAlign = "left";
      ctx.fillText(label, PANEL_LEFT, y);

      ctx.fillStyle = "rgb(242, 247, 255)";
      ctx.font = "bold 18px system-ui, sans-serif";
      ctx.fillText(String(value), PANEL_LEFT, y + 21);
      y += 50;
    }

    ctx.fillStyle = "rgb(128, 143, 168)";
    ctx.font = "13px monospace";
    let cy = 450;
    const legend = [
      "Left/Right: move",
      "Up: rotate",
      "Down: hard drop",
      "Space: soft drop",
      inRoom ? "Survival round" : "R: restart",
    ];
    for (const line of legend) {
      ctx.fillText(line, PANEL_LEFT, cy);
      cy += 18;
    }
  }

  function drawMessages(now) {
    const flash = Math.floor(now / 150) % 2 === 0;
    const isOver = mod._game_is_game_over() !== 0;

    if (now < praiseUntil && !isOver) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      ctx.fillRect(BOARD_LEFT, 224, BOARD_PIXEL_WIDTH, 46);
      ctx.fillStyle = flash ? "rgb(255, 230, 51)" : "rgb(255, 115, 217)";
      ctx.font = "bold 24px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(praise, BOARD_CENTER_X, 247);
    }

    if (now < recordUntil && !isOver) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      ctx.fillRect(BOARD_LEFT, 294, BOARD_PIXEL_WIDTH, 38);
      const color = pieceColor(1 + (Math.floor(now / 150) % 7));
      ctx.fillStyle = rgb(color, 1);
      ctx.font = "bold 17px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("NEW HIGH SCORE!", BOARD_CENTER_X, 313);
    }

    if (isOver) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
      ctx.fillRect(BOARD_LEFT, BOARD_TOP, BOARD_PIXEL_WIDTH, BOARD_PIXEL_HEIGHT);

      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";

      ctx.fillStyle = "rgb(255, 89, 89)";
      ctx.font = "bold 24px Georgia, serif";
      ctx.fillText("GAME OVER", BOARD_CENTER_X, 260);

      ctx.fillStyle = "rgb(242, 247, 255)";
      ctx.font = "bold 18px system-ui, sans-serif";
      ctx.fillText(`Score: ${mod._game_score()}`, BOARD_CENTER_X, 295);

      ctx.fillStyle = "rgb(179, 194, 219)";
      ctx.font = "14px monospace";
      ctx.fillText(inRoom ? "Round ended for you" : "Press R to restart", BOARD_CENTER_X, 330);
    }
  }

  function render() {
    if (!mod) return;
    ctx.fillStyle = "rgb(20, 26, 36)";
    ctx.fillRect(0, 0, WINDOW_WIDTH, WINDOW_HEIGHT);
    drawBoard();
    drawPanel();
    drawMessages(performance.now());
  }

  function afterAction(linesBefore) {
    const now = performance.now();
    if (mod._game_lines() !== linesBefore && mod._game_last_clear_count() === 4) {
      praise = PRAISE_WORDS[Math.floor(Math.random() * PRAISE_WORDS.length)];
      praiseUntil = now + PRAISE_DURATION_MS;
    }

    if (!highScoreBeaten && highScore > 0 && mod._game_score() > highScore) {
      highScoreBeaten = true;
      paletteIndex = (paletteIndex + 1) % PALETTES.length;
      recordUntil = now + RECORD_DURATION_MS;
    }

    if (mod._game_is_game_over() && !gameOverHandled) {
      gameOverHandled = true;
      saveHighScore();
      if (inRoom) window.survival.finish();
    }

    render();
  }

  function perform(fn) {
    if (!mod || !canPlay || mod._game_is_game_over()) return;
    const linesBefore = mod._game_lines();
    fn();
    afterAction(linesBefore);
  }

  function scheduleGravity() {
    if (gravityTimerId !== null) {
      window.clearTimeout(gravityTimerId);
    }
    if (!mod || !canPlay || mod._game_is_game_over()) return;
    if (nextGravityAt === 0) nextGravityAt = performance.now() + mod._game_gravity_interval_ms();
    gravityTimerId = window.setTimeout(() => {
      const now = performance.now();
      while (now >= nextGravityAt && canPlay && !mod._game_is_game_over()) {
        perform(() => mod._game_tick());
        const interval = mod._game_gravity_interval_ms();
        nextGravityAt = inRoom ? nextGravityAt + interval : now + interval;
      }
      scheduleGravity();
    }, Math.max(0, nextGravityAt - performance.now()));
  }

  function restartGame(seed, elapsedMs = 0) {
    if (!mod) return;
    saveHighScore();
    if (seed === undefined) mod._game_restart();
    else mod._game_restart_seeded(seed);
    highScoreBeaten = false;
    gameOverHandled = false;
    praiseUntil = 0;
    recordUntil = 0;
    nextGravityAt = seed === undefined ? 0 : performance.now() + mod._game_gravity_interval_ms() - elapsedMs;
    scheduleGravity();
    render();
  }

  function handleAction(action) {
    switch (action) {
      case "left":
        perform(() => mod._game_move_left());
        break;
      case "right":
        perform(() => mod._game_move_right());
        break;
      case "rotate":
        perform(() => mod._game_rotate_cw());
        break;
      case "soft":
        perform(() => mod._game_soft_drop());
        break;
      case "hard":
        perform(() => mod._game_hard_drop());
        break;
      case "restart":
        if (!inRoom) restartGame();
        break;
      default:
        break;
    }
  }

  function bindInputs() {
    window.addEventListener("keydown", (e) => {
      if (e.defaultPrevented || e.target.closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.code === "Space" && e.target.closest?.("button, a")) return;
      switch (e.code) {
        case "ArrowLeft":
          e.preventDefault();
          handleAction("left");
          break;
        case "ArrowRight":
          e.preventDefault();
          handleAction("right");
          break;
        case "ArrowUp":
          e.preventDefault();
          handleAction("rotate");
          break;
        case "ArrowDown":
          e.preventDefault();
          handleAction("hard");
          break;
        case "Space":
          e.preventDefault();
          handleAction("soft");
          break;
        case "KeyR":
          handleAction("restart");
          break;
        default:
          break;
      }
    });

    for (const btn of document.querySelectorAll("[data-action]")) {
      btn.addEventListener("click", () => {
        handleAction(btn.dataset.action);
      });
    }

    window.addEventListener("beforeunload", saveHighScore);
  }

  function animationLoop() {
    render();
    window.requestAnimationFrame(animationLoop);
  }

  async function init() {
    configureCanvasDpr();
    loadHighScore();
    window.addEventListener("resize", () => {
      configureCanvasDpr();
      render();
    });

    if (typeof createTetrisModule !== "function") {
      statusEl.textContent = "Failed to load tetris.js WebAssembly loader.";
      statusEl.classList.add("error");
      return;
    }

    try {
      mod = await createTetrisModule();
      statusEl.classList.add("hidden");
      bindInputs();
      window.survival.ready({
        start(seed, elapsedMs) {
          inRoom = true;
          canPlay = true;
          restartButton.disabled = true;
          restartGame(seed, elapsedMs);
          canvas.focus({ preventScroll: true });
        },
        stop() {
          inRoom = true;
          canPlay = false;
          restartButton.disabled = true;
          window.clearTimeout(gravityTimerId);
        },
        solo() {
          inRoom = false;
          canPlay = true;
          restartButton.disabled = false;
          restartGame();
        },
      });
      scheduleGravity();
      window.requestAnimationFrame(animationLoop);
    } catch (err) {
      statusEl.textContent = `Failed to initialize WebAssembly: ${err && err.message ? err.message : String(err)}`;
      statusEl.classList.add("error");
    }
  }

  init();
})();
