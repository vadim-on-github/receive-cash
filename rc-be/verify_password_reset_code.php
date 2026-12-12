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
  }
}

require_once 'env.php';
require_once 'db.php';
require_once 'codes.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';
require_once 'sendEmail.php';

$output = new stdClass();

$missing = null;
if (!isset($email) && !isset($verif_code)) {
  $missing = 'Email and verification code not provided';
} elseif (!isset($email)) {
  $missing = 'No email provided';
} elseif (!isset($verif_code)) {
  $missing = 'No verification code provided';
}
if ($missing !== null) {
  http_response_code(400);
  $output->error = $missing;
  echo json_encode($output);
  return;
}

try {
  $conn = db_connect();

  // per-IP backstop on the code verification endpoints
  $ipBlockedFor = ip_rate_limit('verify');
  if ($ipBlockedFor > 0) {
    http_response_code(429);
    echo json_encode(throttle_response($ipBlockedFor, 'Too many attempts.'));
    return;
  }

  $emailToken = md5($email);
  // generated codes are uppercase; hash_equals() is case-sensitive
  $verif_code = normalize_code((string)$verif_code);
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
    $codeCorrect = $storedCode !== '' && hash_equals($storedCode, $verif_code);
    if ($codeCorrect && !empty($user['code_fresh'])) {
      $output->verif_code_correct = true;
    } else {
      if ($storedCode !== '' && !$codeCorrect) {
        // wrong code: count the miss; the 5th kills the code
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
