import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';

/** Cancel and save. On a phone's full-page form the bar sticks to the bottom of the screen. */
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
          position: { xs: 'sticky', sm: 'static' },
          bottom: 0,
          zIndex: 2,
          mx: { xs: -2, sm: 0 },
          px: { xs: 2, sm: 0 },
          py: { xs: 1.5, sm: 0 },
          bgcolor: 'background.paper',
          borderTop: { xs: 1, sm: 0 },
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
