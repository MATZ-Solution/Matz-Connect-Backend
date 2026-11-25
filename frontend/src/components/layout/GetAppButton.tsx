import Android from '@mui/icons-material/Android';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import DesktopWindowsOutlined from '@mui/icons-material/DesktopWindowsOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import GetAppRounded from '@mui/icons-material/GetAppRounded';
import PhoneIphoneOutlined from '@mui/icons-material/PhoneIphoneOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { useState } from 'react';
import type { InstallApp } from './useInstallApp';

/** The Android app file, served from the site itself (DEC-035). */
export const ANDROID_APP_PATH = '/downloads/matz-daily-log.apk';

function Option({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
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
        {action}
      </Stack>
    </Box>
  );
}

function ThisDevice({ app }: { app: InstallApp }) {
  if (app.installed) {
    return (
      <Option icon={<CheckCircleRounded />} title="Installed on this device">
        Open MATZ Daily Log from your Start menu, desktop or home screen.
      </Option>
    );
  }
  if (app.canPrompt) {
    return (
      <Option
        icon={<DesktopWindowsOutlined />}
        title="Install on this computer or phone"
        action={
          <Box>
            <Button
              variant="contained"
              startIcon={<GetAppRounded />}
              onClick={() => void app.install()}
            >
              Install on this device
            </Button>
          </Box>
        }
      >
        Opens in its own window with its own icon, and always matches the website.
      </Option>
    );
  }
  return (
    <Option icon={<DesktopWindowsOutlined />} title="Install on this computer">
      In Chrome or Edge, select the install icon at the right end of the address bar, or open the
      browser menu and choose Install{app.outcome === 'dismissed' ? ' (you closed the prompt)' : ''}
      . Firefox and Safari on a computer cannot install it; use the website.
    </Option>
  );
}

/**
 * "Get the app" for the top right of the screen (DEC-035). It stays on screen however many times
 * it is used, and opens every way to get the app: install from the browser (computer and phone),
 * the Android app file, and the steps for an iPhone, where the browser has no install prompt.
 */
export function GetAppButton({ app }: { app: InstallApp }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="contained"
        size="small"
        startIcon={<GetAppRounded />}
        onClick={() => setOpen(true)}
        sx={{
          borderRadius: 999,
          px: 2,
          fontWeight: 700,
          textTransform: 'none',
          boxShadow: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        Get the app
      </Button>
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
            <ThisDevice app={app} />
            <Option
              icon={<Android />}
              title="Android phone: download the app"
              action={
                <Box>
                  <Button
                    component="a"
                    href={ANDROID_APP_PATH}
                    download="matz-daily-log.apk"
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
            <Option icon={<PhoneIphoneOutlined />} title="iPhone and iPad">
              In Safari, tap the Share button, then choose Add to Home Screen, then tap Add.
            </Option>
          </Stack>
        </DialogContent>
      </Dialog>
    </>
  );
}
