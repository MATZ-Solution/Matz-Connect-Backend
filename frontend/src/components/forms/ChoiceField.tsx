import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import IconButton from '@mui/material/IconButton';
import type { Theme } from '@mui/material/styles';
import type { SystemStyleObject } from '@mui/system';
import { Fragment, useId, type ReactNode, type Ref } from 'react';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';
import { CONTROL_EDGE, PRIMARY_COLOUR, primaryTint } from '../../app/theme';

export interface Choice {
  value: string;
  label: string;
  icon?: ReactNode;
  /** Shows a small cross at the top right of the choice that removes it. */
  onRemove?: () => void;
  /** The cross's name for screen readers, e.g. "Remove category Hiring". */
  removeLabel?: string;
}

type Variant = 'tiles' | 'chips';

const LAYOUT: Readonly<Record<Variant, SystemStyleObject<Theme>>> = {
  // Two to a row on phones (DEC-049); three read at a glance on wider screens.
  tiles: {
    display: 'grid',
    gap: { xs: 0.75, sm: 1 },
    gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' },
  },
  chips: { display: 'flex', flexWrap: 'wrap', gap: 1 },
};

const SCROLLING_ROW: SystemStyleObject<Theme> = {
  flexWrap: { xs: 'nowrap', sm: 'wrap' },
  overflowX: { xs: 'auto', sm: 'visible' },
  scrollbarWidth: 'none',
  // Room for the focus ring, which scrolling would otherwise clip.
  p: { xs: 0.5, sm: 0 },
  m: { xs: -0.5, sm: 0 },
  '& > *': { flexShrink: 0 },
};

const SHAPE: Readonly<Record<Variant, SystemStyleObject<Theme>>> = {
  tiles: {
    minHeight: { xs: 64, sm: 52 },
    px: { xs: 0.75, sm: 1.5 },
    py: 1,
    borderRadius: 1,
    fontWeight: 600,
    flexDirection: { xs: 'column', sm: 'row' },
    justifyContent: { xs: 'center', sm: 'flex-start' },
    textAlign: { xs: 'center', sm: 'left' },
    gap: { xs: 0.5, sm: 1 },
    fontSize: { xs: '0.875rem', sm: '1rem' },
    lineHeight: 1.25,
  },
  chips: { minHeight: 36, px: 1.75, py: 0.5, borderRadius: 999, fontSize: '0.875rem' },
};

/** Lets "Admin/Documentation" break after its slash, not in the middle of a word. */
function breakAtSlashes(label: string): ReactNode {
  return label.split('/').map((part, index) => (
    <Fragment key={index}>
      {index > 0 && (
        <>
          /<wbr />
        </>
      )}
      {part}
    </Fragment>
  ));
}

