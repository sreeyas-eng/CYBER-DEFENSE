/**
 * Core GameEngine handling the canvas lifecycle, responsive sizing,
 * main update/render loop, and basic input tracking.
 */
class GameEngine {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {typeof GAME_CONFIG} config
   * @param {object} [callbacks]
   * @param {(state: { running: boolean, fps: number }) => void} [callbacks.onStats]
   * @param {(cell: { col: number, row: number } | null) => void} [callbacks.onPointerMove]
   */
  constructor(canvas, config, callbacks = {}) {
    if (!canvas) {
      throw new Error("GameEngine requires a valid canvas element.");
    }

    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    if (!this.ctx) {
      throw new Error("Unable to initialize 2D rendering context.");
    }

    this.config = config;
    this.callbacks = callbacks;

    // Loop state
    this.isRunning = false;
    this.rafId = null;
    this.lastTimestamp = 0;
    this.elapsedTime = 0;

    // FPS tracking
    this.frameCount = 0;
    this.fpsTimer = 0;
    this.fps = 0;

    // Viewport & grid metrics (updated on resize)
    this.width = 0;
    this.height = 0;
    this.cellSize = 0;
    this.boardOffsetX = 0;
    this.boardOffsetY = 0;
    this.boardWidth = 0;
    this.boardHeight = 0;

    // Pointer hover state in grid coordinates
    this.hoveredCell = null;

    // Bind handlers once so they can be cleanly removed if needed
    this.handleResize = this.resize.bind(this);
    this.handleMouseMove = this.onMouseMove.bind(this);
    this.handleMouseLeave = this.onMouseLeave.bind(this);
    this.loop = this.loop.bind(this);
  }

  /**
   * Initialize canvas dimensions, event listeners, and start the loop.
   */
  init() {
    this.resize();
    window.addEventListener("resize", this.handleResize);
    this.canvas.addEventListener("mousemove", this.handleMouseMove);
    this.canvas.addEventListener("mouseleave", this.handleMouseLeave);

    this.start();
  }

  /**
   * Start or resume the game loop.
   */
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    this.emitStats();
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  /**
   * Pause the game loop while keeping the last rendered frame visible.
   */
  pause() {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.emitStats();
  }

  /**
   * Toggle between running and paused states.
   */
  toggleRun() {
    if (this.isRunning) {
      this.pause();
    } else {
      this.start();
    }
  }

  /**
   * Reset simulation state and re-render cleanly.
   */
  reset() {
    this.elapsedTime = 0;
    this.frameCount = 0;
    this.fpsTimer = 0;
    this.fps = 0;
    this.hoveredCell = null;
    if (this.callbacks.onPointerMove) {
      this.callbacks.onPointerMove(null);
    }
    this.render();
    this.emitStats();
  }

