<?php
header('Content-Type: application/json');

// errors go to the log only - never to the client
ini_set('display_errors', '0');
error_reporting(E_ALL);

require_once 'env.php';
require_once 'db.php';

$output = new stdClass();

if (!($_POST['email'] ?? '')) {
  http_response_code(400);
  $output->error = 'No email provided';
  echo json_encode($output);
  return;
}

try {
  $conn = db_connect();
  $email_hash = md5((string)$_POST['email']);
  // password IS NULL AND password_hash IS NULL: only accounts that never had a
  // password in either column may be deleted here (registration cancel); the
  // second NULL is the legacy-migration guard - an upgraded account has
  // password IS NULL but password_hash set and must not be deleted
  $result = db_query($conn, 'SELECT * FROM users WHERE email = ? AND password IS NULL AND password_hash IS NULL', 's', [$email_hash])->get_result();
  $userCount = $result->num_rows;
  if ($userCount) {
    db_query($conn, 'DELETE FROM users WHERE email = ? AND password IS NULL AND password_hash IS NULL', 's', [$email_hash]);
  }
  // one answer for a cancelled registration and an unknown address alike:
  // after this call no passwordless row for the address exists either way -
  // a differing response would report which addresses have an in-progress
  // registration
  $output->deleted = true;
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
}

echo json_encode($output);
