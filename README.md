# Cyber Defense

A modern 2D cybersecurity strategy game built with HTML5, CSS3, JavaScript, and HTML5 Canvas. Protect your central Cyber Core by allocating limited firewall resources across connected network nodes, intercepting coordinated cyber attacks, and securing all three sectors.

## Features

- **Professional Cybersecurity UI**: Dark navy theme with glowing blue/cyan highlights, animated network background, neon Canvas effects, and responsive desktop layout.
- **Complete Menu & Navigation System**: Main Menu, Level Selection, Instructions, Exit screen, history-based **Back** buttons, **Home** confirmation modal, and keyboard navigation (`Tab`, `Enter`, `Space`, `Esc`).
- **Strategic Firewall Allocation**: Click relay nodes to deploy or remove firewalls (`FW`), monitor remaining resources, and receive clear feedback blocking invalid allocations (Gateway, Core, or empty budget).
- **Dynamic Enemy AI & Visual Effects**: Multiple enemy types (*Probe*, *Runner*, *Breaker*), moving network blockers, shockwave impact rings, rotating firewall shield animations, and neon particles.
- **Full Game Loop & Audio**: Live HUD with Level, Wave, Timer, Network Health bar, Firewalls, Score, Status, FPS, and Grid coordinates. Includes Pause/Resume modal, clean Restart, and synthesized Web Audio background music & SFX with persistent On/Off toggles.
- **Persistent Progress**: Unlocked and completed levels are saved automatically in `localStorage`.

## Levels

| Level | Name | Difficulty | Timer | Firewalls | Enemies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **01** | **Training Network** | Easy | Unlimited (`∞`) | 3 (5 HP) | 2 waves × 5 slow *Probes* with on-canvas beginner guide |
| **02** | **Advanced Defense** | Medium | `90s` | 4 (4 HP) | 4 waves × 9 threats (*Probes* & *Runners*) + 2 moving blockers |
| **03** | **Cyber Warfare** | Hard | `75s` | 4 (5 HP) | 5 waves × 10 threats (*Probes*, *Runners*, *Breakers*), coordinated dual-gateway attacks + 3 moving blockers |

## Controls

- **Mouse Move**: Hover over the 20×12 tactical grid and network nodes.
- **Left Click**: Select a relay node to deploy or remove/reallocate a Firewall, and click menu/HUD buttons.
- **Tab / Enter / Space**: Navigate and activate buttons via keyboard.
- **Esc**: Go Back in menus, resume from Pause, or open the Leave Active Game confirmation during gameplay.
- **Top HUD Buttons**: Toggle **Music**, toggle **SFX**, **Pause / Resume**, **Reset**, and **Home**.

## Technologies

- **HTML5** & **HTML5 Canvas** (2D rendering with HiDPI `devicePixelRatio` scaling)
- **CSS3** (responsive flexbox/grid layout, neon glow effects, smooth transitions)
- **Vanilla JavaScript (ES6+)** (modular engine, AI, state & `localStorage` persistence)
- **Web Audio API** (synthesized ambient background music and SFX)

## Project Structure

```text
CYBER DEFENSE/
├── index.html       # Main entry point, menus, modals, HUD, and canvas shell
├── css/
│   └── style.css    # Responsive cybersecurity theme, HUD, and menu styles
├── js/
│   ├── config.js    # Grid settings, theme colors, and all 3 level topologies
│   ├── audio.js     # Web Audio API music & sound effects manager
│   ├── engine.js    # GameEngine class (loop, AI, blockers, rendering, VFX)
│   └── main.js      # UI navigation, progress persistence, and event wiring
└── README.md        # Project documentation
```

## Run Locally

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd "CYBER DEFENSE"
   ```
2. **Open the game**:
   - **Direct**: Double-click `index.html` to open it in any modern desktop browser (Chrome, Edge, Firefox, Safari).
   - **Local server (optional)**: Using VS Code **Live Server**, or with Python:
     ```bash
     python -m http.server 8000
     ```
     Then visit `http://localhost:8000`.
