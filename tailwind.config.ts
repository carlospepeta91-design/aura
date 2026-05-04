import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/data/**/*.{js,ts}",
  ],
  safelist: [
    // form aura gradients - referenced dynamically from data/forms.ts
    "from-emerald-500/30",
    "to-teal-400/10",
    "from-yellow-400/60",
    "to-amber-500/30",
    "from-cyan-400/60",
    "to-blue-500/30",
    "from-violet-500/60",
    "to-purple-600/30",
    "from-slate-300/60",
    "to-white/20",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
    },
  },
  plugins: [],
};
export default config;
