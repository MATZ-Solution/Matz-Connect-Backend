import Alert, { type AlertColor } from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { TAB_BAR_SPACE } from '../layout/tab-bar';

interface Notification {
  id: number;
  message: string;
  severity: AlertColor;
}

type Notify = (message: string, severity?: AlertColor) => void;

const NotifierContext = createContext<Notify | null>(null);

const AUTO_HIDE_MS = 6000;

/** Short confirmation or error messages after every save, change or failure (UI04). */
export function NotifierProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Notification | null>(null);
  const [open, setOpen] = useState(false);

  const notify = useCallback<Notify>((message, severity = 'success') => {
    setCurrent({ id: Date.now(), message, severity });
    setOpen(true);
  }, []);

  const value = useMemo(() => notify, [notify]);

  return (
    <NotifierContext value={value}>
      {children}
      <Snackbar
        key={current?.id}
        open={open}
        autoHideDuration={AUTO_HIDE_MS}
        onClose={(_event, reason) => {
          if (reason !== 'clickaway') setOpen(false);
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        // Above the phone's tab bar.
        sx={{ bottom: { xs: TAB_BAR_SPACE, md: 24 } }}
      >
        <Alert
          onClose={() => setOpen(false)}
          severity={current?.severity ?? 'success'}
          variant="filled"
          sx={{ width: '100%', maxWidth: 560 }}
        >
          {current?.message}
        </Alert>
      </Snackbar>
    </NotifierContext>
  );
}

export function useNotify(): Notify {
  const notify = useContext(NotifierContext);
  if (!notify) throw new Error('useNotify must be used inside <NotifierProvider>');
  return notify;
}
