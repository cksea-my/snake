# 🐍 Neon Coil — A Mobile-Friendly Snake Game

A polished, arcade-cabinet-themed take on classic Snake, built with **only HTML5, CSS3, and vanilla JavaScript**. No frameworks, no build tools, no backend — open `index.html` and play.

Designed to run beautifully on phones, tablets, and desktops, and to be readable enough for a beginner to learn from.

---

## ✨ Features

- Smooth, canvas-based snake movement with a growing tail
- Random food spawning with a soft glow + particle burst on eat
- Score counter and a persistent **high score** (saved with `localStorage`)
- Wall and self-collision detection with a Game Over screen
- Pause / Resume, Restart, and a **3…2…1…** countdown before each round
- Four difficulty levels (**Easy / Normal / Hard / Extreme**) that change speed live
- Fully responsive "arcade cabinet" UI with a CRT-style screen effect
- Touch **D-pad** and swipe gestures for mobile, keyboard for desktop
- Synthesized sound effects (no audio files to download) with a mute toggle
- Light / dark theme toggle, fullscreen button, and mobile vibration on Game Over
- No external JS libraries — just three small, well-commented files

---

## 🎮 Controls

| Input | Action |
|---|---|
| **Arrow keys** or **W A S D** | Move the snake |
| **Space bar** | Pause / Resume |
| **On-screen D-pad** | Move the snake (touch devices) |
| **Swipe** on the game screen | Move the snake (touch devices) |

### 📱 Mobile Controls

On phones and tablets, a large four-direction D-pad appears below the screen. Buttons are sized for comfortable tapping (44×44px minimum) with spacing between them, and each button gives a short visual "press" animation for feedback. You can also just swipe on the game screen itself.

The D-pad automatically hides on wide desktop screens with a mouse, where keyboard controls are expected — resize the window or open on a touch device to see it.

---

## 🕹️ Difficulty Levels

Pick a level from the dropdown in the toolbar — the snake's speed updates instantly, no page reload needed:

| Level | Speed |
|---|---|
| Easy | 6 moves/second |
| Normal | 9 moves/second |
| Hard | 13 moves/second |
| Extreme | 18 moves/second |

The current difficulty is always shown in the HUD.

---

## 📁 Folder Structure

```
SnakeGame/
│
├── index.html        # Page structure: HUD, screen, toolbar, D-pad
├── style.css         # Responsive "arcade cabinet" styling & animations
├── script.js         # All game logic, commented section by section
├── README.md         # You are here
└── assets/
      ├── sounds/      # Reserved for optional custom audio files
      └── images/      # Reserved for optional custom artwork
```

Sound effects are currently generated on the fly with the Web Audio API, so the `assets/sounds` folder is empty by default — drop your own `.mp3`/`.wav` files in there if you'd like to swap in real audio later.

---

## 🧩 Code Structure

`script.js` is organized into small, single-purpose functions, in this rough order:

```
initializeGame()      – sets up preferences, board, and first draw
createBoard()          – resets the snake to its starting position
spawnFood()             – places food on a cell the snake isn't on
changeDirection()       – queues a turn, blocking instant reversals
moveSnake()             – advances the snake one grid cell
checkCollision()        – detects wall / self collisions
updateScore()           – updates the score display
changeDifficulty()      – updates game speed from the dropdown
togglePause()           – pauses / resumes the game
restartGame()           – resets state and starts a new countdown
gameLoop()              – the single requestAnimationFrame loop
drawFrame() / drawSnake() / drawFood() / drawParticles()
                        – canvas rendering functions
```

Every major function has a comment explaining what it does and why, so it should be approachable even if you're just starting to learn JavaScript.

---

## 🖥️ How to Run Locally

1. Download or clone this folder.
2. Open `index.html` directly in any modern browser (Chrome, Firefox, Safari, Edge).

That's it — there's no server, build step, or install required. (If your browser blocks Web Audio or fullscreen from a `file://` page, everything else still works fine; those features degrade gracefully.)

Optionally, for the closest experience to a real deployment, you can serve the folder locally with any simple static server, for example:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000` in your browser.

---

## 🚀 How to Deploy to GitHub Pages

1. Create a new GitHub repository and push this `SnakeGame` folder's contents to it (the files should sit at the repo root, or in a `/docs` folder if you prefer).
2. In your repository, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to "Deploy from a branch."
4. Choose your branch (e.g. `main`) and the folder (`/root` or `/docs`), then save.
5. GitHub will publish your site at `https://<your-username>.github.io/<repo-name>/` within a minute or two.

No backend, database, or API keys are needed — everything runs client-side in the browser.

---

## 🔮 Future Enhancement Ideas

- Real background music and custom sound assets in `assets/sounds`
- Power-ups (speed boost, slow-motion, double points, temporary invincibility)
- Multiple food types with different point values
- Obstacles or wrap-around walls as an additional difficulty variant
- A shareable score card / screenshot on Game Over
- Local two-player mode (split keyboard controls)
- Leaderboard synced across devices (would require a small backend)
- Custom skins for the snake and food via the toolbar

---

Built as an example of AI-assisted ("vibe coding") game development — a small, complete, hackable project for learning how a browser game fits together.
