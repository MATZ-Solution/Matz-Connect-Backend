import InstallMobileRounded from '@mui/icons-material/InstallMobileRounded';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import type { InstallKind } from './useInstallApp';

/**
 * "Install app" for the top-right of the screen (DEC-033). It installs the website as an app on a
 * phone or computer, with no store and nothing to download by hand. On an iPhone, which has no
 * install prompt, it explains the two taps instead.
 */
export function InstallAppButton({
  kind,
  onInstall,
}: {
  kind: InstallKind;
  onInstall: () => Promise<void>;
}) {
  const [helpOpen, setHelpOpen] = useState(false);
  if (!kind) return null;

  return (
    <>
      <Button
        variant="outlined"
        size="small"
        startIcon={<InstallMobileRounded />}
        onClick={() => (kind === 'ios' ? setHelpOpen(true) : void onInstall())}
      >
        Install app
      </Button>
      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} aria-labelledby="install-title">
        <DialogTitle id="install-title">Install on your iPhone or iPad</DialogTitle>
        <DialogContent>
          <Typography component="ol" sx={{ pl: 2.5, m: 0 }}>
            <li>Tap the Share button in Safari.</li>
            <li>Choose &ldquo;Add to Home Screen&rdquo;, then tap Add.</li>
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHelpOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
