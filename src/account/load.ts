/**
 * Ara accounts load only on the dev server (where the Sign in link stays hidden unless the account service runs on
 * this computer, npm run dev:accounts) and in a build made with ARA_ACCOUNTS=on. Any other build leaves them out.
 */
if (import.meta.env.DEV || import.meta.env.VITE_ARA_ACCOUNTS === 'on') void import('./account');
