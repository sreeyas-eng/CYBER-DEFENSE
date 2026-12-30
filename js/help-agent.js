/**
 * Cyber Guardian — Rule-based Real-Time Game Coach for Cyber Defense.
 * Monitors live game state (Core Health, enemies, speed, Firewalls, timer, waves)
 * to deliver predictive danger warnings, exact node hints, and adaptive strategy tips.
 * Runs 100% locally with zero external AI API calls.
 */
const HELP_AGENT_TOPICS = [
  {
    keywords: ["hello", "hi", "hey", "guardian", "who are you", "help"],
    answer:
      "Hi Defender! I'm Cyber Guardian, your real-time game coach. I watch Core Health, enemies, and Firewalls to give simple, step-by-step hints. Ask me anything about Level 1, Level 2, controls, or strategies!",
  },
  {
    keywords: ["firewall", "place", "deploy", "allocate", "resource", "budget", "refund", "remove", "move"],
    answer:
      "Click any blue Relay node (R) to place a green Firewall (FW). Your remaining count is in the top HUD. To move one, click a green FW node to remove it (+1 refund), then click another Relay node.",
  },
  {
    keywords: ["control", "mouse", "keyboard", "key", "tab", "enter", "esc", "escape", "button"],
    answer:
      "Mouse: Move to check nodes, Left Click a Relay node to place or remove a Firewall. Keyboard: Tab moves between buttons, Enter/Space clicks only the focused button, Esc goes Back or pauses/leaves safely.",
  },
  {
    keywords: ["node", "gateway", "gw", "relay", "core", "blocker", "blk", "symbol", "icon"],
    answer:
      "Red GW = Enemy spawn. Blue R = Relay node you can guard. Green FW = Active Firewall that blocks enemies. Cyan CORE = Keep this above 0%! Amber BLK = Moving blocker in Level 2.",
  },
  {
    keywords: ["enemy", "enemies", "attack", "probe", "runner", "threat", "wave"],
    answer:
      "Enemies start at red Gateways (GW) and prefer unprotected paths. Probes (rose circles) move normally (+100 pts). Runners (amber diamonds in Level 2) move faster (+150 pts).",
  },
  {
    keywords: ["score", "scoring", "point", "points", "bonus"],
    answer:
      "Block a Probe: +100 points. Block a Runner: +150 points. Win a level: Core Health × 2 bonus points!",
  },
  {
    keywords: ["level 1", "training", "first level", "l1", "beat level 1", "complete level 1"],
    answer:
      "Level 1 – Training Network (Easy): Unlimited time (∞), 3 Firewalls (5 HP each), slow Probes. Best move: protect R4 right before the Core first, then R2!",
  },
  {
    keywords: ["level 2", "advanced", "second level", "l2", "beat level 2", "complete level 2", "timer"],
    answer:
      "Level 2 – Advanced Defense (Medium, Final Level): 90s timer, 4 Firewalls (4 HP each), Probes + fast Runners, and 2 moving BLK blockers. Best move: guard R2 and the inner lane (R4, R5, R6)!",
  },
  {
    keywords: ["win", "lose", "health", "integrity", "breach", "victory", "defeat", "rule", "objective", "how to play"],
    answer:
      "Protect the Cyber Core until every wave finishes. Win if Core Health > 0% (and before time runs out in Level 2). Lose if Core Health hits 0% or the Level 2 timer hits 0s.",
  },
  {
    keywords: ["autoplay", "ai", "auto", "pause", "resume", "restart", "reset", "music", "sfx", "sound"],
    answer:
      "Top HUD tools: Autoplay places Firewalls automatically, Music/SFX toggle sound, Pause freezes enemies & timers, Reset restarts the current level safely, and Home returns to the menu.",
  },
];

class CyberGuardianCoach {
  constructor() {
    this.lastHintKey = "";
    this.lastCoreHp = 100;
    this.avoidNodeIds = new Set();
  }

