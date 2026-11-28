import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import Typography from '@mui/material/Typography';
import type { AuditRecordDto } from '@matz/shared';
import { useId, useState } from 'react';
import { primaryTint } from '../../../app/theme';
import { describeChanges, summariseChanges, type FieldChange } from './audit-changes';

/** This few fit in the row as they are; more are folded away (DEC-070). */
const SHOWN_AT_ONCE = 2;

/**
 * Field by field. A change reads "old → new"; something added or removed has only one side, so
 * only that side is shown.
 */
function ChangeList({
  record,
  changes,
}: {
  record: AuditRecordDto;
  changes: readonly FieldChange[];
}) {
  return (
    <Box
      component="dl"
      sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 0.5 }}
    >
      {changes.map((change) => (
        <Box key={change.field} sx={{ display: 'contents' }}>
          <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
            {change.field}
          </Typography>
          <Typography
            component="dd"
            variant="body2"
            sx={{ m: 0, fontWeight: 600, overflowWrap: 'anywhere' }}
          >
            {record.after === null ? (
              change.before
            ) : record.before === null ? (
              change.after
            ) : (
              <>
                <Box
                  component="span"
                  sx={{
                    color: 'text.secondary',
                    fontWeight: 400,
                    textDecoration: 'line-through',
                  }}
                >
                  {change.before}
                </Box>
                {' → '}
                {change.after}
              </>
            )}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

/** What an audited change did: short ones in full, long ones as a line that opens (DEC-070). */
export function AuditChanges({ record }: { record: AuditRecordDto }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const changes = describeChanges(record);

  if (changes.length === 0) return <>—</>;
  if (changes.length <= SHOWN_AT_ONCE) {
    return (
      <Box sx={{ minWidth: 240, whiteSpace: 'normal' }}>
        <ChangeList record={record} changes={changes} />
      </Box>
    );
  }

  return (
    <Box sx={{ minWidth: 240, whiteSpace: 'normal' }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1 }}>
        <Typography variant="body2">{summariseChanges(record, changes)}</Typography>
        <Button
          size="small"
          aria-expanded={open}
          aria-controls={detailsId}
          onClick={() => setOpen((was) => !was)}
          endIcon={
            <ExpandMoreRounded
              sx={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 200ms' }}
            />
          }
        >
          {open ? 'Hide details' : 'Details'}
        </Button>
      </Box>
      <Collapse in={open} id={detailsId} unmountOnExit>
        <Box sx={{ mt: 1, p: 1.5, borderRadius: 1, bgcolor: primaryTint(0.07) }}>
          <ChangeList record={record} changes={changes} />
        </Box>
      </Collapse>
    </Box>
  );
}
