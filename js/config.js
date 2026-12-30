/**
 * Central configuration for the Cyber Defense 2D strategy game,
 * including visual theme colors and connected network topologies per level.
 */
const GAME_CONFIG = {
  // Logical grid dimensions used for node placement and layout
  grid: {
    cols: 20,
    rows: 12,
  },

  // Maximum delta time (in seconds) per frame to keep simulation stable
  maxDeltaTime: 0.05,

  // Visual theme colors drawn on the canvas
  colors: {
    background: "#09101d",
    gridLine: "rgba(0, 229, 255, 0.07)",
    gridMajorLine: "rgba(0, 229, 255, 0.2)",
    edgeBase: "rgba(56, 189, 248, 0.28)",
    edgeActive: "rgba(0, 229, 255, 0.55)",
    hoverRing: "rgba(0, 229, 255, 0.85)",
    sourceFill: "rgba(239, 68, 68, 0.22)",
    sourceStroke: "#f87171",
    relayFill: "rgba(15, 32, 62, 0.9)",
    relayStroke: "#38bdf8",
    firewallFill: "rgba(34, 197, 94, 0.22)",
    firewallStroke: "#4ade80",
    coreGlow: "rgba(0, 229, 255, 0.35)",
    corePrimary: "#00e5ff",
    coreInner: "#e6f1ff",
    threatColor: "#fb7185",
    threatGlow: "rgba(251, 113, 133, 0.5)",
    scanLine: "rgba(0, 229, 255, 0.04)",
    hudText: "rgba(230, 241, 255, 0.88)",
  },

  // Level definitions with connected network nodes and edges
  levels: {
    1: {
      name: "Level 1 - Training Network",
      isTraining: true,
      timeLimit: null, // Unlimited time for beginners
      coreHp: 100,
      firewallBudget: 3,
      firewallHp: 5,
      totalWaves: 2,
      threatsPerWave: 5,
      spawnInterval: 2.1,
      threatSpeed: 1.15,
      threatDamage: 10,
      nodes: [
        { id: "S1", type: "source", col: 2, row: 4, label: "GW-1" },
        { id: "S2", type: "source", col: 2, row: 8, label: "GW-2" },
        { id: "N1", type: "relay", col: 8, row: 3, label: "R1" },
        { id: "N2", type: "relay", col: 8, row: 6, label: "R2" },
        { id: "N3", type: "relay", col: 8, row: 9, label: "R3" },
        { id: "N4", type: "relay", col: 13, row: 6, label: "R4" },
        { id: "C1", type: "core", col: 17, row: 6, label: "CORE" },
      ],
      edges: [
        ["S1", "N1"],
        ["S1", "N2"],
        ["S2", "N2"],
        ["S2", "N3"],
        ["N1", "N4"],
        ["N2", "N4"],
        ["N3", "N4"],
        ["N4", "C1"],
      ],
    },
    2: {
      name: "Level 2 - Advanced Defense",
      background: "#0a0f22",
      timeLimit: 90,
      coreHp: 100,
      firewallBudget: 4,
      firewallHp: 4,
      totalWaves: 4,
      threatsPerWave: 9,
      spawnInterval: 0.95,
      threatSpeed: 2.2,
      threatDamage: 18,
      blockers: [
        { col: 9.5, minRow: 1.5, maxRow: 10.5, speed: 2.6, phase: 0 },
        { col: 14.5, minRow: 2.5, maxRow: 9.5, speed: 3.1, phase: Math.PI },
      ],
      nodes: [
        { id: "S1", type: "source", col: 2, row: 2, label: "GW-1" },
        { id: "S2", type: "source", col: 2, row: 6, label: "GW-2" },
        { id: "S3", type: "source", col: 2, row: 10, label: "GW-3" },
        { id: "N1", type: "relay", col: 7, row: 2, label: "R1" },
        { id: "N2", type: "relay", col: 7, row: 6, label: "R2" },
        { id: "N3", type: "relay", col: 7, row: 10, label: "R3" },
        { id: "N4", type: "relay", col: 12, row: 3, label: "R4" },
        { id: "N5", type: "relay", col: 12, row: 6, label: "R5" },
        { id: "N6", type: "relay", col: 12, row: 9, label: "R6" },
        { id: "C1", type: "core", col: 17, row: 6, label: "CORE" },
      ],
      edges: [
        ["S1", "N1"],
        ["S1", "N2"],
        ["S2", "N2"],
        ["S3", "N2"],
        ["S3", "N3"],
        ["N1", "N4"],
        ["N1", "N5"],
        ["N2", "N4"],
        ["N2", "N5"],
        ["N2", "N6"],
        ["N3", "N5"],
        ["N3", "N6"],
        ["N4", "C1"],
        ["N5", "C1"],
        ["N6", "C1"],
      ],
    },
  },
};
