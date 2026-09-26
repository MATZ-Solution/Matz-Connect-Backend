import { DEFAULT_COMPANY_NAME } from '@matz/shared';

/** The company using this installation: COMPANY_NAME when the app was built (DEC-018). */
export const COMPANY_NAME = import.meta.env.VITE_COMPANY_NAME || DEFAULT_COMPANY_NAME;
