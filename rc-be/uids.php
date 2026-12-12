<?php
// Public account identity.
//
// Every account carries a random uid that is NOT derived from its email
// address. It doubles as the Firebase Auth uid and as the `owner` value on the
// account's page documents, which are publicly readable - a value derived from
// the address (the bare md5 used before the uid column existed) let anyone
// confirm a guessed address against any public page. The md5 stays internal to
// this database as the users.email lookup key: it is never sent to a client as
// an identity and never written to Firestore.
//
// Rows created before the column existed receive their uid on their first
// post-deploy authentication; the uid_migrated flag then tells login.php
// whether the client still has to move the account's Firestore data (the users
// document and the pages' owner fields) off the legacy md5 uid - one extra
// login round-trip per legacy account, driven by the frontend.

require_once 'db.php';

/** random 32-char hex uid with no relationship to the email address */
function generate_account_uid(): string
{
    return bin2hex(random_bytes(16));
}

/**
 * fetch the users row matching a client-supplied account key: the random uid
 * (current clients) or the legacy md5 email key (sessions opened before the
 * uid switch). $extraSelect must start with a comma and holds the computed
 * columns a caller needs. Returns null when no row matches.
 *
 * Every later write for the matched row must bind to $user['email'] (the row's
 * own md5 key), never to the client-supplied value: with a random uid they
 * differ.
 */
function account_by_client_key(mysqli $conn, string $key, string $extraSelect = ''): ?array
{
    $result = db_query(
        $conn,
        "SELECT *$extraSelect FROM users WHERE uid = ? OR email = ?",
        'ss',
        [$key, $key]
    )->get_result();
    return $result->fetch_assoc() ?: null;
}

/**
 * make sure the row has its random uid, generating and persisting one for
 * rows created before the column existed; returns the account's uid
 */
function account_ensure_uid(mysqli $conn, array $user): string
{
    $uid = (string)($user['uid'] ?? '');
    if ($uid !== '') {
        return $uid;
    }
    $uid = generate_account_uid();
    db_query($conn, 'UPDATE users SET uid = ? WHERE id = ?', 'si', [$uid, (int)$user['id']]);
    return $uid;
}
