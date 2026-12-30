/**
 * Core GameEngine handling the 2D Cyber Defense canvas lifecycle,
 * connected network nodes, player firewall placement, threat waves,
 * particle effects, and main update/render loop.
 */
class GameEngine {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {typeof GAME_CONFIG} config
   * @param {object} [callbacks]
   * @param {(state: object) => void} [callbacks.onStats]
   * @param {(cell: { col: number, row: number } | null) => void} [callbacks.onPointerMove]
   * @param {(levelNum: number) => void} [callbacks.onVictory]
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
    this.autoplay = false;
    this.autoplayTimer = 0;
    this.rafId = null;
    this.lastTimestamp = 0;
    this.elapsedTime = 0;

    // FPS tracking
    this.frameCount = 0;
    this.fpsTimer = 0;
    this.fps = 0;

    // Viewport & grid metrics
    this.width = 0;
    this.height = 0;
    this.cellSize = 0;
    this.boardOffsetX = 0;
    this.boardOffsetY = 0;
    this.boardWidth = 0;
    this.boardHeight = 0;

    // Input state
    this.hoveredCell = null;
    this.hoveredNode = null;
    this.selectedNode = null;
    this.feedbackMessage = "";
    this.feedbackTimer = 0;

    // Current level & gameplay state
    this.levelNum = 1;
    this.levelData = this.config.levels[1];
    this.nodes = [];
    this.nodeMap = new Map();
    this.edges = [];
    this.adjacency = new Map();
    this.threats = [];
    this.particles = [];
    this.rings = [];
    this.blockers = (this.levelData.blockers || []).map((b) => ({
      ...b,
      row: (b.minRow + b.maxRow) / 2,
      radius: 0.45,
      warningFlash: 0,
    }));

    this.coreHp = 100;
    this.coreMaxHp = 100;
    this.coreFlash = 0;
    this.score = 0;
    this.firewallsLeft = 3;
    this.wave = 1;
    this.spawnedInWave = 0;
    this.spawnTimer = 0.8;
    this.wavePauseTimer = 0;
    this.timeRemaining =
      typeof this.levelData.timeLimit === "number" ? this.levelData.timeLimit : null;
    this.outcome = null; // null | "victory" | "defeat"

    // Bind handlers once
    this.handleResize = this.resize.bind(this);
    this.handleMouseMove = this.onMouseMove.bind(this);
    this.handleMouseLeave = this.onMouseLeave.bind(this);
    this.handleClick = this.onClick.bind(this);
    this.loop = this.loop.bind(this);

