import type { Config } from "tailwindcss";

// Tallied design tokens. Use these names in classes (bg-canvas, text-ink, border-line...),
// never one-off hex values. Loaded from src/app/globals.css with @config.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#FAF7F2", // page background
        surface: "#FFFFFF", // cards, inputs
        line: {
          DEFAULT: "#E7E1D6", // borders and dividers
          soft: "#EDE7DC", // borders of cards inside cards (file rows, consent box)
          strong: "#DDD6C9", // input borders
          dashed: "#C9C0B0", // the drop zone's dashed border
        },
        faint: "#9AA1AC", // decorative lines on file icons (never text)
        navy: "#C9D1DC", // secondary text on the navy (ink) feedback box
        ink: "#1B2A41", // body text and headings
        muted: "#5B6472", // secondary text
        accent: {
          DEFAULT: "#0F6E6E",
          hover: "#0B5454",
          soft: "#E3F0EE",
          wash: "#F1F7F6", // drop zone on hover
        },
        good: { DEFAULT: "#2F6B45", soft: "#E6F1EA" },
        closer: { DEFAULT: "#8A5207", soft: "#FBEFD9" },
        risk: { DEFAULT: "#9E3424", soft: "#F7E3DE" },
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
};

export default config;
