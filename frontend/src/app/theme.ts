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
  series6: string;
  series7: string;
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

/** A see-through tint of the secondary colour that follows the light or dark scheme. */
export function secondaryTint(opacity: number): string {
  return `rgba(var(--mui-palette-secondary-mainChannel) / ${opacity})`;
}

/**
 * DEC-073: a thin, see-through green scrollbar for whatever `at` selects. `scrollbar-color` would
 * switch the finer styling off in Chrome and Edge, so only others (Firefox) get it. Sizes carry
 * their units, so they read the same in global styles and in `sx`.
 */
export function thinScrollbar(at: string) {
  return {
    [`${at}::-webkit-scrollbar`]: { width: '6px', height: '6px' },
    [`${at}::-webkit-scrollbar-track`]: { background: 'transparent' },
    [`${at}::-webkit-scrollbar-thumb`]: {
      borderRadius: '999px',
      background: `linear-gradient(180deg, ${primaryTint(0.35)}, ${primaryTint(0.6)})`,
    },
    [`${at}::-webkit-scrollbar-thumb:hover`]: { background: primaryTint(0.75) },
    '@supports not selector(::-webkit-scrollbar)': {
      [at]: { scrollbarWidth: 'thin', scrollbarColor: `${primaryTint(0.45)} transparent` },
    },
  };
}

/**
 * A see-through tint of the card surface itself, for glass panels (DEC-024). Light mode uses it on
 * the sidebar only (DEC-065); its cards stay solid, as translucency reads as murk on them.
 */
export function paperTint(opacity: number): string {
  return `rgba(var(--mui-palette-background-paperChannel) / ${opacity})`;
}

/** A soft edge-plus-glow in the primary colour, for the dark scheme's elevated panels. */
export const GLOW_RING = [
  `0 0 0 1px rgba(var(--mui-palette-primary-mainChannel) / 0.16)`,
  `0 16px 40px -20px rgba(var(--mui-palette-primary-mainChannel) / 0.55)`,
].join(', ');

/** The light scheme's panels: a faint echo of the dark scheme's teal halo (DEC-054). */
export const LIGHT_GLOW = [
  '0 0 0 1px rgba(78, 163, 148, 0.12)',
  '0 10px 28px -18px rgba(78, 163, 148, 0.4)',
  '0 1px 2px rgba(16, 26, 22, 0.07)',
].join(', ');

/** The edge of things you can press or type in, clear in both schemes. */
export const CONTROL_EDGE = 'rgba(var(--mui-palette-text-primaryChannel) / 0.42)';

const HEADING_FONT = '"Sora", "Segoe UI", system-ui, sans-serif';
const BODY_FONT = '"Source Sans 3", "Segoe UI", system-ui, sans-serif';

