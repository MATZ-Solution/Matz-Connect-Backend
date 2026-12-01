import Android from '@mui/icons-material/Android';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import DesktopWindowsOutlined from '@mui/icons-material/DesktopWindowsOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import GetAppRounded from '@mui/icons-material/GetAppRounded';
import IosShareRounded from '@mui/icons-material/IosShareRounded';
import PhoneIphoneOutlined from '@mui/icons-material/PhoneIphoneOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Fab from '@mui/material/Fab';
import Stack from '@mui/material/Stack';
import { keyframes } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { primaryTint } from '../../app/theme';
import type { InstallApp } from './useInstallApp';

/** Every few seconds a soft ring spreads out from the button and fades (DEC-066). */
const glowPulse = keyframes`
  0%, 60% { box-shadow: 0 8px 24px ${primaryTint(0.22)}, 0 0 0 0 ${primaryTint(0)}; }
  61% { box-shadow: 0 8px 24px ${primaryTint(0.22)}, 0 0 0 0 ${primaryTint(0.4)}; }
  100% { box-shadow: 0 8px 24px ${primaryTint(0.22)}, 0 0 0 18px ${primaryTint(0)}; }
`;
/** The arrow dips twice as the ring goes out, like something dropping in. */
const nudge = keyframes`
  0%, 60%, 92%, 100% { transform: translateY(0); }
  68% { transform: translateY(4px); }
  76% { transform: translateY(-1px); }
  84% { transform: translateY(2px); }
`;

const floatIn = keyframes`
  from { opacity: 0; transform: translateY(14px) scale(0.8); }
  to { opacity: 1; transform: none; }
`;

/** Beside the bell, a narrow phone has no room for the words: the arrow alone, still named. */
const iconOnlyWhenNarrow = {
  '@media (max-width: 439.95px)': {
    minWidth: 0,
    width: 36,
    height: 36,
    p: 0,
    '& .MuiButton-startIcon': { m: 0 },
    '& .get-app-words': {
      position: 'absolute',
      width: '1px',
      height: '1px',
      overflow: 'hidden',
      clip: 'rect(0 0 0 0)',
    },
  },
} as const;

/** The Android app file, served from the site itself (DEC-035). */
export const ANDROID_APP_PATH = '/downloads/matz-daily-log.apk';

function Option({
  icon,
  title,
  children,
  action,
  steps,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
  /** Shown under the description once the person asks how. */
  steps?: ReactNode;
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        gap: 2,
        p: 2,
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        alignItems: 'flex-start',
      }}
    >
      <Box
        aria-hidden
        sx={{
          display: 'grid',
          placeItems: 'center',
          width: 40,
          height: 40,
          flexShrink: 0,
          borderRadius: 1.5,
          bgcolor: 'action.hover',
          color: 'primary.main',
        }}
      >
        {icon}
      </Box>
      <Stack spacing={1} sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="h4" component="h3" sx={{ fontSize: '1rem' }}>
          {title}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {children}
        </Typography>
        {steps && (
          <Typography variant="body2" role="note" sx={{ color: 'text.primary' }}>
            {steps}
          </Typography>
        )}
        {action}
      </Stack>
    </Box>
  );
}

function ComputerOption({ app }: { app: InstallApp }) {
  const [asked, setAsked] = useState(false);
  if (app.installed) {
    return (
      <Option icon={<CheckCircleRounded />} title="Installed on this device">
        Open MATZ Daily Log from your Start menu, desktop, Dock or home screen.
      </Option>
    );
  }
  // One tap installs when the browser allows it; otherwise the tap shows where to find it.
  const showSteps = asked || app.outcome === 'dismissed';
  return (
    <Option
      icon={<DesktopWindowsOutlined />}
      title="Windows and Mac computers"
      action={
        <Box>
          <Button
            variant="contained"
            startIcon={<GetAppRounded />}
            onClick={() => (app.canPrompt ? void app.install() : setAsked(true))}
          >
            Install on this computer
          </Button>
        </Box>
      }
      steps={
        showSteps
          ? `In Chrome or Edge, select the install icon at the right end of the address bar, or open the browser menu and choose Install${app.outcome === 'dismissed' ? ' (you closed the prompt)' : ''}. Firefox and Safari on a computer cannot install it; use the website.`
          : undefined
      }
    >
      Opens in its own window with its own icon in the Start menu or Dock, and always matches the
      website.
    </Option>
  );
}

function IphoneOption({ app }: { app: InstallApp }) {
  const [asked, setAsked] = useState(false);
  const addToHomeScreen = () => {
    setAsked(true);
    // Safari on an iPhone opens its Share sheet from a tap, and Add to Home Screen is in it.
    if (app.platform === 'ios' && typeof navigator.share === 'function') {
      void navigator
        .share({ title: 'MATZ Daily Log', url: window.location.origin })
        .catch(() => undefined);
    }
  };
  return (
    <Option
      icon={<PhoneIphoneOutlined />}
      title="iPhone and iPad"
      action={
        <Box>
          <Button variant="outlined" startIcon={<IosShareRounded />} onClick={addToHomeScreen}>
            Add to Home Screen
          </Button>
        </Box>
      }
      steps={
        asked
          ? 'In Safari, tap the Share button, choose Add to Home Screen, then tap Add. Apple does not allow apps to be downloaded as a file.'
          : undefined
      }
    >
      Adds an app icon to your home screen that opens the site full-screen, always up to date.
    </Option>
  );
}

