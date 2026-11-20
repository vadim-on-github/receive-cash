/// <reference types="vite/client" />
/// <reference types="styled-jsx/global" />

// Environment variables baked into the bundle at build time (see INSTALL.md).
// VITE_FIREBASE_* credentials live in the gitignored .env.local.
interface ImportMetaEnv {
  /** Backend host for auth endpoints and crypto icons (e.g. /receive-cash/rc-be) */
  readonly VITE_AUTH_HOST: string;
  /** Site name shown in the header, footer and browser tab */
  readonly VITE_SITE_NAME: string;
  /** Public site URL used for page links and sharing (e.g. receive.cash) */
  readonly VITE_SITE_URL: string;
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_DATABASE_URL: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// @testing-library/jest-dom has no type definitions of its own; the import in
// setupTests.ts is only there to load its matchers into a test environment.
declare module '@testing-library/jest-dom';
