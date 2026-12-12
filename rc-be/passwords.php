<?php
// Real password hashing via the PHP password API.
//
// Two worlds live side by side in the users table, and this file is the only
// place that must know about both:
//
//   - MODERN: `password_hash` column, bcrypt/argon2id via PASSWORD_DEFAULT.
//     Everything new reads and writes only through the helpers below.
//
//   - LEGACY: `password` column, unsalted md5, from before the password_hash
//     column existed.
//     Supported PERMANENTLY - no sunset, no forced migration, no column drop.
//     Rows that never authenticate again keep working through the legacy
//     path forever; rows that do authenticate get upgraded transparently
//     on their first successful password check (md5 column then stays NULL).

require_once 'db.php';

//region Modern password hashing

/** hash to store in the password_hash column */
function new_password_hash(string $plainPass): string
{
    return password_hash($plainPass, PASSWORD_DEFAULT);
}

//endregion

//region Password policy

/** the shortest password any endpoint accepts (in bytes) */
const MIN_PASSWORD_LENGTH = 3;

/**
 * the whole password policy: non-empty and at least MIN_PASSWORD_LENGTH
 * characters. Every endpoint that WRITES a password (change_password.php,
 * reset_password.php, set_new_user_password.php) must run this before
 * hashing - an accepted empty password would lock its owner out for good,
 * because login.php refuses empty passwords. Returns an error message for
 * the client, or null when the password is acceptable.
 */
function password_policy_error(string $plainPass): ?string
{
    if (strlen($plainPass) < MIN_PASSWORD_LENGTH) {
        return 'Password must be at least ' . MIN_PASSWORD_LENGTH . ' characters';
    }
    return null;
}

//endregion

//region Enumeration-neutral padding

/**
 * a fixed bcrypt hash of a random string nobody knows, generated once with
 * PASSWORD_DEFAULT on the production server, so its cost matches the hashes
 * new_password_hash() writes. password_verify_dummy() burns the same hashing
 * time a real check costs: endpoints that answer an unknown account with the
 * wrong-password response must not give the absence of a row away by the
 * absence of the hashing work (response shapes and timing must match).
 */
const DUMMY_PASSWORD_HASH = '$2y$12$FjIXxGwsw9skjTlvEP6GDePOYc/Ns3uXO3sieqkhTBP8NY21xxpRa';

/** run a password_verify() against a fixed hash - no result, timed like a real check */
function password_verify_dummy(string $plainPass): void
{
    password_verify($plainPass, DUMMY_PASSWORD_HASH);
}

//endregion

//region Legacy md5 support (permanent)

/**
 * an account "has a password" if either hash column is populated;
 * the second check exists for legacy rows that were already upgraded
 * (their md5 column is NULL but password_hash is set)
 */
function user_has_password(?array $user): bool
{
    return $user !== null && ($user['password'] !== null || $user['password_hash'] !== null);
}

/**
 * dual-path password check:
 * - password_hash set -> password_verify()            (modern path)
 * - else legacy unsalted md5 matches -> success and transparent upgrade
 *   (password_hash written, legacy md5 column nulled) (legacy path)
 * - else fail
 */
function verify_user_password(mysqli $conn, string $emailHash, ?array $user, string $plainPass): bool
{
    if ($user === null) {
        return false;
    }
    // modern path: bcrypt/argon2id hash
    if ($user['password_hash'] !== null) {
        return password_verify($plainPass, (string)$user['password_hash']);
    }
    // legacy path: unsalted md5 kept for pre-migration accounts; the upgrade
    // write means this branch can fire at most once per account
    if ($user['password'] !== null && hash_equals((string)$user['password'], md5($plainPass))) {
        db_query(
            $conn,
            'UPDATE users SET password_hash = ?, password = NULL WHERE email = ?',
            'ss',
            [password_hash($plainPass, PASSWORD_DEFAULT), $emailHash]
        );
        return true;
    }
    // miss on a legacy (or passwordless) row: burn the bcrypt time a modern
    // check costs, so a legacy account is not identifiable by the speed of a
    // failed check (its md5 comparison alone is microseconds)
    password_verify_dummy($plainPass);
    return false;
}

//endregion
