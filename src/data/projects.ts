import type { ProjectItem } from "@/types/site";

export const projects: ProjectItem[] = [
  {
    id: "hubble",
    title: "Hubble",
    summary:
      "The machines know everything now. The question is whether you will. Hubble is a tutor you talk to out loud. It follows your work on a shared whiteboard, draws as it explains, and asks before it tells.",
    tags: ["Next.js", "OpenAI Realtime", "Excalidraw", "Postgres"],
    image: "/projects/hubble.jpg",
    href: "https://tryhubble.org",
    anchorId: "hubble",
    badge: "2026 · Building now",
    accent: "#e8a33d",
  },
  {
    id: "mux",
    title: "mux",
    summary:
      "Run enough Claude Code sessions and you lose track of which one needs you. mux puts them all in one overlay in your terminal, with the ones waiting on you first. One key takes you there.",
    tags: ["tmux", "fzf", "Bash"],
    image: "/projects/mux.jpg",
    href: "https://github.com/fashton28/mux",
    anchorId: "mux",
    badge: "2026 · Open source",
    accent: "#8fb573",
  },
  {
    id: "claudewatch",
    title: "ClaudeWatch",
    summary:
      "Claude Code on a Garmin watch. See which sessions are working and which are waiting, then open a PR, run the tests or start a code review from your wrist.",
    tags: ["Connect IQ", "Garmin Forerunner 165"],
    image: "/projects/claudewatch.jpg",
    href: "https://github.com/fashton28/garmin-code",
    anchorId: "claudewatch",
    badge: "2026 · Open source",
    accent: "#f0824a",
  },
  {
    id: "argus",
    title: "ARGUS",
    summary:
      "When something changes at a nuclear plant, an AI-flown drone goes to find out what it is. Every move is checked by a safety layer with no AI in it, so the agent can be wrong and still can't fly where it shouldn't. Built in simulation by a team of four.",
    tags: ["ArduPilot", "Three.js", "Autonomy"],
    image: "/projects/argus.jpg",
    href: "https://github.com/fashton28/dnhacks",
    anchorId: "argus",
    badge: "2026 · DNHacks",
    accent: "#34c26b",
  },
  {
    id: "project-4",
    title: "Horizon",
    summary:
      "Practice interviews out loud with an AI that listens, follows up and tells you what to fix. In English, Spanish or both. Built for the AI Presidential Challenge.",
    tags: ["Next.js", "WebRTC", "FastAPI", "TypeScript"],
    image: "/placeholders/horizon.png",
    href: "https://github.com/fashton28/Horizon",
    anchorId: "project-4",
    badge: "2025 · Hackathon",
    accent: "#ff7a18",
  },
  {
    id: "project-5",
    title: "The Codepreneur Network",
    summary:
      "I founded it to teach coding and entrepreneurship across South America.",
    tags: [],
    image: "/placeholders/3.png",
    anchorId: "project-5",
    badge: "Founder · Org",
    accent: "#ffffff",
  },
];