  /**
   * Resize the canvas to match its container with devicePixelRatio scaling.
   */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));

    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);

    // Draw using CSS pixel coordinates while keeping edges sharp on HiDPI screens
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fit the logical grid inside the available canvas area
    const { cols, rows } = this.config.grid;
    const padding = 20;
    const maxCellW = (this.width - padding * 2) / cols;
    const maxCellH = (this.height - padding * 2) / rows;
    this.cellSize = Math.max(8, Math.floor(Math.min(maxCellW, maxCellH)));

    this.boardWidth = this.cellSize * cols;
    this.boardHeight = this.cellSize * rows;
    this.boardOffsetX = Math.floor((this.width - this.boardWidth) / 2);
    this.boardOffsetY = Math.floor((this.height - this.boardHeight) / 2);

    this.render();
  }

  /**
   * Main requestAnimationFrame loop.
   * @param {number} timestamp
   */
  loop(timestamp) {
    if (!this.isRunning) return;

    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const deltaTime = Math.min(Math.max(rawDelta, 0), this.config.maxDeltaTime);

    this.update(deltaTime);
    this.render();

    // Update FPS readout roughly twice per second
    this.frameCount += 1;
    this.fpsTimer += rawDelta;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
      this.emitStats();
    }

    this.rafId = window.requestAnimationFrame(this.loop);
  }

  /**
   * Advance game state by deltaTime seconds.
   * @param {number} deltaTime
   */
  update(deltaTime) {
    this.elapsedTime += deltaTime;
  }

  /**
   * Render the entire frame to the 2D canvas.
   */
  render() {
    const ctx = this.ctx;
    const { colors } = this.config;

    // 1. Clear background
    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Draw tactical grid
    this.drawGrid(ctx);

    // 3. Draw animated radar/scan line across the board
    this.drawScanLine(ctx);

    // 4. Highlight hovered grid cell
    if (this.hoveredCell) {
      this.drawHoveredCell(ctx, this.hoveredCell.col, this.hoveredCell.row);
    }

    // 5. Draw central Cyber Core placeholder node
    this.drawCoreNode(ctx);
  }

  /**
   * Draw the responsive strategy grid.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawGrid(ctx) {
    const { cols, rows } = this.config.grid;
    const { gridLine, gridMajorLine } = this.config.colors;

    ctx.save();
    ctx.translate(this.boardOffsetX, this.boardOffsetY);

    // Minor vertical and horizontal grid lines
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 0; c <= cols; c += 1) {
      const x = c * this.cellSize + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.boardHeight);
    }
    for (let r = 0; r <= rows; r += 1) {
      const y = r * this.cellSize + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(this.boardWidth, y);
    }
    ctx.strokeStyle = gridLine;
    ctx.stroke();

    // Board outer border
    ctx.strokeStyle = gridMajorLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, this.boardWidth, this.boardHeight);

    ctx.restore();
  }

  /**
   * Subtle animated horizontal scan sweep to confirm the render loop is active.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawScanLine(ctx) {
    const sweepPeriod = 5;
    const progress = (this.elapsedTime % sweepPeriod) / sweepPeriod;
    const y = this.boardOffsetY + progress * this.boardHeight;

    ctx.save();
    ctx.fillStyle = this.config.colors.scanLine;
    ctx.fillRect(this.boardOffsetX, y - 6, this.boardWidth, 12);
    ctx.restore();
  }

  /**
   * Draw highlight rectangle for the grid cell currently under the cursor.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} col
   * @param {number} row
   */
  drawHoveredCell(ctx, col, row) {
    const x = this.boardOffsetX + col * this.cellSize;
    const y = this.boardOffsetY + row * this.cellSize;

    ctx.save();
    ctx.fillStyle = this.config.colors.hoverCellFill;
    ctx.strokeStyle = this.config.colors.hoverCellStroke;
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, this.cellSize, this.cellSize);
    ctx.strokeRect(x + 1, y + 1, this.cellSize - 2, this.cellSize - 2);
    ctx.restore();
  }

  /**
   * Draw a pulsing placeholder Cyber Core in the center of the board.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawCoreNode(ctx) {
    const centerX = this.boardOffsetX + this.boardWidth / 2;
    const centerY = this.boardOffsetY + this.boardHeight / 2;
    const pulse = 1 + Math.sin(this.elapsedTime * 3) * 0.08;
    const baseRadius = Math.max(12, this.cellSize * 0.55);

    ctx.save();

    // Outer glow ring
    ctx.beginPath();
    ctx.arc(centerX, centerY, baseRadius * 1.45 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = this.config.colors.coreGlow;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Main core octagon/circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 229, 255, 0.14)";
    ctx.fill();
    ctx.strokeStyle = this.config.colors.corePrimary;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Inner energy dot
    ctx.beginPath();
    ctx.arc(centerX, centerY, baseRadius * 0.35 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = this.config.colors.coreInner;
    ctx.fill();

    // Label below the core
    ctx.font = "600 11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = this.config.colors.hudText;
    ctx.fillText("CORE ONLINE", centerX, centerY + baseRadius * 2.1);

    ctx.restore();
  }

  /**
   * Convert mouse pointer position to logical grid cell coordinates.
   * @param {MouseEvent} event
   */
  onMouseMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const col = Math.floor((x - this.boardOffsetX) / this.cellSize);
    const row = Math.floor((y - this.boardOffsetY) / this.cellSize);

    const { cols, rows } = this.config.grid;
    const inBounds = col >= 0 && col < cols && row >= 0 && row < rows;

    if (inBounds) {
      this.hoveredCell = { col, row };
    } else {
      this.hoveredCell = null;
    }

    if (this.callbacks.onPointerMove) {
      this.callbacks.onPointerMove(this.hoveredCell);
    }

    if (!this.isRunning) {
      this.render();
    }
  }

  /**
   * Clear hovered cell when cursor leaves the canvas.
   */
  onMouseLeave() {
    this.hoveredCell = null;
    if (this.callbacks.onPointerMove) {
      this.callbacks.onPointerMove(null);
    }
    if (!this.isRunning) {
      this.render();
    }
  }

  /**
   * Push current engine status and FPS to the UI layer.
   */
  emitStats() {
    if (this.callbacks.onStats) {
      this.callbacks.onStats({
        running: this.isRunning,
        fps: this.fps,
      });
    }
  }
}
