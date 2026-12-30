/**
 * Interactive Cyber Defense Help Agent.
 * Answers beginner-friendly questions about rules, controls, firewall placement,
 * network nodes, enemies, scoring, and both levels using local intent matching.
 */
const HELP_AGENT_TOPICS = [
  {
    keywords: ["hello", "hi", "hey", "help", "start", "who are you"],
    answer:
      "Hi Defender! I'm your Cyber Defense Help Agent. Ask me about game rules, controls, firewalls, network nodes, enemies, scoring, or tips for Level 1 and Level 2.",
  },
  {
    keywords: ["firewall", "place", "deploy", "allocate", "resource", "budget", "refund", "remove", "move"],
    answer:
      "Click any blue Relay node (R) to deploy a Firewall (FW). You have limited firewalls shown in the top HUD (remaining/budget). To reallocate, click a green FW node to remove it and refund +1 resource. You cannot place firewalls on Gateways (GW) or the Cyber Core.",
  },
  {
    keywords: ["control", "mouse", "keyboard", "key", "tab", "enter", "esc", "escape", "button"],
    answer:
      "Controls: Move the mouse to inspect grid nodes, Left Click a Relay node to deploy/remove a Firewall. Use Tab to focus buttons, Enter/Space to activate only the focused button, and Esc to go Back in menus, resume Pause, or confirm leaving the game.",
  },
  {
    keywords: ["node", "gateway", "gw", "relay", "core", "blocker", "blk", "symbol", "icon"],
    answer:
      "Network nodes: Red GW = Gateway where enemies spawn. Blue R = Relay node you can protect. Green FW = Active Firewall that blocks enemies. Cyan CORE = Your main target to protect (keep Health > 0%). Amber BLK = Moving blocker in Level 2 that patrols pathways.",
  },
  {
    keywords: ["enemy", "enemies", "attack", "probe", "runner", "threat", "wave"],
    answer:
      "Enemies spawn from Gateways and prefer unprotected routes. Probes (rose circles) move at normal speed and give +100 points when blocked. Runners (amber diamonds, Level 2) are faster and give +150 points when blocked.",
  },
  {
    keywords: ["score", "scoring", "point", "points", "bonus"],
    answer:
      "You earn +100 points for blocking a Probe and +150 points for blocking a Runner. Winning a level awards a Core Health bonus equal to your remaining Health × 2.",
  },
  {
    keywords: ["level 1", "training", "first level", "l1", "beat level 1", "complete level 1"],
    answer:
      "Level 1 – Training Network (Easy): Unlimited time (∞), 2 gateways, 4 relays (R1–R4), 3 Firewalls (5 HP each), and 2 waves × 5 slow Probes. Tip: Put a Firewall on R4 right before the Core to block almost every path, plus R2!",
  },
  {
    keywords: ["level 2", "advanced", "second level", "l2", "beat level 2", "complete level 2", "timer"],
    answer:
      "Level 2 – Advanced Defense (Medium, Final Level): 90s countdown timer, 3 gateways, 6 relays (R1–R6), 4 Firewalls (4 HP each), 4 waves × 9 Probes & Runners, and 2 moving BLK blockers. Tip: Protect R2 and the inner lane (R4, R5, R6) to stop threats quickly before time runs out!",
  },
  {
    keywords: ["win", "lose", "health", "integrity", "breach", "victory", "defeat", "rule", "objective", "how to play"],
    answer:
      "Objective: Protect the Cyber Core until all waves are cleared. You win if Core Health stays above 0% (and before time runs out in Level 2). You lose if Core Health hits 0% or the Level 2 timer reaches 0s.",
  },
  {
    keywords: ["autoplay", "ai", "auto", "pause", "resume", "restart", "reset", "music", "sfx", "sound"],
    answer:
      "Use the top HUD buttons anytime: Autoplay lets the AI place firewalls for you, Music/SFX toggle audio, Pause freezes enemies and timers, Reset cleanly restarts the current level (keeping unlocked levels safe), and Home returns to the Main Menu.",
  },
];

function getHelpAgentReply(rawQuestion) {
  const query = String(rawQuestion || "").trim().toLowerCase();
  if (!query) {
    return "Please type a question about Cyber Defense, or click one of the suggested questions below!";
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

  return "I can only help with Cyber Defense gameplay! Try asking about firewall placement, network nodes, controls, enemies, scoring, or how to beat Level 1 and Level 2.";
}
