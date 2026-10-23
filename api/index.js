// The one function Vercel runs for every /api request (vercel.json rewrites /api/* here). The
// API itself is built to backend/dist by `npm run vercel-build` before this function is packaged.
export { default } from '../backend/dist/vercel.js';
