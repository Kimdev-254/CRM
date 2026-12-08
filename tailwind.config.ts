import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: ["var(--font-playfair)", "Georgia", "Times New Roman", "serif"],
        sans: ["var(--font-jakarta)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        parchment: "#FAF9F6",
        paper: "#FFFFFF",
        linen: "#F3F0E8",
        "stone-border": "#E5E0D5",
        ink: "#141413",
        "ink-muted": "#57534E",
        forest: "#1B4332",
        "forest-hover": "#143326",
        "forest-tint": "#EBF3EE",
        gold: "#9A7B3E",
        "gold-bright": "#B08D57",
        "gold-tint": "#FBF6EC",
      },
    },
  },
  plugins: [],
};

export default config;
