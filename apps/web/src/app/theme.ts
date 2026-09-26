import { createTheme } from '@mui/material/styles';

/**
 * Categorical chart colours, in a fixed order (dataviz reference palette). Validated for colour
 * vision deficiency and contrast against this theme's paper surfaces in both schemes. The light
 * slots 3–5 are under 3:1 on white, so every chart also shows its figures in a table (UI08).
 */
export interface ChartPalette {
  series1: string;
  series2: string;
  series3: string;
  series4: string;
  series5: string;
}

declare module '@mui/material/styles' {
  interface Palette {
    chart: ChartPalette;
  }
  interface PaletteOptions {
    chart?: ChartPalette;
  }
}

/**
 * Design tokens from the UX prototype (R01): teal accent, warm neutral surfaces,
 * Sora for headings and Source Sans 3 for text, 12px corners. Light and dark schemes.
 */
/** The primary colour as a CSS variable, for style values that take no palette key. */
export const PRIMARY_COLOUR = 'var(--mui-palette-primary-main)';

/** A see-through tint of the primary colour that follows the light or dark scheme. */
export function primaryTint(opacity: number): string {
  return `rgba(var(--mui-palette-primary-mainChannel) / ${opacity})`;
}

const HEADING_FONT = '"Sora", "Segoe UI", system-ui, sans-serif';
const BODY_FONT = '"Source Sans 3", "Segoe UI", system-ui, sans-serif';

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#1f5d55', dark: '#123c37', light: '#2c7166', contrastText: '#ffffff' },
        secondary: { main: '#b6862c', contrastText: '#ffffff' },
        success: { main: '#1a7a3d' },
        warning: { main: '#a56a12' },
        error: { main: '#b23b30' },
        info: { main: '#2a5c9e' },
        background: { default: '#eef0eb', paper: '#ffffff' },
        text: { primary: '#16211d', secondary: '#4b5750' },
        divider: '#dfe1d8',
        chart: {
          series1: '#2a78d6',
          series2: '#eb6834',
          series3: '#1baf7a',
          series4: '#eda100',
          series5: '#e87ba4',
        },
      },
    },
    dark: {
      palette: {
        primary: { main: '#4ea394', dark: '#2c7166', light: '#6bb9ab', contrastText: '#0d0f0b' },
        secondary: { main: '#e0ac4c', contrastText: '#0d0f0b' },
        success: { main: '#4bbd77' },
        warning: { main: '#e0a94f' },
        error: { main: '#e2685a' },
        info: { main: '#6fa3e0' },
        background: { default: '#0d0f0b', paper: '#1a1d16' },
        text: { primary: '#eef0e9', secondary: '#c1c7b8' },
        divider: '#2c3126',
        chart: {
          series1: '#3987e5',
          series2: '#d95926',
          series3: '#199e70',
          series4: '#c98500',
          series5: '#d55181',
        },
      },
    },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: BODY_FONT,
    h1: { fontFamily: HEADING_FONT, fontWeight: 700, fontSize: '1.75rem', lineHeight: 1.25 },
    h2: { fontFamily: HEADING_FONT, fontWeight: 700, fontSize: '1.375rem', lineHeight: 1.3 },
    h3: { fontFamily: HEADING_FONT, fontWeight: 600, fontSize: '1.125rem', lineHeight: 1.35 },
    h4: { fontFamily: HEADING_FONT, fontWeight: 600, fontSize: '1rem' },
    button: { textTransform: 'none', fontWeight: 600 },
    subtitle2: { fontWeight: 600 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        outlined: ({ theme }) => ({ borderColor: theme.vars.palette.divider }),
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: ({ theme }) => ({
          fontWeight: 600,
          color: theme.vars.palette.text.secondary,
          whiteSpace: 'nowrap',
        }),
      },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
    MuiDialogTitle: {
      styleOverrides: { root: { fontFamily: HEADING_FONT, fontWeight: 600, fontSize: '1.125rem' } },
    },
  },
});
