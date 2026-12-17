import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import CakeOutlined from '@mui/icons-material/CakeOutlined';
import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined';
import HomeOutlined from '@mui/icons-material/HomeOutlined';
import LocationOnOutlined from '@mui/icons-material/LocationOnOutlined';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';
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
import { primaryTint } from '../../app/theme';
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
 * DEC-089: one fact about a person, as a labelled tile with an icon (Material Design 3's list
 * item). The label and value are a description list's term and definition, for screen readers.
 */
export function InfoTile({
  icon,
  label,
  wide,
  children,
}: {
  icon: ReactNode;
  label: string;
  /** Spans both columns, for long values such as an address. */
  wide?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Box
      sx={{
        gridColumn: wide ? '1 / -1' : undefined,
        display: 'flex',
        gap: 1.5,
        alignItems: 'flex-start',
        p: 1.5,
        borderRadius: 2,
        bgcolor: primaryTint(0.04),
        minWidth: 0,
      }}
    >
      <Box
        aria-hidden
        sx={{
          flex: 'none',
          width: 36,
          height: 36,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          color: 'primary.main',
          bgcolor: primaryTint(0.1),
          '& svg': { fontSize: 20 },
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography
          id={id}
          component="dt"
          role="term"
          aria-label={label}
          variant="caption"
          sx={{ display: 'block', color: 'text.secondary', fontWeight: 500 }}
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
    </Box>
  );
}

/** A titled grid of tiles: one column on phones, two from tablet width up. */
export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <Box component="section" aria-labelledby={id} sx={{ '& + &': { mt: 3 } }}>
      <Typography
        id={id}
        component="h3"
        variant="subtitle2"
        sx={{ color: 'primary.main', fontWeight: 600, mb: 1.5 }}
      >
        {title}
      </Typography>
      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          gap: 1.5,
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

export const orMissing = (value: string | null | undefined) =>
  value || (
    <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400, fontStyle: 'italic' }}>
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
      {showEmployeeId && (
        <InfoTile icon={<BadgeOutlined />} label="Employee ID">
          {orMissing(details.employeeCode)}
        </InfoTile>
      )}
      <InfoTile icon={<CreditCardOutlined />} label="CNIC">
        {cnic ? <CnicValue cnic={cnic} /> : orMissing(null)}
      </InfoTile>
      <InfoTile icon={<PhoneOutlined />} label="Contact number">
        {phone ? (
          <Link href={`tel:${phone.replace(/-/g, '')}`} underline="hover">
            {phone}
          </Link>
        ) : (
          orMissing(null)
        )}
      </InfoTile>
      <InfoTile icon={<CakeOutlined />} label="Date of birth">
        {dateOfBirth ? (
          <>
            {formatCalendarDate(dateOfBirth)}
            <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>
              {` · ${ageOn(dateOfBirth, localToday())} years`}
            </Box>
          </>
        ) : (
          orMissing(null)
        )}
      </InfoTile>
      <InfoTile icon={<LocationOnOutlined />} label="Current address" wide>
        {orMissing(details.currentAddress)}
      </InfoTile>
      <InfoTile icon={<HomeOutlined />} label="Permanent address" wide>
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
      <Box
        component="dl"
        sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}
      >
        <PersonalDetailsTiles details={details} />
      </Box>
    </Paper>
  );
}
