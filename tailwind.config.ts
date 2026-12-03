import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";
import plugin from "tailwindcss/plugin";

/*
 * Dark mode without a `dark:` class on every element: each palette the app uses is a CSS
 * variable that switches to its dark counterpart when <html> has the "dark" class.
 *  - Text, borders, rings, and icons flip light/dark (slate-900 text becomes near-white).
 *  - Backgrounds: white surfaces become dark slate, and light tints (50-400) become deep
 *    tints. Solid fills (500 and darker) stay as they are, so buttons keep white text.
 * Opacity modifiers such as bg-white/80 keep working.
 * Add "keep-light" to a colored card (for example a blue gradient) to keep its contents in the
 * light palette, so tinted text and white buttons on it look the same in both themes.
 */
const PALETTES = ["slate", "blue", "indigo", "violet", "sky", "cyan", "teal", "emerald", "amber", "orange", "rose"] as const;
const SHADES = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"] as const;
type Shade = (typeof SHADES)[number];

const TEXT_IN_DARK: Record<Shade, Shade> = {
  // 400 stays 400: muted hint text needs the contrast on dark surfaces.
  "50": "950", "100": "900", "200": "800", "300": "700", "400": "400", "500": "400",
  "600": "400", "700": "300", "800": "200", "900": "100", "950": "50",
};
const SLATE_BG_IN_DARK: Partial<Record<Shade, Shade>> = { "50": "950", "100": "800", "200": "700", "300": "600", "400": "500" };
const TINT_BG_IN_DARK: Partial<Record<Shade, Shade>> = { "50": "950", "100": "900", "200": "800", "300": "700", "400": "600" };

const rgb = (hex: string) => {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.replace(/./g, "$&$&"); // "#fff" -> "ffffff"
  const n = parseInt(h, 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};
const hexOf = (palette: string, shade: Shade) => (colors as unknown as Record<string, Record<string, string>>)[palette][shade];
const ref = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const themed = (prefix: string) =>
  Object.fromEntries(PALETTES.map((p) => [p, Object.fromEntries(SHADES.map((s) => [s, ref(`${prefix}-${p}-${s}`)]))]));

const lightVars: Record<string, string> = { "--surface": rgb(colors.white) };
const darkVars: Record<string, string> = { "--surface": rgb(colors.slate[900]) };
for (const p of PALETTES) {
  const bgMap = p === "slate" ? SLATE_BG_IN_DARK : TINT_BG_IN_DARK;
  for (const s of SHADES) {
    lightVars[`--c-${p}-${s}`] = lightVars[`--bg-${p}-${s}`] = rgb(hexOf(p, s));
    darkVars[`--c-${p}-${s}`] = rgb(hexOf(p, TEXT_IN_DARK[s]));
    darkVars[`--bg-${p}-${s}`] = rgb(hexOf(p, bgMap[s] ?? s));
  }
}

const backgrounds = { ...themed("bg"), white: ref("surface") };

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
      },
      colors: themed("c"),
      backgroundColor: backgrounds,
      gradientColorStops: backgrounds,
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({ ":root": lightVars, ".dark": darkVars, ".keep-light": lightVars });
    }),
  ],
};

export default config;
