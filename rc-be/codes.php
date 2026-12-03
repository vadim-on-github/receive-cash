<?php
// Shared verification-code helpers (signup, password reset, email change).
//
// Codes are uppercase A-Z0-9 issued with random_int(); users type them in any
// case, so every comparison goes through normalize_code() first -
// hash_equals() is case-sensitive and the frontend does no case normalization.
//
// Each code type keeps its own wrong-entry counter (verif_misses /
// reset_misses / email_change_misses): one shared column would conflate the
// flows, since a passwordless row can hold a signup code and a reset code at
// the same time (request_password_reset_code.php does not check
// user_has_password). A fresh issue zeroes the counter; the 5th wrong entry
// kills the code, so a resend - bounded by the resend throttle - is the only
// way forward.

require_once 'db.php';

//region Code generation

const CODE_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SIGNUP_CODE_LENGTH = 8;
const RESET_CODE_LENGTH = 10;
const EMAIL_CHANGE_CODE_LENGTH = 10;
const CODE_MISSES_ALLOWED = 5;   // the code dies on the 5th wrong entry
const CODE_RESEND_SECONDS = 60;  // minimum seconds between sends to one address

/** cryptographically random uppercase A-Z0-9 code */
function generate_code(int $length): string
{
    $code = '';
    for ($i = 0; $i < $length; $i++) {
        $code .= CODE_ALPHABET[random_int(0, strlen(CODE_ALPHABET) - 1)];
    }
    return $code;
}

/** generated codes are uppercase; hash_equals() is case-sensitive */
function normalize_code(string $code): string
{
    return strtoupper(trim($code));
}

//endregion

//region Wrong-entry counters

/** the users-table columns per code type: [misses, code, expiry] */
function code_columns(string $codeType): array
{
    $columns = [
        'verif' => ['verif_misses', 'verif_code', 'verif_code_expires_at'],
        'reset' => ['reset_misses', 'pass_reset_code', 'pass_reset_code_expires_at'],
        'email_change' => ['email_change_misses', 'email_change_code', 'email_change_expires_at'],
    ];
    if (!isset($columns[$codeType])) {
        throw new InvalidArgumentException('Unknown code type');
    }
    return $columns[$codeType];
}

/**
 * count one wrong entry for a code type and, on the 5th, kill the code so a
 * resend becomes the only way forward. Scoped to rows actually holding the
 * code: unknown addresses and rows without a pending code have nothing to
 * brute-force and stay untouched. One atomic write - MySQL evaluates SET
 * assignments left to right, so by the time the IF clauses run, $misses
 * already holds the INCREMENTED value (no +1 there).
 */
function code_register_miss(mysqli $conn, string $emailHash, string $codeType): void
{
    [$misses, $code, $expires] = code_columns($codeType);
    db_query(
        $conn,
        "UPDATE users SET
            $misses = $misses + 1,
            $code = IF($misses >= " . CODE_MISSES_ALLOWED . ", '', $code),
            $expires = IF($misses >= " . CODE_MISSES_ALLOWED . ", NULL, $expires)
         WHERE email = ? AND $code <> ''",
        's',
        [$emailHash]
    );
}

//endregion

//region Resend throttle

/**
 * SELECT fragment: seconds until the same address may be sent another code
 * (NULL while the row has never been sent one, 0 once the window has passed).
 * Computed by MySQL so PHP and DB timezones cannot disagree.
 */
function code_resend_wait_sql(): string
{
    return 'GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), last_code_sent_at + INTERVAL ' . CODE_RESEND_SECONDS . ' SECOND)) AS resend_wait';
}

//endregion
