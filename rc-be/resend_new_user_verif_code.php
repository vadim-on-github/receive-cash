<?php
header('Content-Type: application/json');
//header('Access-Control-Allow-Origin: https://receive.cash');
//header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
//header('Access-Control-Allow-Headers: X-Requested-With, Content-Type, Accept');

ini_set("display_errors", "1");
error_reporting(E_ALL);

$email = $_POST['email'];

if (!$email) {
  echo 'No email provided';
  return;
}

require_once 'env.php';
require_once 'db.php';
require_once 'sendEmail.php';

$output = new stdClass();

function getVerifCode($num_of_chars)
{
  $chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  $codeGood = true;

  do {
    $randomStr = '';

    for ($i = 0; $i < $num_of_chars; $i++) {
      $index = rand(0, strlen($chars) - 1);
      $randomStr .= $chars[$index];
    }

    if (strpos($randomStr, '666') !== false) {
      $codeGood = false;
    } elseif (strpos($randomStr, '999') !== false) {
      $codeGood = false;
    } elseif (strpos($randomStr, '333') !== false) {
      $codeGood = false;
    } elseif (strpos($randomStr, '369') !== false) {
      $codeGood = false;
    } elseif (strpos($randomStr, '396') !== false) {
      $codeGood = false;
    } elseif (strpos($randomStr, '693') !== false) {
      $codeGood = false;
    } elseif (strpos($randomStr, '639') !== false) {
      $codeGood = false;
    } elseif (strpos($randomStr, '963') !== false) {
      $codeGood = false;
    } elseif (strpos($randomStr, '639') !== false) {
      $codeGood = false;
    }
  } while (!$codeGood);

  return $randomStr;
}

try {
  $conn = db_connect();
  $email_hash = md5($email);
  $result = db_query($conn, 'SELECT * FROM users WHERE email = ?', 's', [$email_hash])->get_result();
  $rows_num = $result->num_rows;

  if ($rows_num > 0) {
    $verif_code = getVerifCode(5);
    db_query(
      $conn,
      "UPDATE users SET verif_code = ?, verif_code_expires_at = NOW() + INTERVAL 10 MINUTE WHERE email = ?",
      'ss',
      [$verif_code, $email_hash]
    );
    $email_sent = send_email('Email verification - Receive.cash', 'Enter this code during registration:<br /><br /><strong>' . $verif_code . '</strong>', $email);
    if ($email_sent !== true) {
      $output->email_error = $email_sent;
    }
    $output->verif_code_resent = true;
  } else {
    $output->user_not_found = true;
  }
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
}

echo json_encode($output);