/** Removes an element from view but not from screen readers. */
const VISUALLY_HIDDEN: SystemStyleObject<Theme> = {
  position: 'absolute',
  width: 1,
  height: 1,
  m: -1,
  p: 0,
  border: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

interface ChoiceGroupProps {
  label: string;
  /** Keep the label for assistive technology only, when the choices explain themselves. */
  hideLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** Reaches the first choice, so a form can move focus to the group. */
  inputRef?: Ref<HTMLInputElement>;
  choices: readonly Choice[];
  variant?: Variant;
  name?: string;
  invalid?: boolean;
  disabled?: boolean;
  helperText?: ReactNode;
  /** On a phone, keep the choices on one row that scrolls sideways. */
  scrollOnPhone?: boolean;
}

/**
 * One choice from a short list, shown as tiles or chips so every option is visible and a single
 * tap chooses it. Underneath they are native radio buttons: arrow keys move between them, screen
 * readers announce a radio group, and the validation message appears beside it (UI03, NFR14).
 */
export function ChoiceGroup({
  label,
  hideLabel = false,
  value,
  onChange,
  onBlur,
  inputRef,
  choices,
  variant = 'chips',
  name = 'choice',
  invalid = false,
  disabled = false,
  helperText,
  scrollOnPhone = false,
}: ChoiceGroupProps) {
  const id = useId();
  const labelId = `${id}-label`;

  return (
    <FormControl
      component="fieldset"
      // Without this the group is only as wide as its text, so one-column tiles looked small.
      fullWidth
      error={invalid}
      disabled={disabled}
      sx={{ border: 0, m: 0, p: 0, minWidth: 0 }}
    >
      <FormLabel
        component="legend"
        id={labelId}
        sx={hideLabel ? VISUALLY_HIDDEN : { mb: 1, p: 0, fontWeight: 600, color: 'text.primary' }}
      >
        {label}
      </FormLabel>
      <Box
        role="radiogroup"
        aria-labelledby={labelId}
        sx={[LAYOUT[variant], scrollOnPhone && SCROLLING_ROW]}
      >
        {choices.map((choice, index) => {
          const checked = value === choice.value;
          const tile = (
            <Box
              component="label"
              sx={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                // After the shared look, so a variant can change it.
                ...SHAPE[variant],
                cursor: disabled ? 'default' : 'pointer',
                userSelect: 'none',
                border: 1,
                borderColor: invalid ? 'error.main' : CONTROL_EDGE,
                color: 'text.primary',
                bgcolor: 'background.paper',
                opacity: disabled ? 0.6 : 1,
                transition: 'background-color 150ms, border-color 150ms',
                '& svg': { color: 'text.secondary', flexShrink: 0 },
                '&:hover': disabled ? undefined : { borderColor: 'primary.main' },
                '&:has(input:focus-visible)': {
                  outline: '2px solid',
                  outlineColor: PRIMARY_COLOUR,
                  outlineOffset: 2,
                },
                ...(checked && {
                  borderColor: 'primary.main',
                  boxShadow: `inset 0 0 0 1px ${PRIMARY_COLOUR}`,
                  ...(variant === 'chips'
                    ? { bgcolor: 'primary.main', color: 'primary.contrastText' }
                    : {
                        bgcolor: primaryTint(0.18),
                        color: 'primary.main',
                        '& svg': { color: 'primary.main' },
                      }),
                }),
              }}
            >
              {/* The input covers the whole tile, so a tap anywhere on it chooses the option. */}
              <Box
                component="input"
                type="radio"
                name={`${name}-${id}`}
                value={choice.value}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(choice.value)}
                onBlur={onBlur}
                ref={index === 0 ? inputRef : undefined}
                aria-invalid={invalid || undefined}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  m: 0,
                  width: '100%',
                  height: '100%',
                  opacity: 0,
                  cursor: 'inherit',
                  zIndex: 1,
                }}
              />
              {choice.icon}
              <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {breakAtSlashes(choice.label)}
              </Box>
            </Box>
          );
          if (!choice.onRemove) return <Fragment key={choice.value}>{tile}</Fragment>;
          return (
            // The cross sits beside the label, not inside it, so tapping it never selects the tile.
            <Box key={choice.value} sx={{ position: 'relative', display: 'grid', minWidth: 0 }}>
              {tile}
              <IconButton
                aria-label={choice.removeLabel ?? `Remove ${choice.label}`}
                onClick={choice.onRemove}
                disabled={disabled}
                size="small"
                sx={{
                  position: 'absolute',
                  top: -8,
                  right: -6,
                  zIndex: 2,
                  width: 26,
                  height: 26,
                  bgcolor: 'background.paper',
                  border: 1,
                  borderColor: 'divider',
                  color: 'text.secondary',
                  '&:hover': { bgcolor: 'background.paper', color: 'error.main' },
                }}
              >
                <CloseRounded sx={{ fontSize: 16 }} />
              </IconButton>
            </Box>
          );
        })}
      </Box>
      {helperText && <FormHelperText sx={{ mx: 0, mt: 1 }}>{helperText}</FormHelperText>}
    </FormControl>
  );
}

/** A `ChoiceGroup` for a react-hook-form field: the form holds the value and the validation. */
export function FormChoiceField<T extends FieldValues>({
  control,
  name,
  label,
  choices,
  variant,
  helperText,
}: {
  control: Control<T>;
  name: Path<T>;
  label: string;
  choices: readonly Choice[];
  variant?: Variant;
  helperText?: ReactNode;
}) {
  const { field, fieldState } = useController({ control, name });
  return (
    <ChoiceGroup
      label={label}
      name={field.name}
      value={typeof field.value === 'string' ? field.value : ''}
      onChange={field.onChange}
      onBlur={field.onBlur}
      inputRef={field.ref}
      choices={choices}
      variant={variant}
      invalid={fieldState.invalid}
      helperText={fieldState.error?.message ?? helperText}
    />
  );
}
