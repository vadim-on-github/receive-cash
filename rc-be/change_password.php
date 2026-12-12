<?php
header('Content-Type: application/json');
require_once 'env.php';
require_once 'db.php';
require_once 'passwords.php';
require_once 'uids.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';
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
      /*$email_sent = send_email(
        'Password changed - Receive.cash',
        'Your password has been changed',
        $emailAddress
      );
      if ($email_sent !== true) {
        $output->email_error = $email_sent;
        $output->changed = false;
      }*/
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
