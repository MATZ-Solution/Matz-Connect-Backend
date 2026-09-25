import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import EditCalendarOutlined from '@mui/icons-material/EditCalendarOutlined';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { visibleNavigation } from '../../app/navigation';
import { EmptyState } from '../../components/feedback/EmptyState';
import { PageHeader } from '../../components/layout/PageHeader';
import { useCurrentUser } from '../../core/auth/AuthProvider';
import { firstName, formatLongDate } from '../../core/format/format';
import { useAppSettings } from '../../core/settings/useAppSettings';

/**
 * Home / Today, where every role lands after signing in (Section 4). Daily logging (EMP05,
 * EMP06) arrives in Phase 2; until then this page greets the user and links to their tools.
 */
export function HomePage() {
  const user = useCurrentUser();
  const settings = useAppSettings();
  const today = settings.data
    ? formatLongDate(new Date(), settings.data.companyTimezone)
    : undefined;
  const shortcuts = visibleNavigation(user.permissions).flatMap((section) =>
    section.title ? section.items : [],
  );

  return (
    <>
      <PageHeader title="Today" description={today} />
      <Paper variant="outlined">
        <EmptyState
          icon={<EditCalendarOutlined />}
          title={
            <>
              Welcome, {firstName(user.name)}. Logging your daily tasks, meetings and learning will
              appear here in the next release.
            </>
          }
        />
      </Paper>

      {shortcuts.length > 0 && (
        <Box component="section" aria-labelledby="shortcuts-heading" sx={{ mt: 4 }}>
          <Typography id="shortcuts-heading" variant="h2" sx={{ mb: 2 }}>
            Manage the roster
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
            }}
          >
            {shortcuts.map((item) => (
              <Card key={item.path} variant="outlined">
                <CardActionArea component={RouterLink} to={item.path} sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <item.icon color="primary" />
                    <Typography variant="h3" sx={{ flex: 1 }}>
                      {item.label}
                    </Typography>
                    <ArrowForwardRounded fontSize="small" sx={{ color: 'text.secondary' }} />
                  </Box>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        </Box>
      )}
    </>
  );
}
