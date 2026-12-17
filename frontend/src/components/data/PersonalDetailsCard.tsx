import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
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

/** Whole years between a YYYY-MM-DD birth date and today, counted without time zones. */
export function ageOn(birth: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4));
  return today.slice(5) < birth.slice(5) ? years - 1 : years;
}

const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

/**
 * DEC-089: one fact about a person: a bold label with its value underneath, packed closely like a
 * record sheet. The label and value are a description list's term and definition, for screen readers.
 */
export function InfoTile({
  label,
  wide,
  children,
}: {
  label: string;
  /** Spans the whole row, for long values such as an address. */
  wide?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Box sx={{ gridColumn: wide ? '1 / -1' : undefined, minWidth: 0 }}>
      <Typography
        id={id}
        component="dt"
        role="term"
        aria-label={label}
        variant="body2"
        sx={{ display: 'block', fontWeight: 600 }}
      >
        {label}
      </Typography>
      <Typography
        component="dd"
        role="definition"
        aria-labelledby={id}
        variant="body2"
        sx={{ m: 0, mt: 0.25, color: 'text.secondary', overflowWrap: 'anywhere' }}
      >
        {children}
      </Typography>
    </Box>
  );
}

/** The grid the facts sit in: one column on phones, two on tablets, three on wider screens. */
export const INFO_GRID_SX = {
  m: 0,
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)' },
  columnGap: 4,
  rowGap: 2,
} as const;

/** A titled group of facts, with a thin rule between groups. */
export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <Box
      component="section"
      aria-labelledby={id}
      sx={{ '& + &': { mt: 2.5, pt: 2.5, borderTop: 1, borderColor: 'divider' } }}
    >
      <Typography
        id={id}
        component="h3"
        variant="subtitle2"
        sx={{ color: 'primary.main', fontWeight: 600, mb: 1.5 }}
      >
        {title}
      </Typography>
      <Box component="dl" sx={INFO_GRID_SX}>
        {children}
      </Box>
    </Box>
  );
}

export const orMissing = (value: string | null | undefined) =>
  value || (
    <Box component="span" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
      {MISSING}
    </Box>
  );

function CnicValue({ cnic }: { cnic: string }) {
  const [shown, setShown] = useState(false);
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {shown ? cnic : maskCnic(cnic)}
      </Box>
      <Tooltip title={shown ? 'Hide CNIC' : 'Show CNIC'}>
        <IconButton
          size="small"
          aria-label={shown ? 'Hide CNIC' : 'Show CNIC'}
          aria-pressed={shown}
          onClick={() => setShown((value) => !value)}
          sx={{ my: -0.75 }}
        >
          {shown ? (
            <VisibilityOffOutlined fontSize="small" />
          ) : (
            <VisibilityOutlined fontSize="small" />
          )}
        </IconButton>
      </Tooltip>
    </Box>
  );
}

/** The personal tiles, shared by the employee's own card and the Admin's Details tab. */
export function PersonalDetailsTiles({
  details,
  showEmployeeId = true,
}: {
  details: PersonalDetailsDto;
  showEmployeeId?: boolean;
}) {
  const { cnic, phone, dateOfBirth } = details;
  return (
    <>
      {showEmployeeId && <InfoTile label="Employee ID">{orMissing(details.employeeCode)}</InfoTile>}
      <InfoTile label="CNIC">{cnic ? <CnicValue cnic={cnic} /> : orMissing(null)}</InfoTile>
      <InfoTile label="Contact number">
        {phone ? (
          <Link href={`tel:${phone.replace(/-/g, '')}`} underline="hover">
            {phone}
          </Link>
        ) : (
          orMissing(null)
        )}
      </InfoTile>
      <InfoTile label="Date of birth">
        {dateOfBirth ? (
          <>
            {formatCalendarDate(dateOfBirth)}
            <Box component="span" sx={{ color: 'text.disabled' }}>
              {` · ${ageOn(dateOfBirth, localToday())} years`}
            </Box>
          </>
        ) : (
          orMissing(null)
        )}
      </InfoTile>
      <InfoTile label="Current address" wide>
        {orMissing(details.currentAddress)}
      </InfoTile>
      <InfoTile label="Permanent address" wide>
        {orMissing(details.permanentAddress)}
      </InfoTile>
    </>
  );
}

/**
 * DEC-086, DEC-089: a person's ID and personal details, to read. The CNIC shows only its first
 * and last digits until "Show" is pressed. Changing anything is the Admin's, through Edit.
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
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
          mb: 2,
        }}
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
      <Box component="dl" sx={INFO_GRID_SX}>
        <PersonalDetailsTiles details={details} />
      </Box>
    </Paper>
  );
}
