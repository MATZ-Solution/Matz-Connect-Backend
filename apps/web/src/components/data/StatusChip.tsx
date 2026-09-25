import Chip, { type ChipProps } from '@mui/material/Chip';

type Tone = 'positive' | 'progress' | 'attention' | 'neutral';

const TONE_STYLES: Readonly<Record<Tone, Pick<ChipProps, 'color' | 'variant'>>> = {
  positive: { color: 'success', variant: 'outlined' },
  progress: { color: 'info', variant: 'outlined' },
  attention: { color: 'warning', variant: 'outlined' },
  neutral: { color: 'default', variant: 'outlined' },
};

/** How each stored status reads visually; the label always carries the meaning, not just colour. */
const STATUS_TONES: Readonly<Record<string, Tone>> = {
  active: 'positive',
  onboarding: 'progress',
  starting: 'progress',
  reviving: 'progress',
  dormant: 'attention',
  completed: 'neutral',
  inactive: 'neutral',
  deactivated: 'neutral',
};

export function StatusChip({ status, label }: { status: string; label: string }) {
  const tone = STATUS_TONES[status] ?? 'neutral';
  return <Chip size="small" label={label} {...TONE_STYLES[tone]} />;
}
