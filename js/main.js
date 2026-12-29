/**
 * Application entry point: wires the main menu, animated network background,
 * HUD controls, and GameEngine lifecycle.
 */
document.addEventListener("DOMContentLoaded", () => {
  // Game HUD & canvas elements
  const canvas = document.getElementById("gameCanvas");
  const sectorValue = document.getElementById("sectorValue");
  const statusValue = document.getElementById("statusValue");
  const fpsValue = document.getElementById("fpsValue");
  const gridValue = document.getElementById("gridValue");
  const pointerValue = document.getElementById("pointerValue");
  const footerStatus = document.getElementById("footerStatus");
  const toggleRunBtn = document.getElementById("toggleRunBtn");
  const resetBtn = document.getElementById("resetBtn");
  const openMenuBtn = document.getElementById("openMenuBtn");

  // Menu overlay elements
  const menuOverlay = document.getElementById("menuOverlay");
  const menuBgCanvas = document.getElementById("menuBgCanvas");
  const menuScreens = document.querySelectorAll(".menu-screen");
  const playGameBtn = document.getElementById("playGameBtn");
  const levelSelectBtn = document.getElementById("levelSelectBtn");
  const instructionsBtn = document.getElementById("instructionsBtn");
  const exitBtn = document.getElementById("exitBtn");
  const backButtons = document.querySelectorAll(".btn-back");
  const levelCards = document.querySelectorAll(".level-card");

  // Display configured grid size in HUD
  gridValue.textContent = `${GAME_CONFIG.grid.cols}x${GAME_CONFIG.grid.rows}`;

  // Initialize game engine (starts paused behind the main menu)
  const engine = new GameEngine(canvas, GAME_CONFIG, {
    onStats({ running, fps }) {
      statusValue.textContent = running ? "RUNNING" : "PAUSED";
      statusValue.style.color = running ? "#22c55e" : "#f59e0b";
      fpsValue.textContent = String(fps);
      toggleRunBtn.textContent = running ? "Pause" : "Resume";
    },
    onPointerMove(cell) {
      pointerValue.textContent = cell
        ? `Cursor: ${cell.col}, ${cell.row}`
        : "Cursor: --, --";
    },
  });

  engine.resize();
  window.addEventListener("resize", engine.handleResize);
  canvas.addEventListener("mousemove", engine.handleMouseMove);
  canvas.addEventListener("mouseleave", engine.handleMouseLeave);
  engine.emitStats();

  // Subtle animated cybersecurity network background for the menu
  const bgAnimation = createNetworkBackground(menuBgCanvas);
  bgAnimation.start();

  /**
   * Switch between screens inside the menu overlay.
   * @param {string} screenId
   */
  function showScreen(screenId) {
    menuScreens.forEach((screen) => {
      screen.classList.toggle("active", screen.id === screenId);
    });
  }

  /**
   * Open the menu overlay and pause the game engine.
   * @param {string} [screenId="mainMenu"]
   */
  function openMenu(screenId = "mainMenu") {
    engine.pause();
    showScreen(screenId);
    menuOverlay.classList.remove("hidden");
    bgAnimation.start();
    footerStatus.textContent = "Engine Standby \u2014 Main Menu Active";
  }

  /**
   * Launch a selected level and hide the menu overlay.
   * @param {string} level
   * @param {string} name
   */
  function launchLevel(level, name) {
    sectorValue.textContent = level.padStart(2, "0");
    footerStatus.textContent = `Active \u2014 ${name}`;
    menuOverlay.classList.add("hidden");
    bgAnimation.stop();
    engine.reset();
    engine.resize();
    engine.start();
  }

  // Main menu button handlers
  playGameBtn.addEventListener("click", () => {
    showScreen("levelSelectScreen");
  });

  levelSelectBtn.addEventListener("click", () => {
    showScreen("levelSelectScreen");
  });

  instructionsBtn.addEventListener("click", () => {
    showScreen("instructionsScreen");
  });

  exitBtn.addEventListener("click", () => {
    showScreen("exitScreen");
  });

  // Back buttons return to target screen (mainMenu)
  backButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      showScreen(btn.dataset.target || "mainMenu");
    });
  });

  // Level cards launch the game on the chosen sector
  levelCards.forEach((card) => {
    card.addEventListener("click", () => {
      const level = card.dataset.level || "1";
      const name = card.dataset.name || `Sector ${level}`;
      launchLevel(level, name);
    });
  });

  // Game HUD controls
  toggleRunBtn.addEventListener("click", () => {
    engine.toggleRun();
  });

  resetBtn.addEventListener("click", () => {
    engine.reset();
  });

  openMenuBtn.addEventListener("click", () => {
    openMenu("mainMenu");
  });
});

/**
 * Creates a lightweight animated network-node graph on the menu background canvas.
 * @param {HTMLCanvasElement} canvas
 */
function createNetworkBackground(canvas) {
  const ctx = canvas.getContext("2d");
  const NODE_COUNT = 46;
  const LINK_DISTANCE = 155;
  let width = 0;
  let height = 0;
  let nodes = [];
  let rafId = null;
  let running = false;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedNodes() {
    nodes = Array.from({ length: NODE_COUNT }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42,
      radius: 1.8 + Math.random() * 1.8,
    }));
  }

  function draw() {
    if (!running) return;
    ctx.clearRect(0, 0, width, height);

    // Move nodes gently within bounds
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      n.x += n.vx;
      n.y += n.vy;

      if (n.x < 0 || n.x > width) n.vx *= -1;
      if (n.y < 0 || n.y > height) n.vy *= -1;
    }

    // Draw connecting network links
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.hypot(dx, dy);

        if (dist < LINK_DISTANCE) {
          const alpha = (1 - dist / LINK_DISTANCE) * 0.28;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(0, 212, 255, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    // Draw glowing nodes
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(56, 189, 248, 0.78)";
      ctx.fill();
    }

    rafId = window.requestAnimationFrame(draw);
  }

  resize();
  seedNodes();
  window.addEventListener("resize", () => {
    resize();
    if (nodes.length === 0) seedNodes();
  });

  return {
    start() {
      if (running) return;
      running = true;
      rafId = window.requestAnimationFrame(draw);
    },
    stop() {
      running = false;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
  };
}