  resetMemory() {
    this.lastHintKey = "";
    this.lastCoreHp = 100;
    this.avoidNodeIds.clear();
  }

  /**
   * Pick the highest-priority unprotected relay node using live threats and position.
   * Respects adaptive strategy memory so failed suggestions aren't blindly repeated.
   * @param {object} state
   */
  findBestNode(state, excludeIds = new Set()) {
    const nodes = state.nodes || [];
    const threats = state.threats || [];
    const candidates = nodes.filter(
      (n) => n.type === "relay" && !n.hasFirewall && !excludeIds.has(n.id)
    );
    const pool =
      candidates.length > 0
        ? candidates
        : nodes.filter((n) => n.type === "relay" && !n.hasFirewall);

    if (pool.length === 0) return null;

    pool.sort((a, b) => {
      const aThreats = threats.filter((t) => t.to && t.to.id === a.id).length;
      const bThreats = threats.filter((t) => t.to && t.to.id === b.id).length;
      const scoreA = aThreats * 12 + a.col * 2;
      const scoreB = bThreats * 12 + b.col * 2;
      return scoreB - scoreA;
    });

    return pool[0];
  }

  /**
   * Predict immediate incoming damage to the Cyber Core.
   * @param {object} state
   */
  predictCoreRisk(state) {
    const threats = state.threats || [];
    const baseDmg = state.threatDamage || 15;
    let directToCore = 0;
    let estimatedDmg = 0;

    for (const t of threats) {
      if (t.to && t.to.type === "core") {
        directToCore += 1;
        estimatedDmg += Math.round(baseDmg * (t.dmgMult || 1));
      } else if (t.to && t.to.type === "relay" && !t.to.hasFirewall) {
        estimatedDmg += Math.round(baseDmg * 0.5 * (t.dmgMult || 1));
      }
    }

    return { directToCore, estimatedDmg };
  }

