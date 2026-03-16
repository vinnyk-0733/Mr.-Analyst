/**
 * Theme definitions for the AI Data Analyst app.
 *
 * Each theme maps to a CSS class name applied to <html> via next-themes.
 * The CSS variables are defined in themes.css.
 */

export interface ThemeDef {
  id: string;
  label: string;
  /** Representative primary color (hex) shown in the picker swatch */
  color: string;
  /** "light" | "dark" — so next-themes resolves `resolvedTheme` */
  base: 'light' | 'dark';
}

export const themes: ThemeDef[] = [
  // ── Light themes ──────────────────────────────────
  { id: 'light',            label: 'Default Light',    color: '#6c63ff', base: 'light' },
  { id: 'nord-light',       label: 'Nord Light',       color: '#5e81ac', base: 'light' },
  { id: 'solarized-light',  label: 'Solarized Light',  color: '#268bd2', base: 'light' },
  { id: 'rose-pine-dawn',   label: 'Rosé Pine Dawn',   color: '#d7827e', base: 'light' },
  { id: 'paper',            label: 'Paper',            color: '#7c6f64', base: 'light' },
  { id: 'milkshake',        label: 'Milkshake',        color: '#d46a93', base: 'light' },
  { id: 'breeze',           label: 'Breeze',           color: '#3daee9', base: 'light' },
  { id: 'strawberry',       label: 'Strawberry',       color: '#e64553', base: 'light' },
  { id: 'peaches',          label: 'Peaches',          color: '#fe640b', base: 'light' },
  { id: 'mizu',             label: 'Mizu',             color: '#6791c9', base: 'light' },
  { id: 'froyo',            label: 'Froyo',            color: '#7287fd', base: 'light' },
  { id: 'lime',             label: 'Lime',             color: '#40a02b', base: 'light' },
  { id: 'honey',            label: 'Honey',            color: '#df8e1d', base: 'light' },
  { id: 'lavender',         label: 'Lavender',         color: '#7c3aed', base: 'light' },

  // ── Dark themes ───────────────────────────────────
  { id: 'dark',             label: 'Default Dark',     color: '#7c6cff', base: 'dark' },
  { id: 'nord',             label: 'Nord',             color: '#88c0d0', base: 'dark' },
  { id: 'dracula',          label: 'Dracula',          color: '#bd93f9', base: 'dark' },
  { id: 'onedark',          label: 'One Dark',         color: '#61afef', base: 'dark' },
  { id: 'github',           label: 'GitHub Dark',      color: '#58a6ff', base: 'dark' },
  { id: 'monokai',          label: 'Monokai',          color: '#f92672', base: 'dark' },
  { id: 'gruvbox-dark',     label: 'Gruvbox Dark',     color: '#fabd2f', base: 'dark' },
  { id: 'catppuccin',       label: 'Catppuccin',       color: '#cba6f7', base: 'dark' },
  { id: 'tokyo-night',      label: 'Tokyo Night',      color: '#7aa2f7', base: 'dark' },
  { id: 'rose-pine',        label: 'Rosé Pine',        color: '#ebbcba', base: 'dark' },
  { id: 'solarized-dark',   label: 'Solarized Dark',   color: '#2aa198', base: 'dark' },
  { id: 'everforest',       label: 'Everforest',       color: '#a7c080', base: 'dark' },
  { id: 'carbon',           label: 'Carbon',           color: '#08bdba', base: 'dark' },
  { id: 'synthwave',        label: 'Synthwave',        color: '#ff7edb', base: 'dark' },
  { id: 'cyber',            label: 'Cyber',            color: '#00ff9f', base: 'dark' },
  { id: 'sunset',           label: 'Sunset',           color: '#ff6b6b', base: 'dark' },
  { id: 'ocean',            label: 'Ocean',            color: '#0ea5e9', base: 'dark' },
  { id: 'mint',             label: 'Mint',             color: '#34d399', base: 'dark' },
  { id: 'copper',           label: 'Copper',           color: '#d4915f', base: 'dark' },
  { id: 'discord',          label: 'Discord',          color: '#5865f2', base: 'dark' },
  { id: 'vscode',           label: 'VS Code',          color: '#007acc', base: 'dark' },
  { id: 'material',         label: 'Material',         color: '#82aaff', base: 'dark' },
  { id: 'night-runner',     label: 'Night Runner',     color: '#ff5370', base: 'dark' },
  { id: 'midnight',         label: 'Midnight',         color: '#c792ea', base: 'dark' },
];
