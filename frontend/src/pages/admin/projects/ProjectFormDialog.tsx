import { zodResolver } from '@hookform/resolvers/zod';
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  createProjectSchema,
  friendlyErrorMap,
  isProjectOpen,
  toOptions,
  type ProjectDto,
} from '@matz/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ConfirmDialog } from '../../../components/feedback/ConfirmDialog';
import { useNotify } from '../../../components/feedback/Notifier';
import { FormDialog } from '../../../components/forms/FormDialog';
import { changedFields } from '../../../components/forms/changed-fields';
import { FormSelectField, FormTextField } from '../../../components/forms/fields';
import { applyServerErrors } from '../../../components/forms/server-errors';
import { teamChoices } from '../teams/team-options';
import { useTeamOptions } from '../../../api/hooks/teams.api';
import { projectResource } from '../../../api/hooks/projects.api';

type ProjectFormValues = z.output<typeof createProjectSchema>;

const STATUS_OPTIONS = toOptions(PROJECT_STATUSES, PROJECT_STATUS_LABELS);

/** Add a project, or edit its name, team and status (ADM10). Closing a project asks first (UI05). */
export function ProjectFormDialog({
  project,
  onClose,
}: {
  project: ProjectDto | null;
  onClose: () => void;
}) {
  const notify = useNotify();
  const teams = useTeamOptions();
  const create = projectResource.useCreate();
  const update = projectResource.useUpdate();
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingClose, setPendingClose] = useState<ProjectFormValues | null>(null);
  // Saving can start from the confirmation dialog, outside react-hook-form's own submit state.
  const [isSaving, setIsSaving] = useState(false);
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(createProjectSchema, { error: friendlyErrorMap }),
    defaultValues: {
      name: project?.name ?? '',
      teamId: project?.team.id ?? '',
      status: project?.status ?? 'active',
    },
  });

  const save = async (values: ProjectFormValues) => {
    setFormError(null);
    setIsSaving(true);
    try {
      if (project) {
        const changes = changedFields(values, {
          name: project.name,
          teamId: project.team.id,
          status: project.status,
        });
        if (Object.keys(changes).length > 0) await update.mutateAsync({ id: project.id, changes });
        notify(`${values.name} was updated.`);
      } else {
        await create.mutateAsync(values);
        notify(`${values.name} was added.`);
      }
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['name', 'teamId', 'status']));
    } finally {
      setIsSaving(false);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    const closesProject = project && isProjectOpen(project.status) && !isProjectOpen(values.status);
    if (closesProject) setPendingClose(values);
    else await save(values);
  });

  return (
    <>
      <FormDialog
        open
        title={project ? 'Edit project' : 'Add project'}
        submitLabel={project ? 'Save' : 'Add project'}
        isSubmitting={isSubmitting || isSaving}
        error={formError}
        onSubmit={onSubmit}
        onClose={onClose}
      >
        <FormTextField control={control} name="name" label="Project name" autoFocus />
        <FormSelectField
          control={control}
          name="teamId"
          label="Team"
          options={teamChoices(teams.data, project?.team ?? null)}
          helperText={teams.isError ? 'Teams could not be loaded. Close and try again.' : undefined}
        />
        <FormSelectField
          control={control}
          name="status"
          label="Status"
          options={STATUS_OPTIONS}
          helperText="Only Active, Starting and Reviving projects accept new time entries."
        />
      </FormDialog>
      <ConfirmDialog
        open={pendingClose !== null}
        title={`Mark ${project?.name ?? 'project'} as ${pendingClose ? PROJECT_STATUS_LABELS[pendingClose.status] : ''}?`}
        message="Employees will no longer be able to log time against it. Its history stays in reports."
        confirmLabel="Save"
        isWorking={isSaving}
        onConfirm={() => {
          if (!pendingClose) return;
          // The dialog stays open, showing progress, until the save finishes.
          void save(pendingClose).finally(() => setPendingClose(null));
        }}
        onCancel={() => setPendingClose(null)}
      />
    </>
  );
}
