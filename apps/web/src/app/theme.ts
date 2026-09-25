import { createTheme } from '@mui/material/styles';

/**
 * Design tokens from the UX prototype (R01): teal accent, warm neutral surfaces,
 * Sora for headings and Source Sans 3 for text, 12px corners. Light and dark schemes.
 */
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
