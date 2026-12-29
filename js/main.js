/**
 * Application entry point: wires the DOM controls/HUD to the GameEngine.
 */
document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const statusValue = document.getElementById("statusValue");
  const fpsValue = document.getElementById("fpsValue");
  const gridValue = document.getElementById("gridValue");
  const pointerValue = document.getElementById("pointerValue");
  const toggleRunBtn = document.getElementById("toggleRunBtn");
  const resetBtn = document.getElementById("resetBtn");

  // Display configured grid size in HUD
  gridValue.textContent = `${GAME_CONFIG.grid.cols}x${GAME_CONFIG.grid.rows}`;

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

  toggleRunBtn.addEventListener("click", () => {
    engine.toggleRun();
  });

  resetBtn.addEventListener("click", () => {
    engine.reset();
  });

  engine.init();
});
