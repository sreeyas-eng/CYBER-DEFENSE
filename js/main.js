/**
 * Application entry point: wires complete screen navigation (with history stack),
 * persistent unlocked progress, leave-game confirmation, keyboard controls,
 * animated network background, HUD controls, and the GameEngine lifecycle.
 */
document.addEventListener("DOMContentLoaded", () => {
  const PROGRESS_STORAGE_KEY = "cyberDefense.unlockedLevel";
  const COMPLETED_STORAGE_KEY = "cyberDefense.completedLevels";
  const MAX_LEVEL = 2;

  // Game HUD & canvas elements
  const canvas = document.getElementById("gameCanvas");
  const sectorValue = document.getElementById("sectorValue");
  const waveValue = document.getElementById("waveValue");
  const timeValue = document.getElementById("timeValue");
  const coreValue = document.getElementById("coreValue");
  const coreHealthBar = document.getElementById("coreHealthBar");
  const firewallValue = document.getElementById("firewallValue");
  const scoreValue = document.getElementById("scoreValue");
  const statusValue = document.getElementById("statusValue");
  const fpsValue = document.getElementById("fpsValue");
  const gridValue = document.getElementById("gridValue");
  const pointerValue = document.getElementById("pointerValue");
  const footerStatus = document.getElementById("footerStatus");
  const toggleRunBtn = document.getElementById("toggleRunBtn");
  const resetBtn = document.getElementById("resetBtn");
  const homeBtn = document.getElementById("homeBtn");
  const musicToggleBtn = document.getElementById("musicToggleBtn");
  const sfxToggleBtn = document.getElementById("sfxToggleBtn");
  const autoplayBtn = document.getElementById("autoplayBtn");
  const helpBtn = document.getElementById("helpBtn");
  const helpAgentModal = document.getElementById("helpAgentModal");
  const closeHelpBtn = document.getElementById("closeHelpBtn");
  const hintsToggleBtn = document.getElementById("hintsToggleBtn");
  const getHintBtn = document.getElementById("getHintBtn");
  const helpAlertToast = document.getElementById("helpAlertToast");
  const helpAlertBadge = document.getElementById("helpAlertBadge");
  const helpAlertText = document.getElementById("helpAlertText");
  const helpChatMessages = document.getElementById("helpChatMessages");
  const helpChatForm = document.getElementById("helpChatForm");
  const helpChatInput = document.getElementById("helpChatInput");
  const helpSuggestionBtns = document.querySelectorAll(".chip-btn");

  // Audio system
  const sound = new SoundManager();
  function syncAudioButtons() {
    musicToggleBtn.textContent = sound.musicEnabled ? "Music: ON" : "Music: OFF";
    sfxToggleBtn.textContent = sound.sfxEnabled ? "SFX: ON" : "SFX: OFF";
  }
  syncAudioButtons();

  // Play a crisp click sound on every enabled button interaction
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn || btn.disabled || btn.id === "sfxToggleBtn") return;
    sound.startMusic();
    sound.button();
  });

  musicToggleBtn.addEventListener("click", () => {
    sound.toggleMusic();
    syncAudioButtons();
  });

  sfxToggleBtn.addEventListener("click", () => {
    sound.toggleSfx();
    syncAudioButtons();
  });

  autoplayBtn.addEventListener("click", () => {
    const enabled = engine.toggleAutoplay();
    autoplayBtn.textContent = enabled ? "Autoplay: ON" : "Autoplay: OFF";
    autoplayBtn.classList.toggle("btn-primary", enabled);
    autoplayBtn.classList.toggle("btn-secondary", !enabled);
  });

  // Help Agent chat panel & smart live hint controls
  const HINTS_STORAGE_KEY = "cyberDefense.hintsEnabled";
  let hintsEnabled = true;
  try {
    if (window.localStorage.getItem(HINTS_STORAGE_KEY) === "false") {
      hintsEnabled = false;
    }
  } catch {
    // Ignore storage restrictions
  }

  function syncHintsButton() {
    if (!hintsToggleBtn) return;
    hintsToggleBtn.textContent = hintsEnabled ? "Hints: ON" : "Hints: OFF";
    hintsToggleBtn.classList.toggle("btn-primary", hintsEnabled);
    hintsToggleBtn.classList.toggle("btn-secondary", !hintsEnabled);
  }
  syncHintsButton();

  function getLiveEngineState() {
    if (typeof engine === "undefined" || !inGameplay) return null;
    return {
      levelNum: engine.levelNum,
      coreHp: engine.coreHp,
      firewallsLeft: engine.firewallsLeft,
      firewallBudget: engine.levelData ? engine.levelData.firewallBudget : 3,
      threatDamage: engine.levelData ? engine.levelData.threatDamage : 15,
      timeRemaining: engine.timeRemaining,
      nodes: engine.nodes,
      threats: engine.threats,
      outcome: engine.outcome,
    };
  }

  function updateHelpToast() {
    try {
      if (!helpAlertToast || !helpAlertText) return;
      if (!hintsEnabled || !inGameplay || typeof engine === "undefined" || engine.outcome) {
        helpAlertToast.classList.add("hidden");
        return;
      }
      const hint = getLiveGameHint(getLiveEngineState());
      if (!hint) {
        helpAlertToast.classList.add("hidden");
        return;
      }
      if (helpAlertBadge) {
        helpAlertBadge.textContent = hint.label || "SAFE";
      }
      helpAlertText.textContent = hint.text;
      helpAlertToast.classList.remove("hidden", "alert-safe", "alert-tip", "alert-warn", "alert-danger", "alert-critical");
      helpAlertToast.classList.add(`alert-${hint.level}`);
    } catch {
      // Keep the game fully playable even if the coach encounters an error
    }
  }

  window.setInterval(updateHelpToast, 1000);

  if (getHintBtn) {
    getHintBtn.addEventListener("click", () => {
      try {
        const hint = getLiveGameHint(getLiveEngineState(), true);
        if (hint) {
          appendHelpMessage(`[${hint.label}] ${hint.text}`, "bot");
        }
      } catch {
        appendHelpMessage("Keep guarding the blue Relay nodes near the Core!", "bot");
      }
    });
  }

  if (hintsToggleBtn) {
    hintsToggleBtn.addEventListener("click", () => {
      hintsEnabled = !hintsEnabled;
      try {
        window.localStorage.setItem(HINTS_STORAGE_KEY, String(hintsEnabled));
      } catch {
        // Ignore storage restrictions
      }
      syncHintsButton();
      updateHelpToast();
    });
  }

  function isHelpOpen() {
    return !helpAgentModal.classList.contains("hidden");
  }

  function appendHelpMessage(text, sender) {
    const div = document.createElement("div");
    div.className = `chat-msg ${sender === "user" ? "chat-user" : "chat-bot"}`;
    div.textContent = text;
    helpChatMessages.appendChild(div);
    helpChatMessages.scrollTop = helpChatMessages.scrollHeight;
  }

  function askHelpAgent(question) {
    const clean = question.trim();
    if (!clean) return;
    appendHelpMessage(clean, "user");
    const reply = getHelpAgentReply(clean, getLiveEngineState());
    appendHelpMessage(reply, "bot");
    helpChatInput.value = "";
  }

  function openHelpAgent() {
    helpAgentModal.classList.remove("hidden");
    helpChatInput.focus();
  }

  function closeHelpAgent() {
    helpAgentModal.classList.add("hidden");
    if (inGameplay) helpBtn.focus();
  }

  helpBtn.addEventListener("click", () => {
    if (isHelpOpen()) {
      closeHelpAgent();
    } else {
      openHelpAgent();
    }
  });

  closeHelpBtn.addEventListener("click", closeHelpAgent);

  helpChatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    askHelpAgent(helpChatInput.value);
  });

  helpSuggestionBtns.forEach((chip) => {
    chip.addEventListener("click", () => {
      askHelpAgent(chip.dataset.q || chip.textContent || "");
    });
  });

  // Menu overlay elements
  const menuOverlay = document.getElementById("menuOverlay");
  const menuBgCanvas = document.getElementById("menuBgCanvas");
  const menuScreens = document.querySelectorAll(".menu-screen");
  const playGameBtn = document.getElementById("playGameBtn");
  const levelSelectBtn = document.getElementById("levelSelectBtn");
  const instructionsBtn = document.getElementById("instructionsBtn");
  const exitBtn = document.getElementById("exitBtn");
  const levelBackBtn = document.getElementById("levelBackBtn");
  const instructionsBackBtn = document.getElementById("instructionsBackBtn");
  const instructionsPlayBtn = document.getElementById("instructionsPlayBtn");
  const exitBackBtn = document.getElementById("exitBackBtn");
  const openScreenButtons = document.querySelectorAll("[data-open-screen]");
  const levelCards = document.querySelectorAll(".level-card");

  // Confirmation, Pause & Outcome modal elements
  const confirmLeaveModal = document.getElementById("confirmLeaveModal");
  const cancelLeaveBtn = document.getElementById("cancelLeaveBtn");
  const confirmLeaveBtn = document.getElementById("confirmLeaveBtn");
  const pauseModal = document.getElementById("pauseModal");
  const resumeGameBtn = document.getElementById("resumeGameBtn");
  const pauseRestartBtn = document.getElementById("pauseRestartBtn");
  const pauseMenuBtn = document.getElementById("pauseMenuBtn");
  const outcomeModal = document.getElementById("outcomeModal");
  const outcomeTitle = document.getElementById("outcomeTitle");
  const outcomeSubtitle = document.getElementById("outcomeSubtitle");
  const outcomeScore = document.getElementById("outcomeScore");
  const outcomeHealth = document.getElementById("outcomeHealth");
  const continueLevelBtn = document.getElementById("continueLevelBtn");
  const restartLevelBtn = document.getElementById("restartLevelBtn");
  const outcomeMenuBtn = document.getElementById("outcomeMenuBtn");

  // Display configured grid size in HUD
  gridValue.textContent = `${GAME_CONFIG.grid.cols}x${GAME_CONFIG.grid.rows}`;

  // Persistent progress state (never reset by navigation)
  let unlockedLevel = loadUnlockedLevel();
  let completedLevels = loadCompletedLevels();
  let currentScreen = "mainMenu";
  let screenHistory = [];
  let inGameplay = false;
  let resumeAfterCancel = false;

  /**
   * Load unlocked level progress safely from localStorage.
   * Level 1 is always available initially.
   * @returns {number}
   */
  function loadUnlockedLevel() {
    try {
      const saved = Number.parseInt(window.localStorage.getItem(PROGRESS_STORAGE_KEY), 10);
      if (Number.isFinite(saved) && saved >= 1) {
        return Math.min(saved, MAX_LEVEL);
      }
    } catch {
      // Ignore storage errors (e.g., private browsing restrictions)
    }
    return 1;
  }

  /**
   * Load completed levels safely from localStorage.
   * @returns {Set<number>}
   */
  function loadCompletedLevels() {
    try {
      const raw = window.localStorage.getItem(COMPLETED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((n) => Number.isInteger(n) && n >= 1 && n <= MAX_LEVEL));
        }
      }
    } catch {
      // Ignore storage errors
    }
    return new Set();
  }

  /**
   * Save completed levels and unlock the next sequential level.
   * @param {number} levelNum
   */
  function markLevelCompleted(levelNum) {
    completedLevels.add(levelNum);
    if (levelNum + 1 > unlockedLevel && levelNum + 1 <= MAX_LEVEL) {
      unlockedLevel = levelNum + 1;
    }
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, String(unlockedLevel));
      window.localStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify([...completedLevels]));
    } catch {
      // Ignore storage errors
    }
    renderLevelCards();
  }

  /**
   * Update visual state, badges, and disabled state for all three level cards.
   */
  function renderLevelCards() {
    levelCards.forEach((card) => {
      const levelNum = Number.parseInt(card.dataset.level || "1", 10);
      const statusBadge = card.querySelector(".level-status");
      const ctaEl = card.querySelector(".level-cta");
      const isCompleted = completedLevels.has(levelNum);
      const isUnlocked = levelNum <= unlockedLevel;

      card.classList.toggle("is-completed", isCompleted);
      card.classList.toggle("is-locked", !isUnlocked);
      card.disabled = !isUnlocked;
      card.setAttribute("aria-disabled", String(!isUnlocked));

      if (statusBadge) {
        statusBadge.classList.remove("status-unlocked", "status-locked", "status-completed");
        if (isCompleted) {
          statusBadge.classList.add("status-completed");
          statusBadge.textContent = "\u2713 COMPLETED";
        } else if (isUnlocked) {
          statusBadge.classList.add("status-unlocked");
          statusBadge.textContent = "UNLOCKED";
        } else {
          statusBadge.classList.add("status-locked");
          statusBadge.textContent = "\uD83D\uDD12 LOCKED";
        }
      }

      if (ctaEl) {
        if (isCompleted) {
          ctaEl.textContent = "Replay Level \u2192";
        } else if (isUnlocked) {
          ctaEl.textContent = "Launch Level \u2192";
        } else {
          ctaEl.textContent = `Complete Level ${levelNum - 1}`;
        }
      }
    });
  }

  renderLevelCards();

  // Expose helper so future gameplay win conditions can unlock the next level
  window.cyberDefenseCompleteLevel = markLevelCompleted;

  // Initialize game engine (starts paused behind the main menu)
  const engine = new GameEngine(canvas, GAME_CONFIG, {
    onStats({ running, fps, score, coreHp, firewallsLeft, firewallBudget, wave, totalWaves, timeRemaining, selectedNode, feedback }) {
      statusValue.textContent = running ? "RUNNING" : "PAUSED";
      statusValue.style.color = running ? "#22c55e" : "#f59e0b";
      fpsValue.textContent = String(fps);
      scoreValue.textContent = String(score ?? 0);
      const hp = coreHp ?? 100;
      coreValue.textContent = `${hp}%`;
      if (coreHealthBar) {
        coreHealthBar.style.width = `${Math.max(0, Math.min(100, hp))}%`;
        if (hp <= 35) {
          coreHealthBar.style.background = "linear-gradient(90deg, #ef4444 0%, #f87171 100%)";
          coreValue.style.color = "#f87171";
        } else if (hp <= 65) {
          coreHealthBar.style.background = "linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%)";
          coreValue.style.color = "#fbbf24";
        } else {
          coreHealthBar.style.background = "linear-gradient(90deg, #22c55e 0%, #4ade80 100%)";
          coreValue.style.color = "#4ade80";
        }
      }
      firewallValue.textContent = `${firewallsLeft ?? 0}/${firewallBudget ?? 3}`;
      waveValue.textContent = `${wave ?? 1}/${totalWaves ?? 3}`;
      if (timeRemaining === null || timeRemaining === undefined) {
        timeValue.textContent = "\u221E";
        timeValue.style.color = "#00e5ff";
      } else {
        const secs = Math.ceil(timeRemaining);
        timeValue.textContent = `${secs}s`;
        timeValue.style.color = secs <= 15 ? "#f87171" : "#fbbf24";
      }
      toggleRunBtn.textContent = running ? "Pause" : "Resume";

      if (inGameplay) {
        if (feedback) {
          footerStatus.textContent = feedback;
        } else if (selectedNode) {
          const state =
            selectedNode.type === "relay"
              ? selectedNode.hasFirewall
                ? `PROTECTED (${selectedNode.hp}/${selectedNode.maxHp})`
                : "UNPROTECTED"
              : selectedNode.type.toUpperCase();
          footerStatus.textContent = `Node ${selectedNode.label}: ${state}  |  Firewalls: ${firewallsLeft}/${firewallBudget}`;
        }
      }
    },
    onPointerMove(cell) {
      pointerValue.textContent = cell
        ? `Cursor: ${cell.col}, ${cell.row}`
        : "Cursor: --, --";
    },
    onVictory(levelNum) {
      markLevelCompleted(levelNum);
      sound.victory();
      footerStatus.textContent = `Victory \u2014 Level ${levelNum} Complete!`;
      showOutcomeModal(true, levelNum);
    },
    onDefeat(levelNum) {
      sound.defeat();
      footerStatus.textContent = `Core Breached \u2014 Level ${levelNum} Failed.`;
      showOutcomeModal(false, levelNum);
    },
    onSfx(type) {
      if (typeof sound[type] === "function") {
        sound[type]();
      }
    },
  });

  function showOutcomeModal(isWin, levelNum) {
    const isFinalVictory = isWin && levelNum === MAX_LEVEL;
    outcomeTitle.textContent = isFinalVictory
      ? "CYBER WARFARE PREVENTED!"
      : isWin
        ? "VICTORY"
        : "CORE BREACHED";
    outcomeTitle.classList.toggle("outcome-title-win", isWin);
    outcomeTitle.classList.toggle("outcome-title-lose", !isWin);

    if (isWin) {
      outcomeSubtitle.textContent = isFinalVictory
        ? "All sectors defended. You neutralized the advanced assault!"
        : `Level ${levelNum} complete! Level ${levelNum + 1} is now unlocked.`;
      continueLevelBtn.style.display = "";
      const nextText = continueLevelBtn.querySelector(".btn-text");
      if (nextText) {
        nextText.textContent = isFinalVictory
          ? "Level Selection"
          : `Continue to Level ${levelNum + 1}`;
      }
      const restartText = restartLevelBtn.querySelector(".btn-text");
      if (restartText) {
        restartText.textContent = isFinalVictory ? "Replay" : "Restart";
      }
    } else {
      outcomeSubtitle.textContent = "Your Cyber Core health reached 0%. Restart to try again.";
      continueLevelBtn.style.display = "none";
      const restartText = restartLevelBtn.querySelector(".btn-text");
      if (restartText) {
        restartText.textContent = "Restart";
      }
    }

    outcomeScore.textContent = String(engine.score);
    outcomeHealth.textContent = `${engine.coreHp}%`;
    outcomeHealth.style.color = isWin ? "#4ade80" : "#f87171";
    outcomeModal.classList.remove("hidden");
    (isWin ? continueLevelBtn : restartLevelBtn).focus();
  }

  function hideOutcomeModal() {
    outcomeModal.classList.add("hidden");
  }

  function isPauseOpen() {
    return !pauseModal.classList.contains("hidden");
  }

  function openPauseModal() {
    if (!inGameplay || engine.outcome) return;
    engine.pause();
    pauseModal.classList.remove("hidden");
    resumeGameBtn.focus();
  }

  function closePauseModal(shouldResume = true) {
    pauseModal.classList.add("hidden");
    if (shouldResume && inGameplay && !engine.outcome) {
      engine.start();
      toggleRunBtn.focus();
    }
  }

  engine.resize();
  window.addEventListener("resize", engine.handleResize);
  canvas.addEventListener("mousemove", engine.handleMouseMove);
  canvas.addEventListener("mouseleave", engine.handleMouseLeave);
  canvas.addEventListener("click", engine.handleClick);
  engine.emitStats();

  // Subtle animated cybersecurity network background for the menu
  const bgAnimation = createNetworkBackground(menuBgCanvas);
  bgAnimation.start();

  /**
   * Check whether the leave-game confirmation modal is currently visible.
   * @returns {boolean}
   */
  function isConfirmOpen() {
    return !confirmLeaveModal.classList.contains("hidden");
  }

  /**
   * Focus the first visible button inside a given container for keyboard accessibility.
   * @param {Element | null} container
   */
  function focusFirstControl(container) {
    if (!container) return;
    const target = container.querySelector("button:not(:disabled)");
    if (target) {
      window.setTimeout(() => target.focus(), 40);
    }
  }

  /**
   * Navigate to a menu screen while recording history so Back returns accurately.
   * @param {string} screenId
   * @param {boolean} [pushHistory=true]
   */
  function showScreen(screenId, pushHistory = true) {
    if (pushHistory && currentScreen && currentScreen !== screenId) {
      screenHistory.push(currentScreen);
    }
    currentScreen = screenId;

    let activeEl = null;
    menuScreens.forEach((screen) => {
      const isMatch = screen.id === screenId;
      screen.classList.toggle("active", isMatch);
      screen.inert = !isMatch;
      screen.setAttribute("aria-hidden", String(!isMatch));
      if (isMatch) activeEl = screen;
    });

    focusFirstControl(activeEl);
  }

  // Initialize aria-hidden/inert state so Tab only visits the visible screen
  menuScreens.forEach((screen) => {
    const isActive = screen.classList.contains("active");
    screen.inert = !isActive;
    screen.setAttribute("aria-hidden", String(!isActive));
  });
  menuOverlay.inert = false;

  /**
   * Return to the previous screen in the navigation history stack.
   * Never resets unlocked progress.
   */
  function goBack() {
    const previous = screenHistory.pop() || "mainMenu";
    showScreen(previous, false);
  }

  /**
   * Open the menu overlay and pause the game engine.
   * @param {string} [screenId="mainMenu"]
   */
  function openMenu(screenId = "mainMenu") {
    inGameplay = false;
    closeConfirmModal(false);
    closePauseModal(false);
    hideOutcomeModal();
    engine.pause();
    screenHistory = [];
    menuOverlay.classList.remove("hidden");
    menuOverlay.inert = false;
    showScreen(screenId, false);
    bgAnimation.start();
    footerStatus.textContent = "Engine Standby \u2014 Main Menu Active";
  }

  /**
   * Launch a selected level and hide the menu overlay.
   * Preserves and updates unlocked progress without resetting it.
   * @param {number} levelNum
   * @param {string} name
   */
  function launchLevel(levelNum, name) {
    // Prevent entering locked levels
    if (levelNum > unlockedLevel) {
      return;
    }
    inGameplay = true;
    sectorValue.textContent = String(levelNum).padStart(2, "0");
    footerStatus.textContent = `Active \u2014 ${name} (Click relay nodes to deploy/remove Firewalls)`;
    menuOverlay.classList.add("hidden");
    menuOverlay.inert = true;
    bgAnimation.stop();
    engine.loadLevel(levelNum);
    engine.resize();
    engine.start();
    // Clear focus from menu buttons so Enter never accidentally activates a hidden control
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
  }

  /**
   * Completely restart the current level without affecting unlocked levels or saved progress.
   */
  function restartCurrentLevel() {
    closePauseModal(false);
    hideOutcomeModal();
    closeConfirmModal(false);
    engine.loadLevel(engine.levelNum);
    engine.resize();
    engine.start();
    footerStatus.textContent = `Restarted \u2014 ${GAME_CONFIG.levels[engine.levelNum]?.name || `Level ${engine.levelNum}`}`;
    toggleRunBtn.focus();
  }

  /**
   * Open the confirmation dialog before leaving an active game.
   */
  function requestLeaveGame() {
    if (!inGameplay || engine.outcome) {
      openMenu("mainMenu");
      return;
    }
    if (isPauseOpen()) {
      closePauseModal(false);
      resumeAfterCancel = false;
    } else {
      resumeAfterCancel = engine.isRunning;
      if (resumeAfterCancel) {
        engine.pause();
      }
    }
    confirmLeaveModal.classList.remove("hidden");
    cancelLeaveBtn.focus();
  }

  /**
   * Close the leave-game confirmation modal.
   * @param {boolean} [shouldResume=true]
   */
  function closeConfirmModal(shouldResume = true) {
    confirmLeaveModal.classList.add("hidden");
    if (shouldResume && inGameplay && resumeAfterCancel) {
      engine.start();
    }
    resumeAfterCancel = false;
    if (shouldResume && inGameplay) {
      homeBtn.focus();
    }
  }

  // Main menu button handlers
  playGameBtn.addEventListener("click", () => {
    showScreen("levelSelectScreen", true);
  });

  levelSelectBtn.addEventListener("click", () => {
    showScreen("levelSelectScreen", true);
  });

  instructionsBtn.addEventListener("click", () => {
    showScreen("instructionsScreen", true);
  });

  exitBtn.addEventListener("click", () => {
    showScreen("exitScreen", true);
  });

  // Back buttons return to the previous screen in history
  levelBackBtn.addEventListener("click", goBack);
  instructionsBackBtn.addEventListener("click", goBack);
  if (instructionsPlayBtn) {
    instructionsPlayBtn.addEventListener("click", () => {
      showScreen("levelSelectScreen", true);
    });
  }
  exitBackBtn.addEventListener("click", () => {
    screenHistory = [];
    showScreen("mainMenu", false);
  });

  // Secondary screen-link buttons (e.g., Level Selection -> Instructions)
  openScreenButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.openScreen;
      if (target) {
        showScreen(target, true);
      }
    });
  });

  // Level cards launch the game on the chosen sector
  levelCards.forEach((card) => {
    card.addEventListener("click", () => {
      const levelNum = Number.parseInt(card.dataset.level || "1", 10);
      const name = card.dataset.name || `Sector ${levelNum}`;
      launchLevel(levelNum, name);
    });
  });

  // Game HUD controls
  toggleRunBtn.addEventListener("click", () => {
    if (engine.isRunning) {
      openPauseModal();
    } else {
      closePauseModal(true);
    }
  });

  // Pause modal controls
  resumeGameBtn.addEventListener("click", () => {
    closePauseModal(true);
  });

  pauseRestartBtn.addEventListener("click", restartCurrentLevel);

  pauseMenuBtn.addEventListener("click", () => {
    closePauseModal(false);
    openMenu("mainMenu");
  });

  resetBtn.addEventListener("click", restartCurrentLevel);

  homeBtn.addEventListener("click", requestLeaveGame);

  // Confirmation modal controls
  cancelLeaveBtn.addEventListener("click", () => {
    closeConfirmModal(true);
  });

  confirmLeaveBtn.addEventListener("click", () => {
    openMenu("mainMenu");
  });

  // Outcome modal controls (Continue / Restart / Main Menu)
  continueLevelBtn.addEventListener("click", () => {
    hideOutcomeModal();
    const nextLevel = engine.levelNum + 1;
    if (nextLevel <= MAX_LEVEL && GAME_CONFIG.levels[nextLevel]) {
      launchLevel(nextLevel, GAME_CONFIG.levels[nextLevel].name);
    } else {
      openMenu("levelSelectScreen");
    }
  });

  restartLevelBtn.addEventListener("click", restartCurrentLevel);

  outcomeMenuBtn.addEventListener("click", () => {
    hideOutcomeModal();
    openMenu("mainMenu");
  });

  // Global keyboard navigation support (Escape for Back / Home confirmation)
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    event.preventDefault();
    if (isHelpOpen()) {
      closeHelpAgent();
      return;
    }

    if (isConfirmOpen()) {
      closeConfirmModal(true);
      return;
    }

    if (isPauseOpen()) {
      closePauseModal(true);
      return;
    }

    if (inGameplay) {
      requestLeaveGame();
      return;
    }

    if (currentScreen !== "mainMenu") {
      goBack();
    }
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

    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      n.x += n.vx;
      n.y += n.vy;

      if (n.x < 0 || n.x > width) n.vx *= -1;
      if (n.y < 0 || n.y > height) n.vy *= -1;
    }

    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);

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
