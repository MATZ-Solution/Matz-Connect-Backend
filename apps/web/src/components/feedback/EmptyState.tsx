import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

/** UI06: an empty list explains what to do next instead of showing nothing. */
export function EmptyState({
  icon,
  title,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Box sx={{ py: 6, px: 3, textAlign: 'center', color: 'text.secondary' }}>
      {icon && <Box sx={{ mb: 1.5, '& svg': { fontSize: 40, opacity: 0.6 } }}>{icon}</Box>}
      <Typography variant="body1">{title}</Typography>
      {action && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Box>
  );
}
