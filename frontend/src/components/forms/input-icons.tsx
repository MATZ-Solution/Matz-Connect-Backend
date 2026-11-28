import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import type { SystemStyleObject } from '@mui/system';
import type { Theme } from '@mui/material/styles';
import type { MouseEvent } from 'react';

const PICKERS = {
  time: { label: 'Open clock', Icon: AccessTimeRounded },
  date: { label: 'Open calendar', Icon: CalendarTodayRounded },
} as const;

/**
 * The browser draws its own indicator differently on every device (a clock here, a drop-down arrow
 * on Android, nothing on an iPhone), so it is hidden in favour of ours.
 */
const HIDE_NATIVE_INDICATOR: SystemStyleObject<Theme> = {
  '& input::-webkit-calendar-picker-indicator': { display: 'none' },
};

function openPicker(event: MouseEvent<HTMLElement>) {
  const input = event.currentTarget.closest('.MuiInputBase-root')?.querySelector('input');
  if (!input) return;
  try {
    input.showPicker();
  } catch {
    // No picker to open here: put the cursor in the field so it can be typed.
    input.focus();
  }
}

/**
 * The icon at the right of an input, by its type (DEC-043): a clock for a time and a calendar for a
 * date, which open the picker, and an envelope for an email address. Other inputs get none.
 */
export function inputIcon(
  type: string | undefined,
): { adornment: React.ReactNode; sx: SystemStyleObject<Theme> } | null {
  if (type === 'email') {
    return {
      adornment: (
        <InputAdornment position="end">
          <MailOutlineRounded fontSize="small" aria-hidden />
        </InputAdornment>
      ),
      sx: {},
    };
  }
  if (type !== 'time' && type !== 'date') return null;
  const { label, Icon } = PICKERS[type];
  return {
    adornment: (
      <InputAdornment position="end">
        <IconButton aria-label={label} onClick={openPicker} edge="end" size="small">
          <Icon fontSize="small" />
        </IconButton>
      </InputAdornment>
    ),
    sx: HIDE_NATIVE_INDICATOR,
  };
}
