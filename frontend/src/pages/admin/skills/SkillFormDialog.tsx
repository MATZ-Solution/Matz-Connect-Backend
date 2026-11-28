import { zodResolver } from '@hookform/resolvers/zod';
import { categorySchema, friendlyErrorMap, nameSchema, type SkillDto } from '@matz/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useNotify } from '../../../components/feedback/Notifier';
import { FormDialog } from '../../../components/forms/FormDialog';
import { FormTextField } from '../../../components/forms/fields';
import { applyServerErrors } from '../../../components/forms/server-errors';
import { skillResource } from '../../../api/hooks/skills.api';

const skillFormSchema = z.object({ name: nameSchema, category: categorySchema });

/**
 * Add a company skill (DEC-068), or edit any skill's name and category (ADM11). Status changes are
 * row actions.
 */
export function SkillFormDialog({
  skill,
  onClose,
}: {
  /** The skill to edit; none to add a company skill. */
  skill?: SkillDto;
  onClose: () => void;
}) {
  const notify = useNotify();
  const create = skillResource.useCreate();
  const update = skillResource.useUpdate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(skillFormSchema, { error: friendlyErrorMap }),
    defaultValues: { name: skill?.name ?? '', category: skill?.category ?? '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      if (skill) await update.mutateAsync({ id: skill.id, changes: values });
      else await create.mutateAsync(values);
      notify(`${values.name} was ${skill ? 'updated' : 'added'}.`);
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['name', 'category']));
    }
  });

  return (
    <FormDialog
      open
      title={skill ? 'Edit skill' : 'Add company skill'}
      submitLabel={skill ? 'Save' : 'Add skill'}
      isSubmitting={isSubmitting}
      error={formError}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <FormTextField control={control} name="name" label="Skill name" autoFocus />
      <FormTextField
        control={control}
        name="category"
        label="Category"
        helperText='For example "AI / ML" or "MERN / Dev". Use the same spelling as other skills in the group.'
      />
    </FormDialog>
  );
}
