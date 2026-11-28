import type { SvgIconComponent } from '@mui/icons-material';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { useId, useState, type ReactNode } from 'react';
import { primaryTint } from '../../app/theme';

export interface Section {
  id: string;
  label: string;
  icon: SvgIconComponent;
  content: ReactNode;
}

/**
 * A long screen's parts, one at a time so each can be taken in (DEC-057, DEC-058). The first is
 * shown to start with, and the choice stays while the figures behind it change.
 */
export function SectionTabs({ label, sections }: { label: string; sections: readonly Section[] }) {
  const [chosen, setChosen] = useState('');
  const id = useId();
  const current = sections.find((section) => section.id === chosen) ?? sections[0];
  if (!current) return null;

  return (
    <Stack spacing={2}>
      <Paper variant="outlined" sx={{ p: 0.5 }}>
        <Tabs
          value={current.id}
          onChange={(_event, next: string) => setChosen(next)}
          variant="fullWidth"
          aria-label={label}
          sx={{
            minHeight: 0,
            // A filled segment marks the choice, so it does not read as a second row of page tabs.
            '& .MuiTabs-indicator': { display: 'none' },
            '& .MuiTab-root': {
              minWidth: 0,
              minHeight: 44,
              px: 1,
              borderRadius: 1,
              textTransform: 'none',
              fontWeight: 700,
              fontSize: '0.9375rem',
              '&.Mui-selected': { bgcolor: primaryTint(0.14) },
            },
            // The labels fit a phone without their icons.
            '& .MuiTab-icon': { display: { xs: 'none', sm: 'inline-block' }, fontSize: 20 },
          }}
        >
          {sections.map((section) => (
            <Tab
              key={section.id}
              value={section.id}
              id={`${id}-${section.id}`}
              aria-controls={`${id}-panel`}
              label={section.label}
              icon={<section.icon />}
              iconPosition="start"
            />
          ))}
        </Tabs>
      </Paper>
      <Box role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${current.id}`}>
        {current.content}
      </Box>
    </Stack>
  );
}