    this.loadLevel(1);
  }

  /**
   * Load a level topology and reset all gameplay entities.
   * @param {number} levelNum
   */
  loadLevel(levelNum) {
    this.levelNum = this.config.levels[levelNum] ? levelNum : 1;
    this.levelData = this.config.levels[this.levelNum];

    this.nodes = this.levelData.nodes.map((n) => ({
      ...n,
      hasFirewall: false,
      firewallHp: 0,
      firewallMaxHp: this.levelData.firewallHp,
      nodeHp: 3,
      nodeMaxHp: 3,
      hitFlash: 0,
    }));

    this.nodeMap = new Map();
    this.adjacency = new Map();
    for (const node of this.nodes) {
      this.nodeMap.set(node.id, node);
      this.adjacency.set(node.id, []);
    }

    this.edges = [];
    for (const [fromId, toId] of this.levelData.edges) {
      const from = this.nodeMap.get(fromId);
      const to = this.nodeMap.get(toId);
      if (from && to) {
        this.edges.push({ from, to });
        this.adjacency.get(fromId).push(to);
      }
    }

    this.threats = [];
    this.particles = [];
    this.rings = [];
    this.blockers = (this.levelData.blockers || []).map((b) => ({
      ...b,
      row: (b.minRow + b.maxRow) / 2,
      radius: 0.45,
      warningFlash: 0,
    }));
    this.coreMaxHp = this.levelData.coreHp;
    this.coreHp = this.levelData.coreHp;
    this.coreFlash = 0;
    this.score = 0;
    this.firewallsLeft = this.levelData.firewallBudget;
    this.wave = 1;
    this.spawnedInWave = 0;
    this.spawnTimer = 0.8;
    this.wavePauseTimer = 0;
    this.timeRemaining =
      typeof this.levelData.timeLimit === "number" ? this.levelData.timeLimit : null;
    this.outcome = null;
    this.elapsedTime = 0;
    this.hoveredNode = null;
    this.selectedNode = null;
    this.feedbackMessage = "";
    this.feedbackTimer = 0;

    this.emitStats();
    this.render();
  }

  /**
   * Initialize canvas sizing and event listeners, then start loop.
   */
  init() {
    this.resize();
    window.addEventListener("resize", this.handleResize);
    this.canvas.addEventListener("mousemove", this.handleMouseMove);
    this.canvas.addEventListener("mouseleave", this.handleMouseLeave);
    this.canvas.addEventListener("click", this.handleClick);
    this.start();
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    this.emitStats();
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  pause() {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.emitStats();
  }

  toggleRun() {
    if (this.outcome) return;
    if (this.isRunning) {
      this.pause();
    } else {
      this.start();
    }
  }

  reset() {
    this.loadLevel(this.levelNum);
    this.frameCount = 0;
    this.fpsTimer = 0;
    this.fps = 0;
    this.emitStats();
    this.render();
  }

  /**
   * Resize the canvas cleanly with devicePixelRatio scaling.
   */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));

    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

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
   * Convert a node's logical grid cell to canvas pixel center coordinates.
   * @param {{ col: number, row: number }} node
   */
  getNodeScreenPos(node) {
    return {
      x: this.boardOffsetX + (node.col + 0.5) * this.cellSize,
      y: this.boardOffsetY + (node.row + 0.5) * this.cellSize,
    };
  }

  loop(timestamp) {
    if (!this.isRunning) return;

    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const deltaTime = Math.min(Math.max(rawDelta, 0), this.config.maxDeltaTime);

    this.update(deltaTime);
    this.render();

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
   * Advance game simulation: spawning, threat movement, collisions, particles.
   * @param {number} dt
   */
  update(dt) {
    this.elapsedTime += dt;

    if (this.coreFlash > 0) this.coreFlash = Math.max(0, this.coreFlash - dt * 2.5);
    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      if (this.feedbackTimer === 0) {
        this.feedbackMessage = "";
        this.emitStats();
      }
    }
    for (const node of this.nodes) {
      if (node.hitFlash > 0) node.hitFlash = Math.max(0, node.hitFlash - dt * 3);
    }

    this.updateParticles(dt);
    this.updateRings(dt);
    this.updateBlockers(dt);

    if (this.outcome) return;

    if (this.autoplay) {
      this.updateAutoplay(dt);
    }

    // 0. Countdown timer (for timed levels such as Level 2 and Level 3)
    if (this.timeRemaining !== null) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.outcome = "defeat";
        this.emitStats();
        if (this.callbacks.onDefeat) {
          this.callbacks.onDefeat(this.levelNum);
        }
        this.pause();
        return;
      }
    }

    // 1. Spawn threat waves
    this.updateSpawner(dt);

    // 2. Move threats along connected edges
    this.updateThreats(dt);

    // 3. Check victory condition
    const allWavesSpawned =
      this.wave >= this.levelData.totalWaves &&
      this.spawnedInWave >= this.levelData.threatsPerWave;
    if (allWavesSpawned && this.threats.length === 0 && this.coreHp > 0) {
      this.outcome = "victory";
      this.score += this.coreHp * 2;
      this.emitStats();
      if (this.callbacks.onVictory) {
        this.callbacks.onVictory(this.levelNum);
      }
      this.pause();
    }
  }

  updateSpawner(dt) {
    if (this.spawnedInWave < this.levelData.threatsPerWave) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnThreat();
        this.spawnedInWave += 1;
        this.spawnTimer = this.levelData.spawnInterval;
      }
    } else if (this.wave < this.levelData.totalWaves && this.threats.length === 0) {
      this.wavePauseTimer += dt;
      if (this.wavePauseTimer >= 1.2) {
        this.wave += 1;
        this.spawnedInWave = 0;
        this.wavePauseTimer = 0;
        this.spawnTimer = 0.6;
        this.emitStats();
      }
    }
  }

  /**
   * Pick the next connected node, preferring unprotected nodes over firewalled ones.
   * @param {string} nodeId
   */
  chooseNextTarget(nodeId) {
    const nextOptions = this.adjacency.get(nodeId) || [];
    if (nextOptions.length === 0) return null;

    const unprotected = nextOptions.filter((n) => !n.hasFirewall);
    const pool = unprotected.length > 0 ? unprotected : nextOptions;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /**
   * Choose an enemy archetype based on level difficulty.
   * @returns {{ type: string, speedMult: number, dmgMult: number, fwWear: number, score: number, color: string, glow: string }}
   */
  pickEnemyType() {
    const roll = Math.random();
    if (this.levelNum === 3) {
      if (roll < 0.35) {
        return {
          type: "runner",
          speedMult: 1.45,
          dmgMult: 0.7,
          fwWear: 1,
          score: 150,
          color: "#fbbf24",
          glow: "rgba(251, 191, 36, 0.45)",
        };
      }
      if (roll < 0.65) {
        return {
          type: "breaker",
          speedMult: 0.72,
          dmgMult: 1.5,
          fwWear: 2,
          score: 250,
          color: "#c084fc",
          glow: "rgba(192, 132, 252, 0.5)",
        };
      }
    } else if (this.levelNum === 2 && roll < 0.3) {
      return {
        type: "runner",
        speedMult: 1.3,
        dmgMult: 0.8,
        fwWear: 1,
        score: 150,
        color: "#fbbf24",
        glow: "rgba(251, 191, 36, 0.45)",
      };
    }

    return {
      type: "probe",
      speedMult: 1.0,
      dmgMult: 1.0,
      fwWear: 1,
      score: 100,
      color: this.config.colors.threatColor,
      glow: this.config.colors.threatGlow,
    };
  }

  /**
   * Spawn a threat from a gateway. On Level 3, every 3rd spawn launches a
   * coordinated multi-gateway attack.
   */
  spawnThreat() {
    const sources = this.nodes.filter((n) => n.type === "source");
    if (sources.length === 0) return;

    const isCoordinated =
      this.levelNum === 3 &&
      this.spawnedInWave > 0 &&
      this.spawnedInWave % 3 === 0 &&
      sources.length >= 2;

    const count = isCoordinated ? 2 : 1;
    const shuffled = [...sources].sort(() => Math.random() - 0.5);

    for (let i = 0; i < count; i += 1) {
      const startNode = shuffled[i % shuffled.length];
      const targetNode = this.chooseNextTarget(startNode.id);
      if (!targetNode) continue;

      const archetype = this.pickEnemyType();
      this.threats.push({
        from: startNode,
        to: targetNode,
        progress: 0,
        speed: this.levelData.threatSpeed * archetype.speedMult * (0.94 + Math.random() * 0.14),
        ...archetype,
      });
    }
  }

  updateThreats(dt) {
    const remaining = [];
    const hitRadius = Math.max(12, this.cellSize * 0.35);

    for (const threat of this.threats) {
      const fromPos = this.getNodeScreenPos(threat.from);
      const toPos = this.getNodeScreenPos(threat.to);
      const segLength = Math.max(1, Math.hypot(toPos.x - fromPos.x, toPos.y - fromPos.y));
      const pixelsPerSec = threat.speed * this.cellSize;

      threat.progress += (pixelsPerSec * dt) / segLength;

      const curX = fromPos.x + (toPos.x - fromPos.x) * Math.min(1, threat.progress);
      const curY = fromPos.y + (toPos.y - fromPos.y) * Math.min(1, threat.progress);
      const distToTarget = Math.hypot(toPos.x - curX, toPos.y - curY);

      if (threat.progress >= 1 || distToTarget <= hitRadius) {
        const arrivedNode = threat.to;

        // Protected node (Firewall) resists the attack
        if (arrivedNode.type === "relay" && arrivedNode.hasFirewall) {
          arrivedNode.firewallHp -= threat.fwWear || 1;
          arrivedNode.hitFlash = 1;
          this.score += threat.score || 100;
          if (this.callbacks.onSfx) this.callbacks.onSfx("block");
          this.spawnRing(toPos.x, toPos.y, "#4ade80", hitRadius * 1.6);
          this.spawnBurst(toPos.x, toPos.y, "#4ade80", 10);

          if (arrivedNode.firewallHp <= 0) {
            arrivedNode.hasFirewall = false;
            arrivedNode.firewallHp = 0;
            this.spawnRing(toPos.x, toPos.y, "#fbbf24", hitRadius * 2.1);
            this.spawnBurst(toPos.x, toPos.y, "#fbbf24", 12);
          }

          this.emitStats();
          continue;
        }

        // Threat reached the Cyber Core
        if (arrivedNode.type === "core") {
          const dmg = Math.round(this.levelData.threatDamage * (threat.dmgMult || 1));
          this.coreHp = Math.max(0, this.coreHp - dmg);
          this.coreFlash = 1;
          if (this.callbacks.onSfx) this.callbacks.onSfx("hit");
          this.spawnRing(toPos.x, toPos.y, "#fb7185", hitRadius * 2.2);
          this.spawnBurst(toPos.x, toPos.y, "#fb7185", 14);
          this.emitStats();

          if (this.coreHp <= 0) {
            this.outcome = "defeat";
            this.emitStats();
            if (this.callbacks.onDefeat) {
              this.callbacks.onDefeat(this.levelNum);
            }
            this.pause();
          }
          continue;
        }

        // Unprotected relay node takes damage from the cyber attack
        if (arrivedNode.type === "relay" && !arrivedNode.hasFirewall) {
          arrivedNode.nodeHp = Math.max(0, arrivedNode.nodeHp - 1);
          arrivedNode.hitFlash = 1;
          this.spawnRing(toPos.x, toPos.y, "#fb7185", hitRadius * 1.7);
          this.spawnBurst(toPos.x, toPos.y, "#fb7185", 8);
        }

        // Continue hopping to the next connected node
        const nextNode = this.chooseNextTarget(arrivedNode.id);
        if (nextNode) {
          threat.from = arrivedNode;
          threat.to = nextNode;
          threat.progress = 0;
          remaining.push(threat);
        }
      } else {
        remaining.push(threat);
      }
    }

    this.threats = remaining;
  }

  spawnRing(x, y, color, maxRadius) {
    this.rings.push({
      x,
      y,
      color,
      radius: 6,
      maxRadius,
      life: 0.4,
      maxLife: 0.4,
    });
  }

  updateRings(dt) {
    const alive = [];
    for (const ring of this.rings) {
      ring.life -= dt;
      if (ring.life > 0) {
        const progress = 1 - ring.life / ring.maxLife;
        ring.radius = 6 + (ring.maxRadius - 6) * progress;
        alive.push(ring);
      }
    }
    this.rings = alive;
  }

  spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 35 + Math.random() * 75;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
      });
    }
  }

  /**
   * Toggle AI autoplay mode that automatically deploys firewalls on strategic nodes.
   * @returns {boolean}
   */
  toggleAutoplay() {
    this.autoplay = !this.autoplay;
    this.autoplayTimer = 0;
    if (this.autoplay) {
      this.setFeedback("Autoplay ON: AI is managing firewall defense.");
    } else {
      this.setFeedback("Autoplay OFF: Manual control restored.");
    }
    this.emitStats();
    return this.autoplay;
  }

  /**
   * Smart AI firewall allocator: deploys available firewalls on the highest-priority
   * unprotected relay nodes (closest to the Core and highest connectivity).
   * @param {number} dt
   */
  updateAutoplay(dt) {
    this.autoplayTimer -= dt;
    if (this.autoplayTimer > 0 || this.firewallsLeft <= 0) return;

    const candidates = this.nodes.filter((n) => n.type === "relay" && !n.hasFirewall);
    if (candidates.length === 0) return;

    // Score nodes: prefer closer to CORE (higher col) and more outgoing/incoming links
    candidates.sort((a, b) => {
      const aLinks = (this.adjacency.get(a.id) || []).length;
      const bLinks = (this.adjacency.get(b.id) || []).length;
      const scoreA = a.col * 2 + aLinks;
      const scoreB = b.col * 2 + bLinks;
      return scoreB - scoreA;
    });

    const target = candidates[0];
    target.hasFirewall = true;
    target.firewallHp = target.firewallMaxHp;
    this.firewallsLeft -= 1;
    this.selectedNode = target;
    const pos = this.getNodeScreenPos(target);
    if (this.callbacks.onSfx) this.callbacks.onSfx("deploy");
    this.spawnBurst(pos.x, pos.y, "#00e5ff", 8);
    this.setFeedback(`Autoplay deployed Firewall on ${target.label}.`);
    this.autoplayTimer = 0.65;
    this.emitStats();
  }

  updateParticles(dt) {
    const alive = [];
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life > 0) alive.push(p);
    }
    this.particles = alive;
  }

  /**
   * Render the entire frame to the 2D canvas.
   */
  render() {
    const ctx = this.ctx;
    const { colors } = this.config;

    ctx.fillStyle = this.levelData.background || colors.background;
    ctx.fillRect(0, 0, this.width, this.height);

    this.drawGrid(ctx);
    this.drawScanLine(ctx);
    this.drawEdges(ctx);
    this.drawBlockers(ctx);
    this.drawThreats(ctx);
    this.drawNodes(ctx);
    this.drawRings(ctx);
    this.drawParticles(ctx);

    if (this.levelData.isTraining && !this.outcome) {
      this.drawTrainingBanner(ctx);
    }

    if (this.outcome) {
      this.drawOutcomeOverlay(ctx);
    }
  }

  drawGrid(ctx) {
    const { cols, rows } = this.config.grid;
    const { gridLine, gridMajorLine } = this.config.colors;

    ctx.save();
    ctx.translate(this.boardOffsetX, this.boardOffsetY);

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

    ctx.strokeStyle = gridMajorLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, this.boardWidth, this.boardHeight);
    ctx.restore();
  }

  drawScanLine(ctx) {
    const sweepPeriod = 5;
    const progress = (this.elapsedTime % sweepPeriod) / sweepPeriod;
    const y = this.boardOffsetY + progress * this.boardHeight;

    ctx.save();
    ctx.fillStyle = this.config.colors.scanLine;
    ctx.fillRect(this.boardOffsetX, y - 6, this.boardWidth, 12);
    ctx.restore();
  }

  drawEdges(ctx) {
    const { edgeBase, edgeActive } = this.config.colors;
    ctx.save();

    for (let i = 0; i < this.edges.length; i += 1) {
      const edge = this.edges[i];
      const a = this.getNodeScreenPos(edge.from);
      const b = this.getNodeScreenPos(edge.to);

      // Soft neon outer glow
      ctx.shadowColor = "rgba(0, 229, 255, 0.55)";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = edgeBase;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Dual animated data pulses traveling along the link
      ctx.shadowBlur = 10;
      for (let p = 0; p < 2; p += 1) {
        const t = (this.elapsedTime * 0.55 + i * 0.13 + p * 0.5) % 1;
        const px = a.x + (b.x - a.x) * t;
        const py = a.y + (b.y - a.y) * t;
        ctx.beginPath();
        ctx.arc(px, py, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = edgeActive;
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawNodes(ctx) {
    const radius = Math.max(12, this.cellSize * 0.42);
    const pulse = 1 + Math.sin(this.elapsedTime * 3.5) * 0.08;

    for (const node of this.nodes) {
      const { x, y } = this.getNodeScreenPos(node);
      const isHovered = this.hoveredNode && this.hoveredNode.id === node.id;

      ctx.save();

      if (node.type === "core") {
        // Core outer glow
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.5 * pulse, 0, Math.PI * 2);
        ctx.strokeStyle =
          this.coreFlash > 0
            ? `rgba(251, 113, 133, ${0.4 + this.coreFlash * 0.6})`
            : this.config.colors.coreGlow;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, radius * 1.15, 0, Math.PI * 2);
        ctx.fillStyle = this.coreFlash > 0 ? "rgba(251, 113, 133, 0.35)" : "rgba(0, 229, 255, 0.16)";
        ctx.fill();
        ctx.strokeStyle = this.coreFlash > 0 ? "#fb7185" : this.config.colors.corePrimary;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, radius * 0.35 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = this.config.colors.coreInner;
        ctx.fill();
      } else if (node.type === "source") {
        ctx.beginPath();
        ctx.arc(x, y, radius * 0.92, 0, Math.PI * 2);
        ctx.fillStyle = this.config.colors.sourceFill;
        ctx.fill();
        ctx.strokeStyle = this.config.colors.sourceStroke;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        // Relay / Firewall node
        ctx.beginPath();
        ctx.arc(x, y, radius * 0.9, 0, Math.PI * 2);
        if (node.hasFirewall) {
          ctx.fillStyle =
            node.hitFlash > 0 ? "rgba(74, 222, 128, 0.5)" : this.config.colors.firewallFill;
          ctx.strokeStyle = this.config.colors.firewallStroke;
        } else {
          ctx.fillStyle = this.config.colors.relayFill;
          ctx.strokeStyle = isHovered ? this.config.colors.hoverRing : this.config.colors.relayStroke;
        }
        ctx.fill();
        ctx.lineWidth = isHovered ? 2.5 : 2;
        ctx.stroke();

        // Rotating neon shield ring & integrity bar when firewall is active
        if (node.hasFirewall) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(this.elapsedTime * 1.4);
          ctx.beginPath();
          ctx.arc(0, 0, radius * 1.18, 0, Math.PI * 2);
          ctx.strokeStyle = node.hitFlash > 0 ? "#86efac" : "rgba(74, 222, 128, 0.72)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([8, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          const barW = radius * 1.6;
          const barH = 4;
          const pct = node.firewallHp / node.firewallMaxHp;
          ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
          ctx.fillRect(x - barW / 2, y - radius - 12, barW, barH);
          ctx.fillStyle = "#4ade80";
          ctx.fillRect(x - barW / 2, y - radius - 12, barW * pct, barH);
        }
      }

      // Hover or selection ring for nodes
      const isSelected = this.selectedNode && this.selectedNode.id === node.id;
      if (isSelected) {
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.38, 0, Math.PI * 2);
        ctx.strokeStyle = "#00e5ff";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (isHovered && node.type === "relay") {
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.25, 0, Math.PI * 2);
        ctx.strokeStyle = this.config.colors.hoverRing;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Node label and protection status
      ctx.font = "600 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = node.hasFirewall ? "#4ade80" : this.config.colors.hudText;
      const statusText =
        node.type === "relay"
          ? node.hasFirewall
            ? `FW ${node.firewallHp}/${node.firewallMaxHp}`
            : node.label
          : node.label;
      ctx.fillText(statusText, x, y + radius + 14);

      ctx.restore();
    }
  }

  drawThreats(ctx) {
    ctx.save();
    for (const threat of this.threats) {
      const a = this.getNodeScreenPos(threat.from);
      const b = this.getNodeScreenPos(threat.to);
      const x = a.x + (b.x - a.x) * threat.progress;
      const y = a.y + (b.y - a.y) * threat.progress;
      const color = threat.color || this.config.colors.threatColor;
      const glow = threat.glow || this.config.colors.threatGlow;

      ctx.beginPath();
      ctx.arc(x, y, threat.type === "breaker" ? 10 : 8, 0, Math.PI * 2);
      ctx.fillStyle = glow;
      ctx.fill();

      ctx.fillStyle = color;
      if (threat.type === "runner") {
        // Fast diamond shape
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 6, y);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x - 6, y);
        ctx.closePath();
        ctx.fill();
      } else if (threat.type === "breaker") {
        // Heavy square shape
        ctx.fillRect(x - 5.5, y - 5.5, 11, 11);
      } else {
        // Standard probe circle
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  updateBlockers(dt) {
    for (const blocker of this.blockers) {
      const range = (blocker.maxRow - blocker.minRow) / 2;
      const mid = (blocker.minRow + blocker.maxRow) / 2;
      blocker.row = mid + Math.sin(this.elapsedTime * blocker.speed + blocker.phase) * range;
      if (blocker.warningFlash > 0) {
        blocker.warningFlash = Math.max(0, blocker.warningFlash - dt * 3);
      }

      // Collision detection between moving blocker and traveling threats
      const bx = this.boardOffsetX + (blocker.col + 0.5) * this.cellSize;
      const by = this.boardOffsetY + (blocker.row + 0.5) * this.cellSize;
      const hitDist = Math.max(16, this.cellSize * blocker.radius);

      for (const threat of this.threats) {
        const a = this.getNodeScreenPos(threat.from);
        const b = this.getNodeScreenPos(threat.to);
        const tx = a.x + (b.x - a.x) * threat.progress;
        const ty = a.y + (b.y - a.y) * threat.progress;
        if (Math.hypot(tx - bx, ty - by) <= hitDist) {
          blocker.warningFlash = 1;
          this.spawnRing(bx, by, "#fbbf24", hitDist * 1.6);
        }
      }
    }
  }

  drawBlockers(ctx) {
    if (this.blockers.length === 0) return;

    ctx.save();
    for (const blocker of this.blockers) {
      const x = this.boardOffsetX + (blocker.col + 0.5) * this.cellSize;
      const y = this.boardOffsetY + (blocker.row + 0.5) * this.cellSize;
      const halfH = Math.max(14, this.cellSize * 0.52);
      const halfW = 6;

      // Visual warning lane line
      ctx.beginPath();
      ctx.moveTo(x, this.boardOffsetY + (blocker.minRow + 0.5) * this.cellSize);
      ctx.lineTo(x, this.boardOffsetY + (blocker.maxRow + 0.5) * this.cellSize);
      ctx.strokeStyle = "rgba(251, 191, 36, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pulsing warning halo when active/colliding
      if (blocker.warningFlash > 0) {
        ctx.beginPath();
        ctx.arc(x, y, halfH * 1.4, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.4 + blocker.warningFlash * 0.5})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Blocker bar
      ctx.fillStyle = blocker.warningFlash > 0 ? "#fde047" : "#f59e0b";
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - halfW, y - halfH, halfW * 2, halfH * 2);
      ctx.strokeRect(x - halfW, y - halfH, halfW * 2, halfH * 2);

      ctx.font = "700 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fbbf24";
      ctx.fillText("BLK", x, y - halfH - 6);
    }
    ctx.restore();
  }

  drawRings(ctx) {
    ctx.save();
    for (const ring of this.rings) {
      ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    ctx.save();
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Draw a step-by-step beginner guide banner during Level 1 - Training Network.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawTrainingBanner(ctx) {
    const deployedCount = this.nodes.filter((n) => n.hasFirewall).length;
    let tip = "TRAINING [UNLIMITED TIME]: Click any blue Relay node (R1-R4) to deploy a Firewall.";
    if (deployedCount === 1) {
      tip = "NICE! Click another Relay node (try R4 near the CORE) to protect more routes.";
    } else if (deployedCount >= 2) {
      tip = "DEFENSE ACTIVE: Protected nodes (FW) block attacks & earn +100 score. Click FW to reallocate.";
    }

    const bannerW = Math.min(this.boardWidth - 16, 700);
    const bannerH = 30;
    const x = Math.floor((this.width - bannerW) / 2);
    const y = this.boardOffsetY + 10;

    ctx.save();
    ctx.fillStyle = "rgba(8, 22, 46, 0.86)";
    ctx.strokeStyle = "rgba(0, 229, 255, 0.5)";
    ctx.lineWidth = 1;
    ctx.fillRect(x, y, bannerW, bannerH);
    ctx.strokeRect(x, y, bannerW, bannerH);

    ctx.font = "600 12px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#e6f1ff";
    ctx.fillText(tip, this.width / 2, y + 19);
    ctx.restore();
  }

  drawOutcomeOverlay(ctx) {
    const isWin = this.outcome === "victory";
    const title = isWin ? "SECTOR SECURED" : "CORE BREACHED";
    const subtitle = isWin
      ? `Score: ${this.score}  |  Next level unlocked! Use Home or Reset.`
      : `Score: ${this.score}  |  Click Reset to defend again.`;

    ctx.save();
    ctx.fillStyle = "rgba(3, 7, 18, 0.72)";
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.textAlign = "center";
    ctx.font = "800 32px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = isWin ? "#4ade80" : "#f87171";
    ctx.fillText(title, this.width / 2, this.height / 2 - 12);

    ctx.font = "500 15px Consolas, monospace";
    ctx.fillStyle = "#e6f1ff";
    ctx.fillText(subtitle, this.width / 2, this.height / 2 + 22);
    ctx.restore();
  }

  /**
   * Find the closest node under the mouse pointer.
   * @param {number} x
   * @param {number} y
   */
  findNodeAt(x, y) {
    const hitRadius = Math.max(18, this.cellSize * 0.6);
    for (const node of this.nodes) {
      const pos = this.getNodeScreenPos(node);
      if (Math.hypot(x - pos.x, y - pos.y) <= hitRadius) {
        return node;
      }
    }
    return null;
  }

  /**
   * Convert a pointer event's client coordinates into scaled logical canvas coordinates.
   * @param {MouseEvent} event
   * @returns {{ x: number, y: number }}
   */
  getCanvasPointerPos(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? this.width / rect.width : 1;
    const scaleY = rect.height > 0 ? this.height / rect.height : 1;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  onMouseMove(event) {
    const { x, y } = this.getCanvasPointerPos(event);

    const col = Math.floor((x - this.boardOffsetX) / this.cellSize);
    const row = Math.floor((y - this.boardOffsetY) / this.cellSize);
    const { cols, rows } = this.config.grid;
    const inBounds = col >= 0 && col < cols && row >= 0 && row < rows;

    this.hoveredCell = inBounds ? { col, row } : null;
    this.hoveredNode = this.findNodeAt(x, y);

    if (this.callbacks.onPointerMove) {
      this.callbacks.onPointerMove(this.hoveredCell);
    }

    if (!this.isRunning) {
      this.render();
    }
  }

  onMouseLeave() {
    this.hoveredCell = null;
    this.hoveredNode = null;
    if (this.callbacks.onPointerMove) {
      this.callbacks.onPointerMove(null);
    }
    if (!this.isRunning) {
      this.render();
    }
  }

  /**
   * Show a temporary allocation feedback message in the HUD/footer.
   * @param {string} msg
   */
  setFeedback(msg) {
    this.feedbackMessage = msg;
    this.feedbackTimer = 2.6;
  }

  /**
   * Click a node to select it and allocate or remove limited firewall protection.
   * Prevents invalid allocations on Gateway/Core nodes or when resources are empty.
   */
  onClick(event) {
    if (this.outcome) return;

    const { x, y } = this.getCanvasPointerPos(event);
    const node = this.findNodeAt(x, y);

    if (!node) {
      this.selectedNode = null;
      this.emitStats();
      this.render();
      return;
    }

    this.selectedNode = node;

    if (node.type !== "relay") {
      node.hitFlash = 1;
      const role = node.type === "source" ? "Gateway" : "Cyber Core";
      this.setFeedback(`Invalid allocation: cannot place Firewall on ${role} (${node.label}).`);
      const pos = this.getNodeScreenPos(node);
      if (this.callbacks.onSfx) this.callbacks.onSfx("invalid");
      this.spawnBurst(pos.x, pos.y, "#f87171", 6);
      this.emitStats();
      this.render();
      return;
    }

    if (node.hasFirewall) {
      // Remove firewall and refund budget slot
      node.hasFirewall = false;
      node.firewallHp = 0;
      this.firewallsLeft += 1;
      this.setFeedback(`Removed Firewall from ${node.label}. Resources: ${this.firewallsLeft}/${this.levelData.firewallBudget}`);
    } else if (this.firewallsLeft > 0) {
      // Deploy new firewall
      node.hasFirewall = true;
      node.firewallHp = node.firewallMaxHp;
      this.firewallsLeft -= 1;
      const pos = this.getNodeScreenPos(node);
      if (this.callbacks.onSfx) this.callbacks.onSfx("deploy");
      this.spawnBurst(pos.x, pos.y, "#4ade80", 8);
      this.setFeedback(`Firewall deployed on ${node.label} (PROTECTED). Remaining: ${this.firewallsLeft}/${this.levelData.firewallBudget}`);
    } else {
      // Prevent allocation when budget is exhausted
      node.hitFlash = 1;
      this.setFeedback(`No Firewall resources left! Remove one from a protected node first.`);
      const pos = this.getNodeScreenPos(node);
      if (this.callbacks.onSfx) this.callbacks.onSfx("invalid");
      this.spawnBurst(pos.x, pos.y, "#fbbf24", 6);
    }

    this.emitStats();
    this.render();
  }

  emitStats() {
    if (this.callbacks.onStats) {
      this.callbacks.onStats({
        running: this.isRunning,
        fps: this.fps,
        score: this.score,
        coreHp: this.coreHp,
        firewallsLeft: this.firewallsLeft,
        firewallBudget: this.levelData.firewallBudget,
        wave: this.wave,
        totalWaves: this.levelData.totalWaves,
        timeRemaining: this.timeRemaining,
        selectedNode: this.selectedNode
          ? {
              label: this.selectedNode.label,
              type: this.selectedNode.type,
              hasFirewall: this.selectedNode.hasFirewall,
              hp: this.selectedNode.firewallHp,
              maxHp: this.selectedNode.firewallMaxHp,
            }
          : null,
        feedback: this.feedbackMessage,
      });
    }
  }
}
