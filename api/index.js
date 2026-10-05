// The one function Vercel runs for every /api request (vercel.json rewrites /api/* here). The
// API itself is built to apps/api/dist by `npm run vercel-build` before this function is packaged.
export { default } from '../apps/api/dist/vercel.js';
