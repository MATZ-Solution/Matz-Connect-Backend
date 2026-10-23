import { zodResolver } from '@hookform/resolvers/zod';
import { createTeamSchema, friendlyErrorMap, type TeamDto } from '@matz/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNotify } from '../../../components/feedback/Notifier';
import { FormDialog } from '../../../components/forms/FormDialog';
import { FormTextField } from '../../../components/forms/fields';
import { applyServerErrors } from '../../../components/forms/server-errors';
import { teamResource } from '../../../api/hooks/teams.api';

/** Add a team, or rename one (ADM09). */
export function TeamFormDialog({ team, onClose }: { team: TeamDto | null; onClose: () => void }) {
  const notify = useNotify();
  const create = teamResource.useCreate();
  const update = teamResource.useUpdate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(createTeamSchema, { error: friendlyErrorMap }),
    defaultValues: { name: team?.name ?? '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      if (team) {
        await update.mutateAsync({ id: team.id, changes: values });
        notify(`Team renamed to ${values.name}.`);
      } else {
        await create.mutateAsync(values);
        notify(`${values.name} was added.`);
      }
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['name']));
    }
  });

  return (
    <FormDialog
      open
      title={team ? 'Rename team' : 'Add team'}
      submitLabel={team ? 'Save' : 'Add team'}
      isSubmitting={isSubmitting}
      error={formError}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <FormTextField control={control} name="name" label="Team name" autoFocus />
    </FormDialog>
  );
}
