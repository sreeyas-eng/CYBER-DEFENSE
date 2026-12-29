/**
 * Central configuration for the Cyber Defense 2D strategy game.
 */
const GAME_CONFIG = {
  // Logical grid dimensions used for map layout and unit/tower placement
  grid: {
    cols: 20,
    rows: 12,
  },

  // Maximum delta time (in seconds) per frame to keep simulation stable
  maxDeltaTime: 0.05,

  // Visual theme colors drawn on the canvas
  colors: {
    background: "#09101d",
    gridLine: "rgba(0, 229, 255, 0.10)",
    gridMajorLine: "rgba(0, 229, 255, 0.22)",
    hoverCellFill: "rgba(0, 229, 255, 0.12)",
    hoverCellStroke: "rgba(0, 229, 255, 0.7)",
    coreGlow: "rgba(0, 229, 255, 0.35)",
    corePrimary: "#00e5ff",
    coreInner: "#e6f1ff",
    scanLine: "rgba(0, 229, 255, 0.06)",
    hudText: "rgba(230, 241, 255, 0.8)",
  },
};
