// Shared by the server layout (pre-paint script) and lib/theme.ts (client), so no "use client" here.
export const THEME_KEY = "speech-analyzer:theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Runs in <head> before the page paints so dark mode never flashes white.
 * Dark is the default: only a saved "light" or "system" choice changes it.
 * Keep it in sync with getThemeChoice and applyTheme in lib/theme.ts.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});var d=t==="system"?window.matchMedia(${JSON.stringify(DARK_QUERY)}).matches:t!=="light";document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;
