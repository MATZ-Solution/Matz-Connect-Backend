import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import { ErrorState } from '../../../components/feedback/ErrorState';
import { ReportFilterBar } from '../../reports/components/ReportFilterBar';
import type { ReportFilters } from '../../../api/hooks/reports.api';
import { useProfile, type ProfileSubject } from '../../../api/hooks/profile.api';
import { ActivityCalendar } from './ActivityCalendar';
import { BurndownCard } from './BurndownCard';
import { FigureNotes } from './FigureNotes';
import { ProfileHeader } from './ProfileHeader';
import { ProfileSummary } from './ProfileSummary';
import { ProjectsCard } from './ProjectsCard';
import { SkillsCard } from './SkillsCard';
import { TimeSpentCard } from './TimeSpentCard';

function ProfileSkeleton() {
  return (
    <Stack spacing={3} role="status" aria-label="Loading the overview">
      <Skeleton variant="rounded" height={128} />
      <Skeleton variant="rounded" height={104} />
      <Skeleton variant="rounded" height={320} />
    </Stack>
  );
}

/**
 * One person's logged work and learning (EMP18, TL06, ADM16): who they are, the period's figures,
 * where the time went, day by day, projects, and skills. Everyone sees the same thing about a
 * person, so what a Team Lead sees is what the person sees about themselves; the Admin's view
 * adds the burndown chart (DEC-041).
 */
export function ProfileOverview({
  subject,
  filters,
  onFiltersChange,
  showBurndown = false,
}: {
  subject: ProfileSubject;
  filters: ReportFilters;
  onFiltersChange: (changes: ReportFilters) => void;
  /** DEC-041: the burndown chart is part of the Admin's view of an employee only. */
  showBurndown?: boolean;
}) {
  const profile = useProfile(subject, filters);
  const { data } = profile;
  if (profile.error && !data) {
    return <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />;
  }
  if (!data) return <ProfileSkeleton />;

  return (
    <Stack
      spacing={3}
      aria-busy={profile.isFetching}
      sx={{ opacity: profile.isPlaceholderData ? 0.6 : 1, transition: 'opacity 150ms' }}
    >
      <ProfileHeader profile={data} />
      <ReportFilterBar filters={filters} onChange={onFiltersChange} range={data.range} />
      <ProfileSummary profile={data} />
      {showBurndown && <BurndownCard profile={data} />}
      <TimeSpentCard profile={data} />
      <ActivityCalendar profile={data} />
      <ProjectsCard profile={data} />
      <SkillsCard profile={data} />
      <FigureNotes />
    </Stack>
  );
}
