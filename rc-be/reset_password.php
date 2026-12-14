<?php
header('Content-Type: application/json');
//header('Access-Control-Allow-Origin: https://receive.cash');
//header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
//header('Access-Control-Allow-Headers: X-Requested-With, Content-Type, Accept');

// errors go to the log only - never to the client
ini_set('display_errors', '0');
error_reporting(E_ALL);
$post_body = file_get_contents("php://input");
$post_data = explode('&', $post_body);

foreach ($post_data as $data) {
  if (strpos($data, 'email=') === 0) {
    $email = urldecode(substr($data, 6));
  } elseif (strpos($data, 'verifCode=') === 0) {
    $verif_code = urldecode(substr($data, 10));
  } elseif (strpos($data, 'newPass=') === 0) {
    $newPass = urldecode(substr($data, 8));
  }
}

require_once 'env.php';
require_once 'db.php';
require_once 'passwords.php';
require_once 'codes.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';
require_once 'googleToken.php';
require_once 'sendEmail.php';

// errors go to the log only - never to the client
ini_set('display_errors', '0');
error_reporting(E_ALL);

$output = new stdClass();

$missing = null;
if (!isset($email)) {
  $missing = 'No email provided';
} elseif (!isset($verif_code)) {
  $missing = 'No verification code provided';
} elseif (!isset($newPass)) {
  $missing = 'No password provided';
} else {
  // password policy: checked before any database work, so the answer never
  // depends on the account or the code - a short password cannot be used to
  // probe either, and no verification-code miss is registered for it
  $missing = password_policy_error((string)$newPass);
}
if ($missing !== null) {
  http_response_code(400);
  $output->error = $missing;
  echo json_encode($output);
  return;
}
// generated codes are uppercase; hash_equals() is case-sensitive
$verif_code = normalize_code((string)$verif_code);

try {
  // per-IP backstop on the code verification endpoints (audit #8), before any
  // database work - the same default 30/15-minutes window its siblings use
  $ipBlockedFor = ip_rate_limit('verify');
  if ($ipBlockedFor > 0) {
    http_response_code(429);
    echo json_encode(throttle_response($ipBlockedFor, 'Too many attempts.'));
    return;
  }

  $conn = db_connect();
  $emailToken = md5($email);
  $result = db_query(
    $conn,
    "SELECT *, (pass_reset_code_expires_at IS NOT NULL AND pass_reset_code_expires_at > NOW()) AS code_fresh
     FROM users WHERE email = ?",
    's',
    [$emailToken]
  )->get_result();
  $rows_num = $result->num_rows;

  if ($rows_num === 1) {
    $user = $result->fetch_assoc();
    $storedCode = (string)($user['pass_reset_code'] ?? '');
    $codeCorrect = $storedCode !== '' && hash_equals($storedCode, (string)$verif_code);
    if ($codeCorrect && !empty($user['code_fresh'])) {
      $output->verif_code_correct = true;
      $pass_hash = new_password_hash($newPass);
      // single use: set the password and clear the reset code in the same write;
      // password = NULL only matters for legacy md5 rows (column retirement)
      db_query(
        $conn,
        "UPDATE users SET password_hash = ?, password = NULL, pass_reset_code = '', pass_reset_code_expires_at = NULL WHERE email = ?",
        'ss',
        [$pass_hash, $emailToken]
      );
      $output->password_reset = true;
      // a successful reset resets the lockout counters
      lockout_reset($conn, $emailToken, $user);

      // sessions minted for the old password cannot outlive it (audit #13):
      // every Firebase session issued to the account before now stops being
      // refreshable. The reset flow has no session of its own to keep, so
      // every existing one belongs to a signed-out device or an intruder.
      // Best effort: a failed revocation is logged, never an answer change.
      $newUid = (string)($user['uid'] ?? '');
      if ($newUid !== '') {
        revoke_firebase_sessions($newUid);
      }
      if (empty($user['uid_migrated'])) {
        // the legacy Firebase user (md5 uid) still exists until the account's
        // uid migration completes, and may still hold sessions under it
        revoke_firebase_sessions($emailToken);
      }

      // notification to the address that completed the reset (audit #13) -
      // the plain address is available only here, from the request. Its
      // failure is logged by send_email and must not un-report the reset.
      send_email(
        'Password reset - Receive.cash',
        'Your account password has been reset.',
        $email
      );
    } else {
      if ($storedCode !== '' && !$codeCorrect) {
        // wrong code: count the miss; the 5th kills the code (the same
        // counter verify_password_reset_code.php feeds, so attempts cannot
        // be split between the two code-entry endpoints)
        code_register_miss($conn, $emailToken, 'reset');
      }
      $output->verif_code_correct = false;
    }
  } else {
    // unknown address: the same body a stored code that does not match gets -
    // the response must not separate registered from unknown addresses
    $output->verif_code_correct = false;
  }
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
}

echo json_encode($output);
