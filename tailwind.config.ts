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
        primary: "#1E1D1B",
        secondary: "#5F5B55",
        tertiary: "#B8481F",
        neutral: "#FAF9F4",
        surface: "#FFFFFF",
        canvas: "#FAF9F4",
        ink: "#1E1D1B",
        muted: "#5F5B55",
        accent: "#B8481F",
        "dark-canvas": "#0A0A09",
        "dark-surface": "#141413",
        "dark-ink": "#FAF9F4",
        "dark-muted": "#9E9B95",
        "dark-accent": "#D9693E",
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
