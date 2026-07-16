/* ============================================================
   NEON COIL — Snake Arcade
   Vanilla JavaScript game logic.

   The code is split into small, named functions so it's easy to
   follow even if you're new to game programming. Read it top to
   bottom the first time — each section builds on the last.
   ============================================================ */

(function () {
  "use strict";

  /* ----------------------------------------------------------
     1. CONSTANTS & STATE
     A single "state" object holds everything that changes while
     the game runs, so we never have to hunt for scattered
     variables.
     ---------------------------------------------------------- */
  const GRID_SIZE = 20; // the board is always 20 x 20 cells

  const DIFFICULTY_SETTINGS = {
    easy:    { label: "Easy",    movesPerSecond: 6  },
    normal:  { label: "Normal",  movesPerSecond: 9  },
    hard:    { label: "Hard",    movesPerSecond: 13 },
    extreme: { label: "Extreme", movesPerSecond: 18 }
  };

  const DIRECTIONS = {
    up:    { x: 0,  y: -1 },
    down:  { x: 0,  y: 1  },
    left:  { x: -1, y: 0  },
    right: { x: 1,  y: 0  }
  };

  const STORAGE_KEY_HIGHSCORE = "neonCoil.highScore";
  const STORAGE_KEY_THEME = "neonCoil.theme";
  const STORAGE_KEY_MUTED = "neonCoil.muted";

  const state = {
    snake: [],            // array of {x, y} cells, index 0 = head
    direction: DIRECTIONS.right,
    nextDirection: DIRECTIONS.right,
    food: { x: 10, y: 10 },
    score: 0,
    highScore: 0,
    difficulty: "normal",
    status: "idle",        // idle | countdown | playing | paused | gameover
    lastStepTime: 0,
    stepIntervalMs: 1000 / DIFFICULTY_SETTINGS.normal.movesPerSecond,
    startedAtMs: 0,
    elapsedMsAtPause: 0,
    muted: false,
    particles: []          // little sparks when food is eaten
  };

  /* ----------------------------------------------------------
     2. DOM REFERENCES
     Grabbing every element we need once, up front.
     ---------------------------------------------------------- */
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const screenWrap = document.getElementById("screenWrap");

  const scoreValueEl = document.getElementById("scoreValue");
  const highScoreValueEl = document.getElementById("highScoreValue");
  const difficultyValueEl = document.getElementById("difficultyValue");
  const timerValueEl = document.getElementById("timerValue");

  const difficultySelect = document.getElementById("difficultySelect");
  const pauseBtn = document.getElementById("pauseBtn");
  const muteBtn = document.getElementById("muteBtn");
  const themeBtn = document.getElementById("themeBtn");
  const fullscreenBtn = document.getElementById("fullscreenBtn");

  const startOverlay = document.getElementById("startOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const countdownOverlay = document.getElementById("countdownOverlay");
  const countdownNumberEl = document.getElementById("countdownNumber");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const finalScoreText = document.getElementById("finalScoreText");
  const newRecordText = document.getElementById("newRecordText");

  const startBtn = document.getElementById("startBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartBtn = document.getElementById("restartBtn");

  const dpadButtons = document.querySelectorAll(".dpad-btn[data-dir]");

  /* ----------------------------------------------------------
     3. AUDIO (tiny synthesized beeps — no external files needed)
     ---------------------------------------------------------- */
  let audioCtx = null;

  function getAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
    return audioCtx;
  }

  function playTone(frequency, durationMs, type) {
    if (state.muted) return;
    const ac = getAudioContext();
    if (!ac) return; // gracefully do nothing if Web Audio isn't supported

    const oscillator = ac.createOscillator();
    const gainNode = ac.createGain();
    oscillator.type = type || "square";
    oscillator.frequency.value = frequency;
    gainNode.gain.value = 0.06;
    oscillator.connect(gainNode);
    gainNode.connect(ac.destination);
    oscillator.start();
    gainNode.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + durationMs / 1000);
    oscillator.stop(ac.currentTime + durationMs / 1000);
  }

  const sounds = {
    eat: () => playTone(660, 90, "square"),
    turn: () => playTone(220, 40, "triangle"),
    gameOver: () => { playTone(180, 250, "sawtooth"); },
    countdown: () => playTone(440, 120, "sine"),
    go: () => playTone(880, 180, "sine")
  };

  /* ----------------------------------------------------------
     4. CANVAS SIZING
     Keeps the board crisp on any screen size / pixel density.
     ---------------------------------------------------------- */
  let cellSize = 20;

  function resizeCanvas() {
    const rect = screenWrap.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const size = Math.floor(Math.min(rect.width, rect.height));

    canvas.style.width = size + "px";
    canvas.style.height = size + "px";
    canvas.width = Math.floor(size * dpr);
    canvas.height = Math.floor(size * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cellSize = size / GRID_SIZE;

    drawFrame(); // redraw immediately so resizing never shows a blank board
  }

  /* ----------------------------------------------------------
     5. GAME SETUP
     ---------------------------------------------------------- */
  function initializeGame() {
    loadHighScore();
    loadPreferences();
    createBoard();
    updateScore(0);
    difficultySelect.value = state.difficulty;
    changeDifficulty(state.difficulty);
    resizeCanvas();
    drawFrame();
  }

  function createBoard() {
    // Start with a 3-cell snake in the middle, heading right.
    const startX = Math.floor(GRID_SIZE / 2) - 1;
    const startY = Math.floor(GRID_SIZE / 2);
    state.snake = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY }
    ];
    state.direction = DIRECTIONS.right;
    state.nextDirection = DIRECTIONS.right;
    state.particles = [];
    spawnFood();
  }

  /* ----------------------------------------------------------
     6. FOOD
     ---------------------------------------------------------- */
  function spawnFood() {
    let candidate;
    do {
      candidate = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
    } while (isSnakeCell(candidate.x, candidate.y));
    state.food = candidate;
  }

  function isSnakeCell(x, y) {
    return state.snake.some((segment) => segment.x === x && segment.y === y);
  }

  /* ----------------------------------------------------------
     7. INPUT — keyboard, touch d-pad, and swipe gestures
     ---------------------------------------------------------- */
  function changeDirection(newDirectionKey) {
    const newDirection = DIRECTIONS[newDirectionKey];
    if (!newDirection) return;

    // Prevent the snake from reversing directly into itself.
    const isOpposite =
      newDirection.x === -state.direction.x &&
      newDirection.y === -state.direction.y;

    if (!isOpposite) {
      state.nextDirection = newDirection;
      if (state.status === "playing") sounds.turn();
    }
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();
    const keyMap = {
      arrowup: "up", w: "up",
      arrowdown: "down", s: "down",
      arrowleft: "left", a: "left",
      arrowright: "right", d: "right"
    };

    if (keyMap[key]) {
      event.preventDefault();
      if (state.status === "idle") beginCountdown();
      changeDirection(keyMap[key]);
    } else if (key === " ") {
      event.preventDefault();
      togglePause();
    }
  }

  function setupDpadControls() {
    dpadButtons.forEach((button) => {
      const dir = button.dataset.dir;

      const press = (event) => {
        event.preventDefault();
        button.classList.add("pressed");
        if (state.status === "idle") beginCountdown();
        changeDirection(dir);
      };
      const release = () => button.classList.remove("pressed");

      button.addEventListener("touchstart", press, { passive: false });
      button.addEventListener("touchend", release);
      button.addEventListener("mousedown", press);
      button.addEventListener("mouseup", release);
      button.addEventListener("mouseleave", release);
    });
  }

  function setupSwipeControls() {
    let touchStartX = 0;
    let touchStartY = 0;

    screenWrap.addEventListener("touchstart", (event) => {
      const touch = event.changedTouches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
    }, { passive: true });

    screenWrap.addEventListener("touchend", (event) => {
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;

      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return; // ignore taps

      if (state.status === "idle") beginCountdown();

      if (Math.abs(dx) > Math.abs(dy)) {
        changeDirection(dx > 0 ? "right" : "left");
      } else {
        changeDirection(dy > 0 ? "down" : "up");
      }
    }, { passive: true });
  }

  /* ----------------------------------------------------------
     8. MOVEMENT & COLLISION
     ---------------------------------------------------------- */
  function moveSnake() {
    state.direction = state.nextDirection;
    const head = state.snake[0];
    const newHead = {
      x: head.x + state.direction.x,
      y: head.y + state.direction.y
    };

    if (checkCollision(newHead)) {
      endGame();
      return;
    }

    state.snake.unshift(newHead);

    const ateFood = newHead.x === state.food.x && newHead.y === state.food.y;
    if (ateFood) {
      updateScore(state.score + 10);
      sounds.eat();
      spawnParticles(state.food.x, state.food.y);
      spawnFood();
    } else {
      state.snake.pop(); // move forward: drop the tail unless we just grew
    }
  }

  function checkCollision(cell) {
    const hitWall = cell.x < 0 || cell.x >= GRID_SIZE || cell.y < 0 || cell.y >= GRID_SIZE;
    const hitSelf = isSnakeCell(cell.x, cell.y);
    return hitWall || hitSelf;
  }

  /* ----------------------------------------------------------
     9. SCORE, DIFFICULTY, TIMER
     ---------------------------------------------------------- */
  function updateScore(newScore) {
    state.score = newScore;
    scoreValueEl.textContent = String(state.score);
  }

  function loadHighScore() {
    const saved = Number(localStorage.getItem(STORAGE_KEY_HIGHSCORE) || 0);
    state.highScore = Number.isFinite(saved) ? saved : 0;
    highScoreValueEl.textContent = String(state.highScore);
  }

  function maybeSaveHighScore() {
    if (state.score > state.highScore) {
      state.highScore = state.score;
      localStorage.setItem(STORAGE_KEY_HIGHSCORE, String(state.highScore));
      highScoreValueEl.textContent = String(state.highScore);
      return true;
    }
    return false;
  }

  function changeDifficulty(difficultyKey) {
    const setting = DIFFICULTY_SETTINGS[difficultyKey] || DIFFICULTY_SETTINGS.normal;
    state.difficulty = difficultyKey;
    state.stepIntervalMs = 1000 / setting.movesPerSecond;
    difficultyValueEl.textContent = setting.label;
  }

  function formatTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return minutes + ":" + seconds;
  }

  function updateTimerDisplay() {
    if (state.status !== "playing") return;
    const elapsed = state.elapsedMsAtPause + (performance.now() - state.startedAtMs);
    timerValueEl.textContent = formatTime(elapsed);
  }

  /* ----------------------------------------------------------
     10. PARTICLES (food-eaten sparkle — purely decorative)
     ---------------------------------------------------------- */
  function spawnParticles(gridX, gridY) {
    const centerX = (gridX + 0.5) * cellSize;
    const centerY = (gridY + 0.5) * cellSize;
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * 2 * i) / 10;
      state.particles.push({
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * 1.6,
        vy: Math.sin(angle) * 1.6,
        life: 1
      });
    }
  }

  function updateParticles() {
    state.particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.05;
    });
    state.particles = state.particles.filter((p) => p.life > 0);
  }

  /* ----------------------------------------------------------
     11. DRAWING
     ---------------------------------------------------------- */
  function drawFrame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();
    drawFood();
    drawSnake();
    drawParticles();
  }

  function drawGrid() {
    const styles = getComputedStyle(document.body);
    ctx.fillStyle = styles.getPropertyValue("--screen-bg").trim() || "#0a0b16";
    ctx.fillRect(0, 0, GRID_SIZE * cellSize, GRID_SIZE * cellSize);

    ctx.strokeStyle = styles.getPropertyValue("--grid-line").trim() || "#161834";
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID_SIZE; i++) {
      const pos = Math.round(i * cellSize) + 0.5;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, GRID_SIZE * cellSize);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(GRID_SIZE * cellSize, pos);
      ctx.stroke();
    }
  }

  function drawSnake() {
    state.snake.forEach((segment, index) => {
      const isHead = index === 0;
      const x = segment.x * cellSize;
      const y = segment.y * cellSize;
      const pad = 2;

      ctx.fillStyle = isHead ? "#7ee8e0" : "#4ecdc4";
      ctx.shadowColor = "rgba(78, 205, 196, 0.6)";
      ctx.shadowBlur = isHead ? 10 : 4;
      roundRect(ctx, x + pad, y + pad, cellSize - pad * 2, cellSize - pad * 2, 5);
      ctx.fill();
    });
    ctx.shadowBlur = 0;
  }

  function drawFood() {
    const x = state.food.x * cellSize + cellSize / 2;
    const y = state.food.y * cellSize + cellSize / 2;
    const radius = cellSize / 2 - 3;

    const pulse = 1 + 0.08 * Math.sin(performance.now() / 180);

    ctx.save();
    ctx.shadowColor = "rgba(255, 184, 77, 0.85)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffb84d";
    ctx.beginPath();
    ctx.arc(x, y, radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawParticles() {
    state.particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = "#ffb84d";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function roundRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  /* ----------------------------------------------------------
     12. GAME LOOP
     A single requestAnimationFrame loop drives everything so
     motion stays smooth regardless of the step speed.
     ---------------------------------------------------------- */
  function gameLoop(timestamp) {
    if (state.status === "playing") {
      if (timestamp - state.lastStepTime >= state.stepIntervalMs) {
        state.lastStepTime = timestamp;
        moveSnake();
      }
      updateParticles();
      updateTimerDisplay();
      drawFrame();
    } else if (state.particles.length > 0) {
      updateParticles();
      drawFrame();
    } else if (state.status === "idle") {
      drawFood(); // keep the pulsing food subtly alive behind the start card
    }
    requestAnimationFrame(gameLoop);
  }

  /* ----------------------------------------------------------
     13. GAME FLOW — start, pause, resume, restart, game over
     ---------------------------------------------------------- */
  function beginCountdown() {
    if (state.status === "countdown" || state.status === "playing") return;
    state.status = "countdown";
    hideAllOverlays();
    countdownOverlay.hidden = false;

    let count = 3;
    countdownNumberEl.textContent = String(count);
    sounds.countdown();

    const tick = () => {
      count -= 1;
      if (count > 0) {
        countdownNumberEl.textContent = String(count);
        countdownNumberEl.style.animation = "none";
        void countdownNumberEl.offsetWidth; // restart the pop animation
        countdownNumberEl.style.animation = "";
        sounds.countdown();
        setTimeout(tick, 700);
      } else {
        countdownOverlay.hidden = true;
        startPlaying();
      }
    };
    setTimeout(tick, 700);
  }

  function startPlaying() {
    state.status = "playing";
    state.lastStepTime = performance.now();
    state.startedAtMs = performance.now();
    sounds.go();
    hideAllOverlays();
  }

  function togglePause() {
    if (state.status === "playing") {
      state.status = "paused";
      state.elapsedMsAtPause += performance.now() - state.startedAtMs;
      pauseOverlay.hidden = false;
      pauseBtn.textContent = "▶";
    } else if (state.status === "paused") {
      state.status = "playing";
      state.startedAtMs = performance.now();
      state.lastStepTime = performance.now();
      pauseOverlay.hidden = true;
      pauseBtn.textContent = "⏸";
    }
  }

  function endGame() {
    state.status = "gameover";
    sounds.gameOver();
    const isNewRecord = maybeSaveHighScore();
    finalScoreText.textContent = "You scored " + state.score;
    newRecordText.hidden = !isNewRecord;
    gameOverOverlay.hidden = false;

    if (navigator.vibrate) {
      navigator.vibrate(180); // gracefully does nothing where unsupported
    }
  }

  function restartGame() {
    createBoard();
    updateScore(0);
    state.elapsedMsAtPause = 0;
    timerValueEl.textContent = "00:00";
    hideAllOverlays();
    state.status = "idle";
    beginCountdown();
  }

  function hideAllOverlays() {
    startOverlay.hidden = true;
    pauseOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    // countdownOverlay is managed separately by beginCountdown()
  }

  /* ----------------------------------------------------------
     14. PREFERENCES — theme & mute persist between visits
     ---------------------------------------------------------- */
  function loadPreferences() {
    const savedTheme = localStorage.getItem(STORAGE_KEY_THEME);
    if (savedTheme === "light") {
      document.body.dataset.theme = "light";
      themeBtn.textContent = "☀";
    }

    const savedMuted = localStorage.getItem(STORAGE_KEY_MUTED);
    if (savedMuted === "true") {
      state.muted = true;
      muteBtn.textContent = "🔇";
      muteBtn.classList.add("is-active");
    }
  }

  function toggleTheme() {
    const isLight = document.body.dataset.theme === "light";
    document.body.dataset.theme = isLight ? "" : "light";
    themeBtn.textContent = isLight ? "☾" : "☀";
    localStorage.setItem(STORAGE_KEY_THEME, isLight ? "dark" : "light");
    drawFrame();
  }

  function toggleMute() {
    state.muted = !state.muted;
    muteBtn.textContent = state.muted ? "🔇" : "🔊";
    muteBtn.classList.toggle("is-active", state.muted);
    localStorage.setItem(STORAGE_KEY_MUTED, String(state.muted));
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        /* Fullscreen isn't available on this device — that's fine. */
      });
    } else {
      document.exitFullscreen?.();
    }
  }

  /* ----------------------------------------------------------
     15. EVENT WIRING
     ---------------------------------------------------------- */
  function setupEventListeners() {
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", handleKeyDown);

    startBtn.addEventListener("click", beginCountdown);
    resumeBtn.addEventListener("click", togglePause);
    restartBtn.addEventListener("click", restartGame);
    pauseBtn.addEventListener("click", togglePause);
    muteBtn.addEventListener("click", toggleMute);
    themeBtn.addEventListener("click", toggleTheme);
    fullscreenBtn.addEventListener("click", toggleFullscreen);

    difficultySelect.addEventListener("change", (event) => {
      changeDifficulty(event.target.value);
    });

    setupDpadControls();
    setupSwipeControls();
  }

  /* ----------------------------------------------------------
     16. BOOT
     ---------------------------------------------------------- */
  initializeGame();
  setupEventListeners();
  requestAnimationFrame(gameLoop);

})();
