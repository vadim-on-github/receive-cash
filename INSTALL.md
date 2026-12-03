# Developing locally

This app consists of 2 parts, frontend and backend located under `rc-fe` and `rc-be`.
The backend is used for custom authentication and providing crypto logos.

## Prepare MySQL database

Use the following table name and structure

```
CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` text NOT NULL,
  `password` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `password_hash` varchar(255) DEFAULT NULL,
  `verif_code` tinytext NOT NULL,
  `verif_code_expires_at` datetime DEFAULT NULL,
  `pass_reset_code` mediumtext,
  `pass_reset_code_expires_at` datetime DEFAULT NULL,
  `failedLoginAttempts` int NOT NULL DEFAULT 0,
  `lockoutCount` int NOT NULL DEFAULT 0,
  `lockedUntil` datetime DEFAULT NULL,
  `last_code_sent_at` datetime DEFAULT NULL,
  `verif_misses` int NOT NULL DEFAULT 0,
  `reset_misses` int NOT NULL DEFAULT 0,
  `pending_email` text DEFAULT NULL,
  `email_change_code` tinytext DEFAULT NULL,
  `email_change_expires_at` datetime DEFAULT NULL,
  `email_change_misses` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=161 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
```

The `password` and `password_hash` columns serve two coexisting password formats.
`password_hash` is the current one (PHP `password_hash`, bcrypt/argon2id): every
new, changed or reset password is stored there. The legacy `password` column
holds the unsalted md5 hashes of accounts created before that change and is
kept **permanently** — there is no expiry, no forced reset and no planned column
drop. When a legacy account passes a password check, its row is transparently
upgraded to `password_hash` and the md5 column is nulled; accounts that never
log in keep authenticating through the md5 path indefinitely. The dual-path
logic lives only in `rc-be/passwords.php`.

## Prepare Firestore database

Create 2 main collections under your root: `users` and `pages`

### Firestore security rules

`firestore.rules` at the repo root holds the security rules (server-side
ownership enforcement): every `users` document is readable/writable only by its
own signed-in account and the collection cannot be listed; `pages` documents are
publicly readable one-by-one (they hold the receiving addresses visitors open by
link) but can only be listed and mutated by their owner. `firebase.json` maps
the file for the Firebase CLI.

Deploy them with the Firebase CLI:

1. `npm install -g firebase-tools`
2. `firebase login`
3. from the repo root: `firebase deploy --only firestore:rules --project <your-project-id>`

Deploy order matters: ship the frontend build **first**, then deploy the rules.
Older frontend builds read whole collections (`users`, `pages`) and those reads
start failing the moment the rules go live — the current code reads only single
documents and owner-scoped queries. When syncing production and local
environments, always follow that order.

## Set environment variables

The frontend reads its configuration from Vite env files under `rc-fe`. All `VITE_*` variables are
baked into the JavaScript bundle at build time (not read at runtime), so they must be present when
the dev server starts or when `npm run build` is executed.

### Frontend env files (`rc-fe`)

| File               | Loaded                        | Committed       | Purpose                            |
|--------------------|-------------------------------|-----------------|------------------------------------|
| `.env`             | all modes                     | yes             | values shared by every environment |
| `.env.development` | `npm start` (dev server) only | yes             | values used while developing       |
| `.env.production`  | `npm run build` only          | yes             | values used in a production build  |
| `.env.local`       | all modes                     | no (gitignored) | your secret credentials            |

If a variable is defined in several files, the more specific file wins:
`.env.[mode].local` > `.env.[mode]` > `.env.local` > `.env`.

Variables used by the app:

- `VITE_SITE_NAME` — site title shown in the header, footer and browser tab
- `VITE_SITE_URL` — used to build the public share links
- `VITE_AUTH_HOST` — base URL of the backend endpoints
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_DATABASE_URL`,
  `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`,
  `VITE_FIREBASE_APP_ID` — Firebase web app credentials, read by `src/firebase-config.js`

1. Clone the repo onto your local server, e.g. `/var/www/receive-cash`
2. Under `rc-fe/vite.config.js` edit the dev-server proxy target to your local backend host and
   port, e.g. `http://localhost:80`
3. `.env`, `.env.development` and `.env.production` ship with working values for this project's
   layout; adjust them if yours differs (e.g. `VITE_AUTH_HOST` in `.env.development` if the
   backend is reachable under another local path)
4. Create `rc-fe/.env.local` (it is gitignored) and add your Firebase web app credentials to it:
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_DATABASE_URL=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

### Backend env file (`rc-be`)

Rename file `rc-be/env.example.php` to `rc-be/env.php` (it is gitignored) and edit it with your
database credentials (`$db_host`, `$db_user`, `$db_pass`, `$db_name`), your email info (`$emailHost`, `$emailUser`,
`$emailPass`, `$emailReplyToAddr`, `$emailReplyToName`) and your
Firebase service account credentials (`$service_account_email` and `$private_key`, taken from the
service account's JSON key file). Unlike the frontend values, `env.php` is read by every backend
script at request time. It holds live secrets — keep it out of group/world reach (`chmod 600
rc-be/env.php`; `rc-be/.htaccess` additionally denies any direct request for it).

### Live (production) environment

The tracked env files provide everything except the secrets:

- Frontend: `VITE_SITE_NAME` and `VITE_SITE_URL` come from `.env`, and `VITE_AUTH_HOST` from
  `.env.production`. The `VITE_FIREBASE_*` credentials are not committed, so provide them where
  the production build runs — as environment variables in CI, or as a gitignored
  `rc-fe/.env.production.local` on the build machine
- Backend: create `rc-be/env.php` with the production `$db_*`, `$email*` and Firebase service
  account values

## Develop

### Front-end

`cd` into `rc-fe`, run `npm install`, then `npm start`.
Run `npm run typecheck` to type-check the frontend with TypeScript without emitting anything.
To enable logging in browser console, in `<App />` set state `logging` to `true`

### Back-end

`cd` into `rc-be` and install dependencies with `composer install`.