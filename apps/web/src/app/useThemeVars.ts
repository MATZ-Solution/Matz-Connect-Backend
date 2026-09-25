import { useTheme } from '@mui/material/styles';

/**
 * The theme's CSS variables, e.g. `var(--mui-palette-divider)`. They follow the light or dark
 * scheme without a re-render, which is what chart colours need.
 */
export function useThemeVars() {
  const { vars } = useTheme();
  if (!vars) throw new Error('The theme must be created with cssVariables enabled');
  return vars;
}