/** A gentle rise on hover and focus, for cards a person can act on. Still there but motionless when the visitor asks for reduced motion (NFR14). */
const liftOnInteraction = {
  '@media (prefers-reduced-motion: no-preference)': {
    transition: 'transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease',
  },
  '&:hover, &:focus-within': {
    borderColor: PRIMARY_COLOUR,
    '@media (prefers-reduced-motion: no-preference)': { transform: 'translateY(-2px)' },
  },
};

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
        background: { default: '#e6e9e2', paper: '#ffffff' },
        text: { primary: '#101a16', secondary: '#37433d' },
        divider: '#b4baa9',
        action: {
          active: 'rgba(16, 26, 22, 0.78)',
          hover: 'rgba(31, 93, 85, 0.09)',
          selected: 'rgba(31, 93, 85, 0.17)',
        },
        chart: {
          series1: '#2a78d6',
          series2: '#eb6834',
          series3: '#1baf7a',
          series4: '#eda100',
          series5: '#e87ba4',
          series6: '#4a3aa7',
          series7: '#008300',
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
        text: { primary: '#f5f7f0', secondary: '#d5dbcc' },
        divider: '#4a5141',
        action: { active: 'rgba(245, 247, 240, 0.8)' },
        chart: {
          series1: '#3987e5',
          series2: '#d95926',
          series3: '#199e70',
          series4: '#c98500',
          series5: '#d55181',
          series6: '#9085e9',
          series7: '#3fa34d',
        },
      },
    },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: BODY_FONT,
    // Medium rather than regular: noticeably easier to read at the same size.
    body1: { fontWeight: 500 },
    body2: { fontWeight: 500 },
    h1: { fontFamily: HEADING_FONT, fontWeight: 700, fontSize: '1.75rem', lineHeight: 1.25 },
    h2: { fontFamily: HEADING_FONT, fontWeight: 700, fontSize: '1.375rem', lineHeight: 1.3 },
    h3: { fontFamily: HEADING_FONT, fontWeight: 600, fontSize: '1.125rem', lineHeight: 1.35 },
    h4: { fontFamily: HEADING_FONT, fontWeight: 600, fontSize: '1rem' },
    button: { textTransform: 'none', fontWeight: 600 },
    subtitle2: { fontWeight: 600 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    // Boxes to type in need an edge that can be seen without hunting for it.
    MuiOutlinedInput: {
      styleOverrides: {
        notchedOutline: { borderColor: CONTROL_EDGE },
      },
    },
    // The icons inside boxes to type in (calendar, clock, search, drop-down arrow) are drawn in
    // the brand colour (DEC-067). A box that is switched off keeps its grey.
    MuiInputAdornment: {
      styleOverrides: {
        root: ({ theme }) => ({
          color: theme.vars.palette.primary.main,
          '& .MuiIconButton-root': { color: 'inherit' },
        }),
      },
    },
    MuiSelect: {
      styleOverrides: {
        icon: ({ theme }) => ({
          color: theme.vars.palette.primary.main,
          '&.Mui-disabled': { color: theme.vars.palette.action.disabled },
        }),
      },
    },
    MuiAutocomplete: {
      styleOverrides: {
        popupIndicator: ({ theme }) => ({ color: theme.vars.palette.primary.main }),
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        // A flat, matte surface in light mode; a glass panel with a soft primary-colour glow
        // over the ambient background (AmbientGlow) in dark mode (DEC-024). Kept to `outlined`,
        // the variant every card in the app already uses, so the whole product picks it up.
        outlined: ({ theme }) => ({
          borderColor: theme.vars.palette.divider,
          boxShadow: LIGHT_GLOW,
          ...theme.applyStyles('dark', {
            backgroundColor: paperTint(0.75),
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            boxShadow: GLOW_RING,
          }),
        }),
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: ({ theme }) => ({
          borderColor: theme.vars.palette.divider,
          boxShadow: LIGHT_GLOW,
          ...liftOnInteraction,
          ...theme.applyStyles('dark', {
            backgroundColor: paperTint(0.75),
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            boxShadow: GLOW_RING,
          }),
        }),
      },
    },
    // Tables read as data: names, dates and figures stay on one line, figures line up in
    // columns, and long text (descriptions, audit details) opts back into wrapping.
    MuiTableCell: {
      styleOverrides: {
        // The library's row lines are almost invisible on white.
        root: ({ theme }) => ({ borderBottomColor: theme.vars.palette.divider }),
        head: ({ theme }) => ({
          fontWeight: 700,
          fontSize: '0.8125rem',
          letterSpacing: '0.01em',
          color: theme.vars.palette.text.primary,
          whiteSpace: 'nowrap',
        }),
        body: {
          fontWeight: 500,
          fontSize: '0.9375rem',
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
          paddingTop: 12,
          paddingBottom: 12,
        },
      },
    },
    MuiTableRow: {
      styleOverrides: { root: { '&:last-of-type > td': { borderBottom: 0 } } },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          '&.MuiChip-outlined.MuiChip-colorDefault': { borderColor: CONTROL_EDGE },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: { root: { fontFamily: HEADING_FONT, fontWeight: 600, fontSize: '1.125rem' } },
    },
    // Keyframes live here once, rather than injected by every component that uses them.
    MuiCssBaseline: {
      styleOverrides: {
        // All text a step larger; relative, so a visitor's own browser text size still applies.
        // The default smoothing thins letters on Apple screens, so it is left to the system.
        html: { fontSize: '106.25%', WebkitFontSmoothing: 'auto', MozOsxFontSmoothing: 'auto' },
        // A stat tile's one-time settle-in (StatTile.tsx).
        '@keyframes matzTileIn': {
          from: { transform: 'translateY(6px)', opacity: 0 },
          to: { transform: 'translateY(0)', opacity: 1 },
        },
        ...thinScrollbar('html'),
      },
    },
  },
});
