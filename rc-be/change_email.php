<?php
header('Content-Type: application/json');
require_once 'env.php';
require_once 'db.php';
require_once 'passwords.php';
require_once 'googleToken.php';
require_once 'sendEmail.php';

//database
$output = new stdClass();
$output->changed = false;
try {
  $conn = db_connect();
  //✅️

  //current email
  $currEmailHash = md5((string)($_POST['currEmail'] ?? ''));
  if ($currEmailHash !== $_POST['uid']) {
    $output->curr_email_error = 'Wrong current email';
    echo json_encode($output);
    return;
  }
  $result = db_query($conn, 'SELECT * FROM users WHERE email = ?', 's', [$currEmailHash])->get_result();
  $rows_num = $result->num_rows;
  $user = $result->fetch_assoc();
  if ($rows_num === 0) {
    $output->curr_email_error = "Couldn't find the current email in the system";
    echo json_encode($output);
    return;
  }
  //✅️

  //new email is different from current?
  $newEmailHash = md5((string)($_POST['newEmail'] ?? ''));
  if ($currEmailHash === $newEmailHash) {
    $output->new_email_error = 'New email is the same as the old';
    echo json_encode($output);
    return;
  }
  //✅️

  //new email is unique?
  $checkIfNewEmailExistsResult = db_query($conn, 'SELECT * FROM users WHERE email = ?', 's', [$newEmailHash])->get_result();
  $rows_num = $checkIfNewEmailExistsResult->num_rows;
  if ($rows_num > 0) {
    $output->new_email_error = 'New email is already registered';
    echo json_encode($output);
    return;
  }
  //✅️

  //password correct? (the current-email row was already fetched above)
  //dual-path check: modern password_hash or legacy md5 (permanent) - see passwords.php
  if (!verify_user_password($conn, $currEmailHash, $user, (string)($_POST['password'] ?? ''))) {
    $output->password_error = 'Wrong password';
    echo json_encode($output);
    return;
  }
  //✅️

  // switch the email hash and drop pending codes in the same write: a code
  // emailed to the old address must not stay valid for the account under its
  // new one (verif_code is cleared defensively - a passwordless row can never
  // reach this endpoint)
  db_query(
    $conn,
    "UPDATE users SET email = ?, verif_code = '', verif_code_expires_at = NULL, pass_reset_code = '', pass_reset_code_expires_at = NULL WHERE email = ?",
    'ss',
    [$newEmailHash, $currEmailHash]
  );
  $email_sent = send_email(
    'Email changed - Receive.cash',
    "Your account's email address has been changed to " . $_POST['newEmail'],
    $_POST['currEmail']
  );
  if ($email_sent !== true) {
    $output->error = $email_sent;
  }

  $output->changed = true;
  $output->new_uid = $newEmailHash;
  $output->token = create_custom_token($newEmailHash);
  $output->tokenForOldUid = create_custom_token($currEmailHash);
  echo json_encode($output);
  return;
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
}
echo json_encode($output);
