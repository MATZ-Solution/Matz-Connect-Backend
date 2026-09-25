import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { PRODUCT_NAME } from '@matz/shared';

export function BrandMark({ subtitle }: { subtitle?: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
      <Box
        aria-hidden
        sx={{
          width: 32,
          height: 32,
          borderRadius: 1,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          display: 'grid',
          placeItems: 'center',
          fontFamily: '"Sora", sans-serif',
          fontWeight: 800,
          fontSize: 15,
          flexShrink: 0,
        }}
      >
        M
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography
          component="span"
          sx={{
            display: 'block',
            fontFamily: '"Sora", sans-serif',
            fontWeight: 700,
            fontSize: 16,
            lineHeight: 1.2,
          }}
        >
          {PRODUCT_NAME}
        </Typography>
        {subtitle && (
          <Typography
            component="span"
            variant="caption"
            sx={{ display: 'block', color: 'text.secondary' }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
