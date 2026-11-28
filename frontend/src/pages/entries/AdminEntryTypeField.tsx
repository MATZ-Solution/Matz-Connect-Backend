import AddRounded from '@mui/icons-material/AddRounded';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import {
  ENTRY_TYPE_LABELS,
  createEntryCategorySchema,
  type EntityRef,
  type EntryData,
  type EntryInput,
} from '@matz/shared';
import { useState } from 'react';
import { useController, type Control } from 'react-hook-form';
import { ApiError } from '../../api/api-error';
import { useCreateEntryCategory, useRemoveEntryCategory } from '../../api/hooks/entries.api';
import { ChoiceGroup, type Choice } from '../../components/forms/ChoiceField';
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { ENTRY_TYPE_ICONS } from './entry-type-icons';

const CATEGORY_PREFIX = 'category:';

/** The "name a new category" box under Other. Saving it adds a tile and chooses it. */
function AddCategoryField({ onAdded }: { onAdded: (category: EntityRef) => void }) {
  const create = useCreateEntryCategory();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    const checked = createEntryCategorySchema.safeParse({ name });
    if (!checked.success) {
      setError(
        name.trim() ? (checked.error.issues[0]?.message ?? 'Choose another name') : 'Required',
      );
      return;
    }
    setError(null);
    try {
      const category = await create.mutateAsync(checked.data);
      setName('');
      onAdded(category);
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 409
          ? 'This category is already in the list.'
          : 'The category could not be added. Try again.',
      );
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1, mt: 1.5 }}>
      <TextField
        label="Save as a new category (optional)"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          // Enter adds the category; it must not submit the whole entry form.
          if (event.key === 'Enter') {
            event.preventDefault();
            void add();
          }
        }}
        error={Boolean(error)}
        helperText={error ?? 'It stays in your list until you remove it.'}
        size="small"
        fullWidth
      />
      <Button
        startIcon={<AddRounded />}
        variant="outlined"
        onClick={() => void add()}
        disabled={create.isPending}
        sx={{ flexShrink: 0, alignSelf: { sm: 'flex-start' }, minHeight: 40 }}
      >
        Add category
      </Button>
    </Box>
  );
}

/**
 * DEC-040: the Admin's entry type. "Talked with a team" and "Other" are permanent; between them
 * are the Admin's own categories, each with a small cross to remove it. A category is an Other
 * entry that carries its name.
 */
export function AdminEntryTypeField({
  control,
  categories,
  current,
}: {
  control: Control<EntryInput, unknown, EntryData>;
  categories: readonly EntityRef[];
  /** The category of the entry being edited, which may have been removed since. */
  current?: EntityRef | null | undefined;
}) {
  const type = useController({ control, name: 'entryType' });
  const category = useController({ control, name: 'categoryId' });
  const remove = useRemoveEntryCategory();
  const [removing, setRemoving] = useState<EntityRef | null>(null);

  const categoryId = typeof category.field.value === 'string' ? category.field.value : '';
  const value =
    type.field.value === 'other' && categoryId
      ? `${CATEGORY_PREFIX}${categoryId}`
      : (type.field.value ?? '');

  const choose = (choice: string) => {
    const isCategory = choice.startsWith(CATEGORY_PREFIX);
    type.field.onChange(isCategory ? 'other' : choice);
    category.field.onChange(isCategory ? choice.slice(CATEGORY_PREFIX.length) : null);
  };

  const fixed = (entryType: 'team_talk' | 'other'): Choice => {
    const Icon = ENTRY_TYPE_ICONS[entryType];
    return {
      value: entryType,
      label: ENTRY_TYPE_LABELS[entryType],
      icon: <Icon fontSize="small" />,
    };
  };
  const own: Choice[] = categories.map((item) => ({
    value: `${CATEGORY_PREFIX}${item.id}`,
    label: item.name,
    icon: <LabelOutlined fontSize="small" />,
    removeLabel: `Remove category ${item.name}`,
    onRemove: () => setRemoving(item),
  }));
  if (current && !categories.some((item) => item.id === current.id)) {
    own.push({
      value: `${CATEGORY_PREFIX}${current.id}`,
      label: `${current.name} (removed)`,
      icon: <LabelOutlined fontSize="small" />,
    });
  }

  const confirmRemoval = async () => {
    if (!removing) return;
    await remove.mutateAsync(removing.id);
    // The chosen category is gone, so the entry becomes a plain Other.
    if (categoryId === removing.id) category.field.onChange(null);
    setRemoving(null);
  };

  return (
    <Box>
      <ChoiceGroup
        label="Entry type"
        name="entryType"
        variant="tiles"
        value={value}
        onChange={choose}
        onBlur={type.field.onBlur}
        inputRef={type.field.ref}
        choices={[fixed('team_talk'), ...own, fixed('other')]}
        invalid={type.fieldState.invalid}
        helperText={type.fieldState.error?.message ?? category.fieldState.error?.message}
      />
      {type.field.value === 'other' && !categoryId && (
        <AddCategoryField
          onAdded={(added) => {
            type.field.onChange('other');
            category.field.onChange(added.id);
          }}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        title={`Remove ${removing?.name ?? 'category'}?`}
        message="It disappears from your choices for new entries. Past entries keep it."
        confirmLabel="Remove"
        tone="danger"
        isWorking={remove.isPending}
        onConfirm={() => void confirmRemoval()}
        onCancel={() => setRemoving(null)}
      />
    </Box>
  );
}
