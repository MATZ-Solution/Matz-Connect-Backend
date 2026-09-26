import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import SettingsBrightnessOutlined from '@mui/icons-material/SettingsBrightnessOutlined';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { useColorScheme } from '@mui/material/styles';

const COLOR_MODES = [
  { mode: 'light', label: 'Light theme', icon: <LightModeOutlined fontSize="small" /> },
  { mode: 'dark', label: 'Dark theme', icon: <DarkModeOutlined fontSize="small" /> },
  {
    mode: 'system',
    label: 'Theme follows your device',
    icon: <SettingsBrightnessOutlined fontSize="small" />,
  },
] as const;

/** One button that steps through light, dark and "follow my device". */
export function ColorModeButton() {
  const { mode, setMode } = useColorScheme();
  const index = Math.max(
    0,
    COLOR_MODES.findIndex((option) => option.mode === (mode ?? 'system')),
  );
  const current = COLOR_MODES[index] ?? COLOR_MODES[2];
  const next = COLOR_MODES[(index + 1) % COLOR_MODES.length] ?? COLOR_MODES[0];
  return (
    <Tooltip title={`${current.label}. Switch to ${next.label.toLowerCase()}.`}>
      <IconButton
        aria-label={`${current.label}. Switch theme`}
        onClick={() => setMode(next.mode)}
        size="small"
      >
        {current.icon}
      </IconButton>
    </Tooltip>
  );
}
