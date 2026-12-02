<?php
header('Content-Type: application/json');
require_once 'env.php';
require_once 'db.php';
require_once 'passwords.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';

$output = new stdClass();
try {
  $conn = db_connect();

  //✅️ database is good

  $emailHash = (string)($_POST['emailHash'] ?? '');
  $pass = (string)($_POST['pass'] ?? '');
  // locked_now / lock_seconds are computed by MySQL so PHP and DB timezones cannot disagree
  $result = db_query(
    $conn,
    "SELECT *, (lockedUntil IS NOT NULL AND lockedUntil > NOW()) AS locked_now,
            TIMESTAMPDIFF(SECOND, NOW(), lockedUntil) AS lock_seconds
     FROM users WHERE email = ?",
    's',
    [$emailHash]
  )->get_result();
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

  // dual-path check: modern password_hash or legacy md5 (permanent) - see passwords.php
  if ($user !== null && verify_user_password($conn, $emailHash, $user, $pass)) {
    // a successful password check resets the lockout counters before the delete
    lockout_reset($conn, $emailHash, $user);
    db_query($conn, 'DELETE FROM users WHERE email = ?', 's', [$emailHash]);
    $output->deleted = true;
  } else {
    if ($user !== null) {
      lockout_register_failure($conn, $emailHash);
    }
    $output->user_not_found = true;
  }
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
}

echo json_encode($output);
