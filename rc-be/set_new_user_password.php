<?php
header('Content-Type: application/json');

// errors go to the log only - never to the client
ini_set('display_errors', '0');
error_reporting(E_ALL);

require_once 'env.php';
require_once 'db.php';
require_once 'passwords.php';
require_once 'uids.php';
require_once 'codes.php';
require_once 'ipratelimit.php';
require_once 'sendEmail.php';
require_once 'googleToken.php';

$output = new stdClass();
$email = $_POST['email'] ?? '';
$password = $_POST['pass'] ?? '';
// generated codes are uppercase; hash_equals() is case-sensitive
$verifCode = normalize_code((string)($_POST['verifCode'] ?? ''));

if (!$email || !$password || !$verifCode) {
    http_response_code(400);
    $output->error = 'No email, password or verification code provided';
    echo json_encode($output);
    return;
}
// password policy: checked before any database work or code comparison, so
// the answer never depends on the account - a short password cannot be used
// to probe the verification code, and no code miss is registered for it
$policyError = password_policy_error((string)$password);
if ($policyError !== null) {
    http_response_code(400);
    $output->error = $policyError;
    echo json_encode($output);
    return;
}
try {
    // per-IP backstop on the code verification endpoints (audit #8), before
    // any database work - the same default 30/15-minutes window its siblings use
    $ipBlockedFor = ip_rate_limit('verify');
    if ($ipBlockedFor > 0) {
        http_response_code(429);
        echo json_encode(throttle_response($ipBlockedFor, 'Too many attempts.'));
        return;
    }

    $conn = db_connect();
    $emailHash = md5($email);
    // only rows with no password in EITHER column are eligible (signup flow) -
    // the second NULL is the legacy-migration guard: an upgraded account has
    // password IS NULL but password_hash set, and must not be treated as new;
    // the freshness flag is computed by MySQL so PHP and DB timezones cannot disagree
    $result = db_query(
        $conn,
        "SELECT *, (verif_code_expires_at IS NOT NULL AND verif_code_expires_at > NOW()) AS code_fresh
         FROM users WHERE email = ? AND password IS NULL AND password_hash IS NULL",
        's',
        [$emailHash]
    )->get_result();
    $rows_num = $result->num_rows;
    $user = $result->fetch_assoc();
    $verifCodeStored = (string)($user['verif_code'] ?? '');
    $codeCorrect = $verifCodeStored !== '' && hash_equals($verifCodeStored, (string)$verifCode);

    if ($rows_num === 1 && !empty($user['code_fresh']) && $codeCorrect) {
        // the account is born with its random public uid (rows may predate the
        // column) and is born migrated: nothing of it was ever published
        // under the md5 key, so no legacy-uid round-trip is needed
        $accountUid = (string)($user['uid'] ?? '');
        if ($accountUid === '') {
            $accountUid = generate_account_uid();
        }
        // single use: set the password and clear the code in the same write;
        // password = NULL only matters for legacy md5 rows (column retirement)
        db_query(
            $conn,
            "UPDATE users SET password_hash = ?, password = NULL, verif_code = '', verif_code_expires_at = NULL, uid = ?, uid_migrated = 1 WHERE email = ?",
            'sss',
            [new_password_hash($password), $accountUid, $emailHash]
        );
        $output->verified = true;
        $output->password_set = true;
        $output->uid = $accountUid;
        $output->firebase_token = create_custom_token($accountUid);
        $email_sent = send_email(
            'Account created - Receive.cash',
            'Thank you for creating an account! Enjoy receiving cash!',
            $email);
        if ($email_sent !== true) {
            $output->email_error = $email_sent;
        }
    } else {
        if ($verifCodeStored !== '' && !$codeCorrect) {
            // wrong code: count the miss; the 5th kills the code (the same
            // counter verifyUser.php feeds, so attempts cannot be split
            // between the two code-entry endpoints)
            code_register_miss($conn, $emailHash, 'verif');
        }
        // generic failure for unknown users, wrong/expired codes and accounts that
        // already have a password - no distinctions that help an attacker
        $output->verified = false;
        $output->password_set = false;
        $output->verif_error = 'Invalid or expired verification code';
    }
} catch (Throwable $e) {
    http_response_code(500);
    $output->error = 'Internal server error';
}

echo json_encode($output);
