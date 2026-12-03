# Receive.cash

A website that allows a user to display multiple cryptocurrency wallet receiving addresses and QR codes on a single page with a personal URL.
The app makes it easy to view & share crypto addresses in-person, at brick & mortar stores, or remotely.

<!--
TODO: add a screenshot of the public page here (e.g. save as docs/screenshot.png), then uncomment:
![Receive.cash public page](docs/screenshot.png)
-->

## Features

- Personal public URL showing multiple wallet receiving addresses with QR codes
- Drag-and-drop reordering of addresses on a page
- One-click copy-to-clipboard for each address
- Crypto logos resolved via the backend (`get_crypto_icon.php`) with a fallback cascade (curated local sets, then the CoinGecko image URL stored with each crypto); public pages also render the stored icon URL directly
- Email + password accounts (with email verification and password reset) or social sign-in via Firebase Auth providers (Google, Facebook, Twitter, GitHub)
- Account deletion

## Architecture

The repository contains two parts:

- **`rc-fe`**: React frontend (Vite app, env files, dev-server proxy). User pages are stored in **Firestore** (collections `users` and `pages`).
- **`rc-be`**: PHP backend (auth endpoints, crypto icons, email, `env.php`). Registered users live in a **MySQL** `users` table.

Auth flow: the PHP backend verifies email/password credentials against MySQL, then mints a Firebase
**custom token** (`create_custom_token.php`, `googleToken.php`) that the frontend exchanges to sign
the user in to Firebase. Social sign-in goes through Firebase Auth providers directly. The Firebase
web credentials are compiled into the frontend bundle; backend secrets live in `rc-be/env.php`.

### Authentication security

Verification codes are uppercase A-Z0-9, issued with `random_int()` from
`rc-be/codes.php`: 8 characters for signup, 10 for password reset and for the
email-change confirmation. Entered codes are normalized server-side
(`strtoupper`), expire after 10 minutes (signup, email change) or 15 minutes
(reset), and are single-use — cleared by the write that consumes them.

Every wrong entry counts against a per-code-type counter (`verif_misses`,
`reset_misses`, `email_change_misses`); the 5th wrong entry kills the code, so
a resend becomes the only way forward. Issuing a fresh code zeroes its
counter.

Code emails are throttled two ways:

- minimum **60 s between sends to the same address** (`last_code_sent_at` on
  the row, checked before any email; the reset endpoint skips the send
  silently instead of answering 429, so its response stays identical for
  registered and unknown addresses)
- per-IP cap of **10 code emails per hour** (`ipratelimit.php`, file-backed
  store in the system temp dir, answers 429 with a `retryAt` timestamp)

Login is additionally protected by a DB-persisted per-account lockout with
escalating waits (`lockout.php`), reset by a successful login, password
change or reset.

Changing the account email is a two-step flow, both steps on
`rc-be/change_email.php`:

1. **Request** (current email + new email + password): re-verifies the current
   password, stores the pending change (`pending_email` holds the new
   address's md5) and emails a confirmation code **to the new address**.
2. **Confirm** (current email + code): verifies the code against the pending
   address it was emailed to — a code emailed to A can never confirm a switch
   to B — then switches the row to the new uid and returns the new custom
   token plus a token for the old uid (the frontend needs it to satisfy
   Firebase's "recent login" requirement before deleting the old Firebase
   Auth user).

## Tech

**Frontend (`rc-fe`)**

- React 18, TypeScript, Vite, Sass
- Bootstrap 5 (react-bootstrap, MDB React UI Kit), react-router
- Firebase JS SDK (Firestore, Auth)
- dnd-kit (drag & drop), qrcode.react / react-qr-code, react-select, axios

**Backend (`rc-be`)**

- PHP with `mysqli`, `curl`, `json`, `imagick` extensions
- PHPMailer (email verification, password reset)
- firebase/php-jwt (custom token minting)
- MySQL

## Setup

- Local development: [INSTALL.md](INSTALL.md)
- Production deployment: the [Live (production) environment](INSTALL.md) section of INSTALL.md

## License

Released under the [GNU GPL v3](LICENSE.txt).