/**
 * "Get the app" (DEC-035, DEC-036): a white button in the top bar on a phone, a round glowing one
 * bottom right on a computer. It opens every way to get the app: install from the browser (computer
 * and phone), the Android app file, and the steps for an iPhone, where the browser has no install
 * prompt. The button goes away once this browser has installed or downloaded it (DEC-075).
 */
export function GetAppButton({
  app,
  placement = 'floating',
  tight = false,
}: {
  app: InstallApp;
  /**
   * "floating": the round glowing button in the bottom right corner, for computers (DEC-036).
   * "bar": a plain white button for the top bar on a phone, with no movement at all.
   */
  placement?: 'floating' | 'bar';
  /** The bar also holds the bell. */
  tight?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // DEC-037: on a computer, one click opens the browser's own install popup, exactly what the install
  // icon in the address bar does. Phones and any time the popup is not available open the panel,
  // which has the Android file, the iPhone steps and the browser steps.
  const press = () =>
    app.canPrompt && app.platform === 'other' ? void app.install() : setOpen(true);

  return (
    <>
      {app.obtained ? null : placement === 'bar' ? (
        <Button
          variant="outlined"
          size="small"
          startIcon={<GetAppRounded />}
          onClick={press}
          sx={{
            bgcolor: 'common.white',
            color: 'primary.main',
            borderColor: primaryTint(0.4),
            borderRadius: 999,
            px: 1.75,
            fontWeight: 700,
            textTransform: 'none',
            whiteSpace: 'nowrap',
            boxShadow: 'none',
            transition: 'none',
            '&:hover, &:active': {
              bgcolor: 'common.white',
              borderColor: primaryTint(0.4),
              boxShadow: 'none',
            },
            ...(tight && iconOnlyWhenNarrow),
          }}
        >
          <span className="get-app-words">Get the app</span>
        </Button>
      ) : (
        <Tooltip title="Get the app" placement="left">
          <Fab
            aria-label="Get the app"
            onClick={press}
            sx={{
              // The top bar has the button on a phone; this one is for wider screens.
              display: { xs: 'none', md: 'flex' },
              position: 'fixed',
              right: 28,
              bottom: 28,
              zIndex: 'speedDial',
              width: 52,
              height: 52,
              color: 'primary.main',
              // A light, frosted surface instead of a solid block of colour.
              bgcolor: 'background.paper',
              backgroundImage: `linear-gradient(145deg, ${primaryTint(0.05)}, ${primaryTint(0.16)})`,
              border: '1px solid',
              borderColor: primaryTint(0.32),
              backdropFilter: 'blur(10px)',
              boxShadow: `0 8px 24px ${primaryTint(0.22)}`,
              transition: 'transform 220ms ease, box-shadow 220ms ease',
              animation: `${floatIn} 520ms cubic-bezier(0.2, 0.8, 0.2, 1) both, ${glowPulse} 4s ease-out infinite`,
              '&:hover': {
                transform: 'translateY(-3px) scale(1.07)',
                boxShadow: `0 12px 32px ${primaryTint(0.34)}, 0 0 0 6px ${primaryTint(0.12)}`,
              },
              '& .MuiSvgIcon-root': {
                transition: 'transform 220ms ease',
                fontSize: 26,
                animation: `${nudge} 4s ease-in-out infinite`,
              },
              // Still while pointed at: it has the person's attention already.
              '&:hover .MuiSvgIcon-root': { animation: 'none', transform: 'translateY(2px)' },
              '&:active': { transform: 'scale(0.96)' },
              '@media (prefers-reduced-motion: reduce)': {
                animation: 'none',
                transition: 'none',
                '& .MuiSvgIcon-root': { animation: 'none', transition: 'none' },
              },
            }}
          >
            <GetAppRounded />
          </Fab>
        </Tooltip>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="get-app-title"
      >
        <DialogTitle id="get-app-title" sx={{ pr: 7 }}>
          Get the app
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, fontWeight: 400 }}>
            The same MATZ Daily Log as the website, on your phone or computer. It updates by itself.
          </Typography>
          <IconButton
            aria-label="Close"
            onClick={() => setOpen(false)}
            sx={{ position: 'absolute', right: 12, top: 12 }}
          >
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            <ComputerOption app={app} />
            <Option
              icon={<Android />}
              title="Android phone: download the app"
              action={
                <Box>
                  <Button
                    component="a"
                    href={ANDROID_APP_PATH}
                    download="matz-daily-log.apk"
                    onClick={app.downloaded}
                    variant="outlined"
                    startIcon={<FileDownloadOutlined />}
                  >
                    Download Android app
                  </Button>
                </Box>
              }
            >
              Download the file and open it. Android asks once to allow installing from this source.
              Needs Android 7.0 or newer.
            </Option>
            <IphoneOption app={app} />
          </Stack>
        </DialogContent>
      </Dialog>
    </>
  );
}
