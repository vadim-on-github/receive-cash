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

$post_body = file_get_contents("php://input");
$post_data = explode('&', $post_body);
foreach ($post_data as $data) {
  if (strpos($data, 'email=') === 0) {
    $emailHash = urldecode(substr($data, 6));
  } elseif (strpos($data, 'pass=') === 0) {
    $pass = urldecode(substr($data, 5));
  }
}

if (!$emailHash || !$pass) {
  echo 'No email or pass provided';
  return;
}

$output = new stdClass();
try {
  $conn = db_connect();
  // the client key is the account's random uid or a legacy md5 session key
  $user = account_by_client_key(
    $conn,
    $emailHash,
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

  // dual-path check: modern password_hash or legacy md5 (permanent) - see passwords.php
  if ($user !== null && verify_user_password($conn, (string)$user['email'], $user, $pass)) {
    lockout_reset($conn, (string)$user['email'], $user);
    $output->pass_correct = true;
    // token for the account's random uid; a row still without one (never
    // authenticated since the column was added) signs in under its md5 key,
    // which this flow is about to delete together with the account
    $tokenUid = (string)($user['uid'] ?? '');
    if ($tokenUid === '') {
      $tokenUid = $emailHash;
    }
    $output->token = create_custom_token($tokenUid);
  } else {
    if ($user !== null) {
      lockout_register_failure($conn, (string)$user['email']);
    } else {
      // unknown key: burn the hashing time a real check costs, so the missing
      // row is not given away by timing (the response is already the generic
      // pass_correct = false a wrong password gets)
      password_verify_dummy($pass);
    }
    $output->pass_correct = false;
  }
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
}
echo json_encode($output);
