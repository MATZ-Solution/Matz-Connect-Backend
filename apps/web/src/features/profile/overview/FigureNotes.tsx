import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

const NOTES: readonly [term: string, meaning: string][] = [
  [
    'Worked hours',
    'Every entry type except Leave/Off. Bench and Meeting count as worked time (D17).',
  ],
  [
    'Days logged',
    'Monday to Friday days with at least one entry, leave included, out of the Monday to Friday days so far. Weekend work counts in the hours but not here. Public holidays are not taken out, so one counts as a day not logged.',
  ],
  [
    'Compared with before',
    'The same number of days directly before the period, for this person only. Nobody is compared with anyone else.',
  ],
  [
    'Skills',
    'A skill is completed by the first learning entry marked Completed. The hours it took are the hours logged up to and including that entry (D02). There are no ratings or levels.',
  ],
  [
    'Who sees this',
    'The person, their Team Lead (only the work logged in that team) and Admins. Colleagues cannot see it (Section 2).',
  ],
];

/**
 * Says what each figure means and what it does not, because logged hours are not a measure of
 * quality or output, and a page about a person should never be read as a score.
 */
export function FigureNotes() {
  return (
    <Box
      component="details"
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.paper',
        px: 2.5,
        py: 1,
      }}
    >
      <Typography component="summary" sx={{ cursor: 'pointer', fontWeight: 600, py: 1 }}>
        How these figures are worked out
      </Typography>
      <Box component="dl" sx={{ m: 0, pb: 1.5, display: 'grid', gap: 1.5 }}>
        {NOTES.map(([term, meaning]) => (
          <Box key={term}>
            <Typography component="dt" variant="body2" sx={{ fontWeight: 700 }}>
              {term}
            </Typography>
            <Typography component="dd" variant="body2" sx={{ m: 0, color: 'text.secondary' }}>
              {meaning}
            </Typography>
          </Box>
        ))}
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          This is a record of what was logged, not a score. Hours logged say nothing about the
          quality or the results of the work.
        </Typography>
      </Box>
    </Box>
  );
}
