import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { PRODUCT_NAME } from '@matz/shared';

/**
 * The MATZ mark, derived from the official logo (DEC-024): the bracket and "MATZ", without the
 * "SOLUTIONS PVT LTD" line, which is unreadable at any size this mark is shown at and would only
 * repeat what the product name and company subtitle already say beside it. A light-on-dark
 * version has the ink recoloured, not a CSS filter.
 */
const MARK = {
  light: '/brand/matz-mark.png',
  dark: '/brand/matz-mark-dark.png',
  aspect: 253 / 120,
};

/** The product name without the vendor prefix, which the logo beside it already shows. */
const PRODUCT_SHORT_NAME = PRODUCT_NAME.replace(/^MATZ\s+/, '');
const PRODUCT_PREFIX = PRODUCT_NAME.slice(0, PRODUCT_NAME.length - PRODUCT_SHORT_NAME.length);

/** Read by screen readers, not shown: the logo image itself is decorative. */
const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

/** "Daily Log" on screen; screen readers, which skip the logo image, hear "MATZ Daily Log". */
function ProductName() {
  return (
    <>
      <Box component="span" sx={visuallyHidden}>
        {PRODUCT_PREFIX}
      </Box>
      {PRODUCT_SHORT_NAME}
    </>
  );
}

function Logo({ height }: { height: number }) {
  const width = Math.round(height * MARK.aspect);
  const image = (src: string, scheme: 'light' | 'dark') => (
    <Box
      component="img"
      src={src}
      alt=""
      width={width}
      height={height}
      sx={(theme) => ({
        display: scheme === 'light' ? 'block' : 'none',
        width,
        height,
        ...theme.applyStyles('dark', { display: scheme === 'dark' ? 'block' : 'none' }),
      })}
    />
  );
  return (
    <Box aria-hidden sx={{ flexShrink: 0, width, height }}>
      {image(MARK.light, 'light')}
      {image(MARK.dark, 'dark')}
    </Box>
  );
}

/**
 * The brand in the app's chrome: the MATZ mark, a thin rule and the product name, with the
 * company using the installation underneath (DEC-018). `size="lg"` is the sign-in screen: a
 * larger mark, the product name centred below it.
 */
export function BrandMark({ subtitle, size = 'sm' }: { subtitle?: string; size?: 'sm' | 'lg' }) {
  if (size === 'lg') {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
        <Logo height={44} />
        <Box sx={{ textAlign: 'center' }}>
          <Typography
            component="span"
            sx={{
              display: 'block',
              fontFamily: '"Sora", sans-serif',
              fontWeight: 700,
              fontSize: 20,
              lineHeight: 1.3,
            }}
          >
            <ProductName />
          </Typography>
          {subtitle && (
            <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
              {subtitle}
            </Typography>
          )}
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
      <Logo height={26} />
      <Box aria-hidden sx={{ width: '1px', alignSelf: 'stretch', my: 0.5, bgcolor: 'divider' }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography
          component="span"
          sx={{
            display: 'block',
            fontFamily: '"Sora", sans-serif',
            fontWeight: 700,
            fontSize: 16,
            lineHeight: 1.2,
            whiteSpace: 'nowrap',
          }}
        >
          <ProductName />
        </Typography>
        {subtitle && (
          <Typography
            component="span"
            variant="caption"
            sx={{ display: 'block', color: 'text.secondary', whiteSpace: 'nowrap' }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
