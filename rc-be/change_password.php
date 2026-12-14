<?php
header('Content-Type: application/json');

// errors go to the log only - never to the client
ini_set('display_errors', '0');
error_reporting(E_ALL);

require_once 'env.php';
require_once 'db.php';
require_once 'passwords.php';
require_once 'uids.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';
require_once 'googleToken.php';
require_once 'sendEmail.php';

$output = new stdClass();
$output->email_error = false;
try {
  $conn = db_connect();
  $uid = (string)($_POST['uid'] ?? '');
  $currPass = (string)($_POST['currPass'] ?? '');
  // the client key is the account's random uid or a legacy md5 session key;
  // locked_now / lock_seconds are computed by MySQL so PHP and DB timezones
  // cannot disagree
  $user = account_by_client_key(
    $conn,
    $uid,
    ', (lockedUntil IS NOT NULL AND lockedUntil > NOW()) AS locked_now,
        TIMESTAMPDIFF(SECOND, NOW(), lockedUntil) AS lock_seconds'
  );

  // active per-account lock: 429 BEFORE any password hashing or comparison
  $lockedResponse = lockout_active_response($user);
  if ($lockedResponse !== null) {
    http_response_code(429);
    echo json_encode($lockedResponse);
    return;
  }

  // per-IP backstop (well above the first lockout threshold)
  $ipBlockedFor = ip_rate_limit('login');
  if ($ipBlockedFor > 0) {
    http_response_code(429);
    echo json_encode(throttle_response($ipBlockedFor, 'Too many attempts.'));
    return;
  }

  if ($user !== null) {
    // every write binds to the row's own md5 email key - with a random uid
    // the client-supplied key is not it
    $accountKey = (string)$user['email'];
    // dual-path check: modern password_hash or legacy md5 (permanent) - see passwords.php
    if (verify_user_password($conn, $accountKey, $user, $currPass)) {
      $newPass = (string)($_POST['newPass'] ?? '');
      // password policy: an empty or too-short password must never reach the
      // database - login.php refuses empty passwords, so such an account could
      // never log in again. This is not a credential miss (the current
      // password was correct), so no lockout counter is touched and the
      // pending change simply stays put
      $policyError = password_policy_error($newPass);
      if ($policyError !== null) {
        http_response_code(400);
        $output->error = $policyError;
        $output->changed = false;
        echo json_encode($output);
        return;
      }
      // password = NULL only matters for legacy md5 rows (column retirement);
      // clearing any pending reset code means a password change also revokes
      // outstanding reset tokens - an unused code must not outlive the
      // password it could override
      db_query(
        $conn,
        "UPDATE users SET password_hash = ?, password = NULL, pass_reset_code = '', pass_reset_code_expires_at = NULL WHERE email = ?",
        'ss',
        [new_password_hash($newPass), $accountKey]
      );
      // a successful password change resets the lockout counters
      lockout_reset($conn, $accountKey, $user);

      // sessions minted for the old password cannot outlive it (audit #13):
      // every Firebase session issued to the account before now stops being
      // refreshable - including the current device's, which is why the fresh
      // token below is minted AFTER the revocation: the client signs in again
      // with it and stays signed in, while every other device is signed out.
      // Best effort: a failed revocation is logged and never changes the
      // answer (the credential change itself has already succeeded).
      $newUid = (string)($user['uid'] ?? '');
      // the current session's Firebase uid: the account's random uid, or the
      // md5 key for rows that have not authenticated since the uid column
      // exists (their legacy session and legacy Firebase user live under it)
      $sessionUid = $newUid !== '' ? $newUid : $accountKey;
      revoke_firebase_sessions($sessionUid);
      if ($newUid !== '' && empty($user['uid_migrated'])) {
        // the legacy Firebase user (md5 uid) still exists for unmigrated rows
        // and may hold sessions under it
        revoke_firebase_sessions($accountKey);
      }
      $output->token = create_custom_token($sessionUid);

      // notification note (audit #13): the server stores only the md5 of the
      // address, so this endpoint never holds a plain address to email - the
      // reset flow does send one. A change notification would require storing
      // plain addresses, which the privacy promise rules out.
      $output->changed = true;
      echo json_encode($output);
      return;
    } else {
      lockout_register_failure($conn, $accountKey);
      $output->error = "Current password incorrect";
      $output->changed = false;
      echo json_encode($output);
      return;
    }
  } else {
    // no row for the client key: answer exactly like a wrong password (the
    // same body, and a dummy verify burning the same hashing time) so the
    // endpoint cannot confirm whether a guessed key belongs to an account
    password_verify_dummy($currPass);
    $output->error = 'Current password incorrect';
    $output->changed = false;
    echo json_encode($output);
    return;
  }
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
  $output->changed = false;
}
echo json_encode($output);
