import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { ProfileDto, ProfileSkillRow } from '@matz/shared';
import { useId, useState } from 'react';
import { StatusChip } from '../../../components/data/StatusChip';
import { EmptyState } from '../../../components/feedback/EmptyState';
import { formatCalendarDate, formatHours } from '../../../utils/format/format';
import { shortDate } from '../profile-format';

/** Skills shown before "Show all": enough to see recent progress without a wall of rows. */
const FIRST_SKILLS = 8;

function SkillRow({ skill, mostHours }: { skill: ProfileSkillRow; mostHours: number }) {
  const done = skill.completedOn !== null && skill.hoursToComplete !== null;
  return (
    <Box
      component="li"
      sx={{
        display: 'grid',
        gap: 0.75,
        p: 2,
        borderTop: 1,
        borderColor: 'divider',
        '&:first-of-type': { borderTop: 0 },
      }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Typography sx={{ fontWeight: 700 }}>{skill.skill.name}</Typography>
        {skill.category && <Chip size="small" variant="outlined" label={skill.category} />}
        <Box sx={{ ml: 'auto' }}>
          <StatusChip
            tone={done ? 'positive' : 'progress'}
            label={done ? 'Completed' : 'In progress'}
          />
        </Box>
      </Box>
      <Typography variant="body2">
        {done && skill.completedOn !== null && skill.hoursToComplete !== null
          ? `Completed ${formatCalendarDate(skill.completedOn)} after ${formatHours(skill.hoursToComplete)} hours`
          : `${formatHours(skill.hours)} hours so far`}
      </Typography>
      <LinearProgress
        aria-hidden
        variant="determinate"
        value={mostHours > 0 ? (skill.hours / mostHours) * 100 : 0}
        sx={{ height: 6, borderRadius: 3 }}
      />
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {skill.sessions} {skill.sessions === 1 ? 'session' : 'sessions'} · first{' '}
        {shortDate(skill.firstLogged)}, last {shortDate(skill.lastLogged)}
        {done && skill.hoursToComplete !== null && skill.hours > skill.hoursToComplete
          ? ` · ${formatHours(skill.hours - skill.hoursToComplete)} more hours since`
          : ''}
      </Typography>
    </Box>
  );
}

/**
 * The skills someone has logged learning time against, as of the end of the period: which are
 * finished, which are open, and how long each took. A skill finishes with the first entry marked
 * Completed (D02). There are no ratings or levels, because nobody records them.
 */
export function SkillsCard({ profile }: { profile: ProfileDto }) {
  const { skills, asOf } = profile;
  const titleId = useId();
  const [showAll, setShowAll] = useState(false);
  const completed = skills.filter((skill) => skill.completedOn !== null).length;
  const shown = showAll ? skills : skills.slice(0, FIRST_SKILLS);
  const mostHours = Math.max(0, ...skills.map((skill) => skill.hours));

  return (
    <Paper variant="outlined" component="section" aria-labelledby={titleId}>
      <Box sx={{ p: 2.5 }}>
        <Typography variant="h3" component="h2" id={titleId}>
          Skills and learning
        </Typography>
        <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary' }}>
          {skills.length === 0
            ? `Learning time logged up to ${formatCalendarDate(asOf)}.`
            : `${completed} completed and ${skills.length - completed} in progress, from all learning time logged up to ${formatCalendarDate(asOf)}. Most recent first.`}
        </Typography>
      </Box>
      {skills.length === 0 ? (
        <EmptyState title="No learning time has been logged yet." />
      ) : (
        <>
          <Box component="ul" aria-label="Skills" sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {shown.map((skill) => (
              <SkillRow key={skill.skill.id} skill={skill} mostHours={mostHours} />
            ))}
          </Box>
          {skills.length > FIRST_SKILLS && (
            <Box sx={{ p: 1.5, borderTop: 1, borderColor: 'divider', textAlign: 'center' }}>
              <Button onClick={() => setShowAll((previous) => !previous)}>
                {showAll ? 'Show fewer skills' : `Show all ${skills.length} skills`}
              </Button>
            </Box>
          )}
        </>
      )}
    </Paper>
  );
}