  /**
   * Evaluate live game state and return the single highest-priority alert/hint.
   * Danger levels: "safe" | "warn" | "danger" | "critical"
   * @param {object} state
   * @param {boolean} [forceAlternate=false]
   * @returns {{ level: "safe" | "warn" | "danger" | "critical", label: string, text: string }}
   */
  evaluate(state, forceAlternate = false) {
    if (!state || state.outcome) {
      return {
        level: "safe",
        label: "SAFE",
        text: "Ready when you are! Click an unlocked level to begin.",
      };
    }

    // If Core lost health since last check, adapt strategy away from last suggested node
    if (state.coreHp < this.lastCoreHp && this.lastHintKey.startsWith("node:")) {
      this.avoidNodeIds.add(this.lastHintKey.replace("node:", ""));
    }
    this.lastCoreHp = state.coreHp;

    const { directToCore, estimatedDmg } = this.predictCoreRisk(state);
    const exclude = forceAlternate ? this.avoidNodeIds : new Set();
    const bestNode = this.findBestNode(state, exclude);
    const weakFw = (state.nodes || []).find(
      (n) => n.type === "relay" && n.hasFirewall && n.firewallHp === 1
    );

    // 1. CRITICAL — Immediate loss risk or predictive lethal damage
    if (state.coreHp <= 30 || (estimatedDmg >= state.coreHp && directToCore > 0)) {
      if (state.firewallsLeft > 0 && bestNode) {
        this.lastHintKey = `node:${bestNode.id}`;
        return {
          level: "critical",
          label: "CRITICAL",
          text: `You may lose soon! Core is at ${state.coreHp}%. Click ${bestNode.label} now to place a Firewall!`,
        };
      }
      this.lastHintKey = "critical:reallocate";
      return {
        level: "critical",
        label: "CRITICAL",
        text: `Core is at ${state.coreHp}%! Click a green FW far from the Core to move it closer.`,
      };
    }

    // 2. DANGER — Enemy actively heading into the Core or very low Level 2 time
    if (directToCore > 0 || state.coreHp <= 55) {
      if (state.firewallsLeft > 0 && bestNode) {
        this.lastHintKey = `node:${bestNode.id}`;
        return {
          level: "danger",
          label: "DANGER",
          text: `Enemy is moving toward the Core! Protect ${bestNode.label} now!`,
        };
      }
      this.lastHintKey = "danger:hold";
      return {
        level: "danger",
        label: "DANGER",
        text: `Core under heavy attack (${state.coreHp}%). Watch weak Firewalls and reallocate if needed!`,
      };
    }

    if (state.timeRemaining !== null && state.timeRemaining <= 15 && state.timeRemaining > 0) {
      this.lastHintKey = "danger:time";
      return {
        level: "danger",
        label: "DANGER",
        text: `Only ${Math.ceil(state.timeRemaining)}s left! Keep the inner lane protected to win.`,
      };
    }

    // 3. WARNING — Early predictive alerts before serious damage happens
    if (weakFw) {
      this.lastHintKey = `weak:${weakFw.id}`;
      return {
        level: "warn",
        label: "WARNING",
        text: `Firewall on ${weakFw.label} has only 1 HP left. Watch that path!`,
      };
    }

    if (state.firewallsLeft > 0 && bestNode) {
      this.lastHintKey = `node:${bestNode.id}`;
      const laneHint =
        state.levelNum === 1
          ? `Click ${bestNode.label} to block incoming Probes.`
          : `Click ${bestNode.label} now before faster Runners break through.`;
      return {
        level: "warn",
        label: "WARNING",
        text: `${state.firewallsLeft} Firewall${state.firewallsLeft === 1 ? "" : "s"} unused. ${laneHint}`,
      };
    }

    if (state.timeRemaining !== null && state.timeRemaining <= 30 && state.timeRemaining > 0) {
      this.lastHintKey = "warn:time";
      return {
        level: "warn",
        label: "WARNING",
        text: `${Math.ceil(state.timeRemaining)}s left in Level 2. Stay sharp and guard the Core!`,
      };
    }

    // 4. SAFE — Defenses holding strong
    this.lastHintKey = "safe:holding";
    return {
      level: "safe",
      label: "SAFE",
      text: `Defense looks strong! All Firewalls are active and Core is at ${state.coreHp}%.`,
    };
  }
}

const cyberGuardian = new CyberGuardianCoach();

function getLiveGameHint(state, forceAlternate = false) {
  return cyberGuardian.evaluate(state, forceAlternate);
}

function getHelpAgentReply(rawQuestion, liveState = null) {
  const query = String(rawQuestion || "").trim().toLowerCase();
  if (!query) {
    return "Ask me about Cyber Defense, or tap 'What should I do?' for a live hint!";
  }

  if (
    liveState &&
    (query.includes("what should i do") ||
      query.includes("help me win") ||
      query.includes("get a hint") ||
      query.includes("next step") ||
      query.includes("where should i") ||
      query.includes("strategy"))
  ) {
    const hint = cyberGuardian.evaluate(liveState, true);
    return `[${hint.label}] ${hint.text}`;
  }

  if (query.includes("stop enemies") || query.includes("block enemies")) {
    const bestNode = liveState ? cyberGuardian.findBestNode(liveState) : null;
    if (bestNode && liveState.firewallsLeft > 0) {
      return `Click blue node ${bestNode.label} now to place a green Firewall. Enemies stop when they hit it!`;
    }
    return "Click any blue Relay node (R) to place a green Firewall (FW). Enemies get blocked and give you points!";
  }

  let bestTopic = null;
  let bestScore = 0;

  for (const topic of HELP_AGENT_TOPICS) {
    let score = 0;
    for (const kw of topic.keywords) {
      if (query.includes(kw)) {
        score += kw.length >= 5 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic) {
    return bestTopic.answer;
  }

  return "I'm Cyber Guardian, so I can only help with this game! Ask about firewalls, nodes, enemies, controls, scoring, Level 1, or Level 2.";
}
