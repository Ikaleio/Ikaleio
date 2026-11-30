// Values come from app/app.css in Ikaleio/ikaleio-homepage: --chatcn-bg, --chatcn-gray-1000,
// --chatcn-gray-800, --chatcn-gray-400 and --chatcn-accent, converted from oklch. The contribution
// levels mix `primary` with GitHub's page background at 30%, 55%, 80%, and 100%.
export const theme = {
  light: {
    background: "#f4ede1",
    foreground: "#132548",
    mutedForeground: "#57647b",
    border: "#d5cdbe",
    primary: "#d24f39",
    contributionEmpty: "#d5cdbe",
    contributionLevels: ["#f2cac4", "#e69e92", "#db7261", "#d24f39"],
  },
  dark: {
    background: "#1e1e1e",
    foreground: "#ebebeb",
    mutedForeground: "#929292",
    border: "#393939",
    primary: "#ee8361",
    contributionEmpty: "#393939",
    contributionLevels: ["#50332d", "#895040", "#c16c52", "#ee8361"],
  },
};

export type Mode = keyof typeof theme;
