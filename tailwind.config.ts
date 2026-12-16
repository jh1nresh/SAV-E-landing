import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}"],
  future: {
    hoverOnlyWhenSupported: true,
  },
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        primary: "#111111",
        secondary: "#6E6E73",
        tertiary: "#C93B1E",
        neutral: "#FFFFFF",
        surface: "#F4F4F5",
        canvas: "#FFFFFF",
        ink: "#111111",
        muted: "#6E6E73",
        accent: "#C93B1E",
        "dark-canvas": "#0A0A0A",
        "dark-surface": "#141414",
        "dark-ink": "#F5F5F7",
        "dark-muted": "#A1A1AA",
        "dark-accent": "#FF6B4A",
      },
      fontFamily: {
        sans: ['"Avenir Next"', '"PingFang TC"', '"Noto Sans TC"', "system-ui", "sans-serif"],
        display: ['"Avenir Next"', '"PingFang TC"', '"Noto Sans TC"', "system-ui", "sans-serif"],
      },
      borderRadius: {
        sm: "8px",
        md: "14px",
        lg: "16px",
        device: "28px",
        pill: "9999px",
      },
    },
  },
  plugins: [],
};

export default config;
