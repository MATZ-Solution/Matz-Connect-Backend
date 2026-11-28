import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { TAB_BAR_SPACE } from '../../components/layout/tab-bar';

/** Cancel and save. On a full-page form the bar sticks to the bottom of the screen. */
export function EntryFormActions({
  submitLabel,
  isSubmitting,
  onCancel,
  sticky,
}: {
  submitLabel: string;
  isSubmitting: boolean;
  onCancel: (() => void) | undefined;
  sticky: boolean;
}) {
  return (
    <Stack
      direction="row"
      spacing={1.5}
      sx={[
        { justifyContent: 'flex-end' },
        sticky && {
          position: 'sticky',
          bottom: { xs: TAB_BAR_SPACE, md: 0 },
          zIndex: 2,
          mx: { xs: -2, sm: -3 },
          pl: { xs: 2, sm: 3 },
          // On narrower computer screens Save stays clear of the floating Get the app button.
          pr: { xs: 2, sm: 3, md: 11, lg: 3 },
          py: 1.5,
          bgcolor: 'background.paper',
          borderTop: 1,
          borderColor: 'divider',
        },
      ]}
    >
      {onCancel && (
        <Button onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
      )}
      <Button
        type="submit"
        variant="contained"
        size="large"
        loading={isSubmitting}
        sx={{ flex: { xs: sticky ? 1 : 'none', sm: 'none' } }}
      >
        {submitLabel}
      </Button>
    </Stack>
  );
}
