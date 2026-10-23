import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { SHOW_ALL_CHOICE } from '../../components/data/ListToolbar';
import { useTeamOptions } from '../../api/hooks/teams.api';

/**
 * The team an Admin is looking at (D20). `required` for views of one team (the Team area);
 * otherwise "All teams" is a choice (the Company Dashboard, ADM01).
 */
export function TeamFilter({
  value,
  onChange,
  required = false,
}: {
  value: string;
  onChange: (teamId: string) => void;
  required?: boolean;
}) {
  const teams = useTeamOptions();
  return (
    <TextField
      select
      size="small"
      label="Team"
      // Until the teams load, the chosen id has no matching option to show.
      value={teams.data ? value : ''}
      onChange={(event) => onChange(event.target.value)}
      disabled={!teams.data}
      // `required` would add a red asterisk, which reads as a form-validation error rather than
      // "pick one to see its dashboard" — the empty state below already says that in words.
      slotProps={required ? undefined : SHOW_ALL_CHOICE}
      sx={{ minWidth: { xs: '100%', sm: 200 } }}
    >
      {!required && <MenuItem value="">All teams</MenuItem>}
      {(teams.data ?? []).map((team) => (
        <MenuItem key={team.id} value={team.id}>
          {team.name}
        </MenuItem>
      ))}
    </TextField>
  );
}
