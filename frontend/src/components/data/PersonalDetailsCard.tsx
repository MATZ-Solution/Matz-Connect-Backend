import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { PersonalDetailsDto } from '@matz/shared';
import { useId, useState, type ReactNode } from 'react';
import { formatCalendarDate } from '../../utils/format/format';

const MISSING = 'Not added yet';

/** The middle seven digits of a CNIC hidden, as ID numbers usually are on screen. */
export function maskCnic(cnic: string): string {
  return cnic.replace(/^(\d{5})-\d{7}-(\d)$/, '$1-•••••••-$2');
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '160px 1fr' },
        gap: { xs: 0.25, sm: 2 },
        py: 1.25,
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      <Typography
        id={id}
        component="dt"
        role="term"
        aria-label={label}
        variant="body2"
        sx={{ color: 'text.secondary' }}
      >
        {label}
      </Typography>
      <Typography
        component="dd"
        role="definition"
        aria-labelledby={id}
        sx={{ m: 0, fontWeight: 500, overflowWrap: 'anywhere' }}
      >
        {children}
      </Typography>
    </Box>
  );
}

const orMissing = (value: string | null) =>
  value ?? (
    <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>
      {MISSING}
    </Box>
  );

/**
 * DEC-086: a person's ID and personal details, to read. The CNIC shows only its first and last
 * digits until "Show" is pressed. Changing anything is the Admin's, through Edit.
 */
export function PersonalDetailsCard({
  details,
  note,
  action,
}: {
  details: PersonalDetailsDto;
  /** A line under the title, such as who can correct the details. */
  note?: string;
  /** A button beside the title, such as the Admin's Edit. */
  action?: ReactNode;
}) {
  const [showCnic, setShowCnic] = useState(false);
  const { cnic } = details;

  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Box
        sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}
      >
        <Box>
          <Typography variant="h2">Personal details</Typography>
          {note && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
              {note}
            </Typography>
          )}
        </Box>
        {action}
      </Box>
      <Box component="dl" sx={{ m: 0, mt: 2 }}>
        <Row label="Employee ID">{orMissing(details.employeeCode)}</Row>
        <Row label="CNIC">
          {cnic ? (
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
              <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {showCnic ? cnic : maskCnic(cnic)}
              </Box>
              <Tooltip title={showCnic ? 'Hide CNIC' : 'Show CNIC'}>
                <IconButton
                  size="small"
                  aria-label={showCnic ? 'Hide CNIC' : 'Show CNIC'}
                  aria-pressed={showCnic}
                  onClick={() => setShowCnic((shown) => !shown)}
                >
                  {showCnic ? (
                    <VisibilityOffOutlined fontSize="small" />
                  ) : (
                    <VisibilityOutlined fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>
            </Box>
          ) : (
            orMissing(null)
          )}
        </Row>
        <Row label="Contact number">{orMissing(details.phone)}</Row>
        <Row label="Current address">{orMissing(details.currentAddress)}</Row>
        <Row label="Permanent address">{orMissing(details.permanentAddress)}</Row>
        <Row label="Date of birth">
          {orMissing(details.dateOfBirth ? formatCalendarDate(details.dateOfBirth) : null)}
        </Row>
      </Box>
    </Paper>
  );
}
