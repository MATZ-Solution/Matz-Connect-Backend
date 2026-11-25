import AddRounded from '@mui/icons-material/AddRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { nameSchema, type SkillOptionDto } from '@matz/shared';
import { useState } from 'react';
import { useCreateOwnSkill } from '../../api/hooks/entries.api';
import { ApiError } from '../../api/api-error';

/**
 * DEC-032: skills are personal, so a skill that is not in the list yet is added right here and
 * chosen straight away. It is the caller's own; no one else is offered it.
 */
export function AddSkillField({ onAdded }: { onAdded: (skill: SkillOptionDto) => void }) {
  const create = useCreateOwnSkill();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    const checked = nameSchema.safeParse(name);
    if (!checked.success) {
      setError(checked.error.issues[0]?.message ?? 'Enter a skill name');
      return;
    }
    setError(null);
    try {
      const skill = await create.mutateAsync({ name: checked.data });
      setName('');
      onAdded(skill);
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 409
          ? 'You already have a skill with this name. Choose it from the list.'
          : 'The skill could not be added. Try again.',
      );
    }
  };

  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
      <TextField
        label="Not in the list? Add a skill"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          // Enter adds the skill; it must not submit the whole entry form.
          if (event.key === 'Enter') {
            event.preventDefault();
            void add();
          }
        }}
        error={Boolean(error)}
        helperText={error ?? 'Only you will see it.'}
        size="small"
        fullWidth
      />
      <Button
        startIcon={<AddRounded />}
        onClick={() => void add()}
        disabled={create.isPending}
        sx={{ mt: 0.25, flexShrink: 0 }}
      >
        Add
      </Button>
    </Box>
  );
}
