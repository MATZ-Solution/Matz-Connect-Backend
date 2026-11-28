import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { ProfileDto, ProfileSkillRow } from '@matz/shared';
import { useId, useState } from 'react';
import { StatusChip } from '../../../components/data/StatusChip';
import { EmptyState } from '../../../components/feedback/EmptyState';
import { formatCalendarDate, formatHours } from '../../../utils/format/format';
import { shortDate } from '../profile-format';

/** Skills shown before "Show all": enough to see recent progress without a wall of rows. */
const FIRST_SKILLS = 5;

function SkillRow({ skill }: { skill: ProfileSkillRow }) {
  const done = skill.completedOn !== null && skill.hoursToComplete !== null;
  const history = [
    skill.category,
    `${skill.sessions} ${skill.sessions === 1 ? 'session' : 'sessions'}`,
    `first ${shortDate(skill.firstLogged)}, last ${shortDate(skill.lastLogged)}`,
    done && skill.hoursToComplete !== null && skill.hours > skill.hoursToComplete
      ? `${formatHours(skill.hours - skill.hoursToComplete)} more since`
      : null,
  ].filter(Boolean);
  return (
    <Box component="li" sx={{ px: 2.5, py: 1.75, borderTop: 1, borderColor: 'divider' }}>
      <Box
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}
      >
        <Typography sx={{ fontWeight: 700, minWidth: 0 }}>{skill.skill.name}</Typography>
        <StatusChip
          tone={done ? 'positive' : 'progress'}
          label={done ? 'Completed' : 'In progress'}
        />
      </Box>
      <Typography variant="body2">
        {done && skill.completedOn !== null && skill.hoursToComplete !== null
          ? `Completed ${formatCalendarDate(skill.completedOn)} after ${formatHours(skill.hoursToComplete)}`
          : `${formatHours(skill.hours)} so far`}
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
        {history.join(' · ')}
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
              <SkillRow key={skill.skill.id} skill={skill} />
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
