import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#241c15",
        sub: "#7a6d60",
        paper: "#f7f3ec",
        card: "#ffffff",
        line: "#ece4d8",
        "line-strong": "#dfd4c4",
        policy: {
          red: "#e5403a",
          "red-soft": "#fde9e7",
          gold: "#c77d0a",
          "gold-soft": "#fdf2dc",
          green: "#1f7d5f",
          "green-soft": "#e3f5ec",
          blue: "#2f6fe0",
          "blue-soft": "#e8f0fd"
        }
      },
      borderRadius: {
        card: "14px",
        panel: "16px"
      },
      boxShadow: {
        soft: "0 12px 32px rgba(36, 28, 21, 0.07)",
        card: "0 2px 10px rgba(36, 28, 21, 0.04)"
      }
    }
  },
  plugins: []
};

export default config;
