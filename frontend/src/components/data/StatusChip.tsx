import Chip, { type ChipProps } from '@mui/material/Chip';
import type {
  AuditAction,
  EmployeeStatus,
  EntryStatus,
  ProjectStatus,
  SkillStatus,
  TeamStatus,
} from '@matz/shared';

export type StatusTone = 'positive' | 'progress' | 'attention' | 'neutral';

const TONE_STYLES: Readonly<Record<StatusTone, Pick<ChipProps, 'color' | 'variant'>>> = {
  positive: { color: 'success', variant: 'outlined' },
  progress: { color: 'info', variant: 'outlined' },
  attention: { color: 'warning', variant: 'outlined' },
  neutral: { color: 'default', variant: 'outlined' },
};

/**
 * How each status reads, per kind of record: "Completed" is a finished task on an entry but an
 * archived project. The label always carries the meaning too, never colour alone (UI, WCAG).
 */
export const STATUS_TONES = {
  employee: { onboarding: 'progress', active: 'positive', deactivated: 'neutral' },
  team: { active: 'positive', inactive: 'neutral' },
  project: {
    active: 'positive',
    starting: 'progress',
    reviving: 'progress',
    dormant: 'attention',
    completed: 'neutral',
  },
  skill: { active: 'positive', inactive: 'neutral' },
  entry: {
    completed: 'positive',
    in_progress: 'progress',
    ongoing: 'progress',
    blocked: 'attention',
    not_started: 'neutral',
  },
} as const satisfies {
  employee: Record<EmployeeStatus, StatusTone>;
  team: Record<TeamStatus, StatusTone>;
  project: Record<ProjectStatus, StatusTone>;
  skill: Record<SkillStatus, StatusTone>;
  entry: Record<EntryStatus, StatusTone>;
};

/**
 * How much each audit-log change deserves a second look (D11): what removes or changes someone's
 * access or record stands out, what only restores or informs stays quiet. The label says it too.
 */
export const AUDIT_TONES = {
  'employee.role_changed': 'attention',
  'employee.team_changed': 'progress',
  'employee.deactivated': 'attention',
  'employee.reactivated': 'positive',
  'employee.password_reset_sent': 'neutral',
  'employee.invitation_resent': 'neutral',
  'employee.password_set': 'attention',
  'entry.corrected': 'progress',
  'entry.deleted': 'attention',
} as const satisfies Record<AuditAction, StatusTone>;

export function StatusChip({ label, tone }: { label: string; tone: StatusTone }) {
  const style = TONE_STYLES[tone];
  const colour = style.color === 'default' ? undefined : style.color;
  return (
    <Chip
      size="small"
      label={label}
      {...style}
      // A soft fill of the status colour, with the text a shade stronger so it stays readable.
      sx={[
        // One width for every status, so a column of them lines up (DEC-061); a longer label,
        // as in the audit log, still grows.
        { minWidth: '6.75rem' },
        colour !== undefined &&
          ((theme) => ({
            bgcolor: `rgba(var(--mui-palette-${colour}-mainChannel) / 0.12)`,
            color: `var(--mui-palette-${colour}-dark)`,
            ...theme.applyStyles('dark', { color: `var(--mui-palette-${colour}-light)` }),
          })),
      ]}
    />
  );
}
