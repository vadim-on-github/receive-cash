<?php
header('Content-Type: application/json');
//header('Access-Control-Allow-Origin: https://receive.cash');
//header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
//header('Access-Control-Allow-Headers: X-Requested-With, Content-Type, Accept');

ini_set("display_errors", "1");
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

if (!isset($email) && !isset($verif_code)) {
  echo 'Email and verification code not provided';
  return;
} elseif (!isset($email)) {
  echo 'No email provided';
  return;
} elseif (!isset($verif_code)) {
  echo 'No verification code provided';
  return;
}

require_once 'env.php';
require_once 'db.php';
require_once 'ipratelimit.php';
require_once 'sendEmail.php';

$output = new stdClass();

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
  $result = db_query(
    $conn,
    "SELECT *, (pass_reset_code_expires_at IS NOT NULL AND pass_reset_code_expires_at > NOW()) AS code_fresh
     FROM users WHERE email = ?",
    's',
    [$emailToken]
  )->get_result();
  $rows_num = $result->num_rows;

  if ($rows_num === 1) {
    $output->user_found = true;
    $user = $result->fetch_assoc();
    $storedCode = (string)($user['pass_reset_code'] ?? '');
    if ($storedCode !== '' && hash_equals($storedCode, (string)$verif_code) && !empty($user['code_fresh'])) {
      $output->verif_code_correct = true;
    } else {
      $output->verif_code_correct = false;
    }
  } else {
    $output->user_found = false;
  }
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
}

echo json_encode($output);
