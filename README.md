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
