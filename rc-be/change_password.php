<?php
header('Content-Type: application/json');
require_once 'env.php';
require_once 'db.php';
require_once 'passwords.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';
require_once 'sendEmail.php';

$output = new stdClass();
$output->email_error = false;
try {
  $conn = db_connect();
  $uid = (string)($_POST['uid'] ?? '');
  $currPass = (string)($_POST['currPass'] ?? '');
  // locked_now / lock_seconds are computed by MySQL so PHP and DB timezones cannot disagree
  $result = db_query(
    $conn,
    "SELECT *, (lockedUntil IS NOT NULL AND lockedUntil > NOW()) AS locked_now,
            TIMESTAMPDIFF(SECOND, NOW(), lockedUntil) AS lock_seconds
     FROM users WHERE email = ?",
    's',
    [$uid]
  )->get_result();
  $rows_num = $result->num_rows;
  $user = $result->fetch_assoc();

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

  if ($rows_num > 0) {
    // dual-path check: modern password_hash or legacy md5 (permanent) - see passwords.php
    if (verify_user_password($conn, $uid, $user, $currPass)) {
      $newPass = (string)($_POST['newPass'] ?? '');
      // password = NULL only matters for legacy md5 rows (column retirement);
      // clearing any pending reset code means a password change also revokes
      // outstanding reset tokens - an unused code must not outlive the
      // password it could override
      db_query(
        $conn,
        "UPDATE users SET password_hash = ?, password = NULL, pass_reset_code = '', pass_reset_code_expires_at = NULL WHERE email = ?",
        'ss',
        [new_password_hash($newPass), $uid]
      );
      // a successful password change resets the lockout counters
      lockout_reset($conn, $uid, $user);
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
      lockout_register_failure($conn, $uid);
      $output->mysql_error = "Current password incorrect";
      $output->changed = false;
      echo json_encode($output);
      return;
    }
  } else {
    $output->mysql_error = "Couldn't find the user to change the password for";
    $output->changed = false;
    echo json_encode($output);
    return;
  }
} catch (Throwable $e) {
  http_response_code(500);
  $output->mysql_error = 'Internal server error';
  $output->changed = false;
}
echo json_encode($output);
