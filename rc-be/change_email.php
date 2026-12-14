<?php
header('Content-Type: application/json');

// errors go to the log only - never to the client
ini_set('display_errors', '0');
error_reporting(E_ALL);

require_once 'env.php';
require_once 'db.php';
require_once 'passwords.php';
require_once 'uids.php';
require_once 'codes.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';
require_once 'sendEmail.php';

//database
$output = new stdClass();
$output->changed = false;
try {
  $conn = db_connect();

  // Two phases, one endpoint:
  //   - without verifCode: request - re-verify the current password, then email
  //     a confirmation code to the NEW address and store the pending change, so
  //     the confirm step is bound to the address the code was emailed to
  //     (a code emailed to A can never confirm a switch to B)
  //   - with verifCode: confirm - single-use code check, then the switch
  $uid = (string)($_POST['uid'] ?? '');          // md5 of the current address
  $currEmail = (string)($_POST['currEmail'] ?? '');
  $newEmail = (string)($_POST['newEmail'] ?? '');
  // generated codes are uppercase; hash_equals() is case-sensitive
  $verifCode = normalize_code((string)($_POST['verifCode'] ?? ''));
  $confirming = $verifCode !== '';

  //current email
  if ($uid === '' || $currEmail === '' || (!$confirming && $newEmail === '')) {
    if ($uid === '' || $currEmail === '') {
      $output->curr_email_error = 'Wrong current email';
    } else {
      $output->new_email_error = 'No new email provided';
    }
    echo json_encode($output);
    return;
  }
  $currEmailHash = md5($currEmail);
  // the client key is the account's random uid (current clients) or a legacy
  // md5 session key (sessions opened before the uid switch); whichever row it
  // resolves to, the supplied current email must be that account's actual
  // current address. One lookup feeds both phases - it carries the computed
  // columns each of them needs.
  $user = account_by_client_key(
    $conn,
    $uid,
    ', (lockedUntil IS NOT NULL AND lockedUntil > NOW()) AS locked_now,
            TIMESTAMPDIFF(SECOND, NOW(), lockedUntil) AS lock_seconds, '
      . code_resend_wait_sql()
      . ', (email_change_expires_at IS NOT NULL AND email_change_expires_at > NOW()) AS code_fresh'
  );
  // the row's existence and the address match are checked inside each phase,
  // answered with the generic failure that phase's wrong-credential path
  // produces: an unauthenticated caller must not be able to separate "no such
  // account" from "wrong password" (request) or "wrong code" (confirm)

  if (!$confirming) {
    //region Request phase - email the code to the new address
    // per-IP cap: 10 code emails per hour regardless of the address
    $ipBlockedFor = ip_rate_limit('email', 10, 3600);
    if ($ipBlockedFor > 0) {
      http_response_code(429);
      echo json_encode(throttle_response($ipBlockedFor, 'Too many code requests.'));
      return;
    }

    // the row was already fetched above, with the lockout and resend-wait
    // columns this phase reads

    // active per-account lock: 429 BEFORE any password hashing or comparison
    // (mirrors change_password.php and the login)
    $lockedResponse = lockout_active_response($user);
    if ($lockedResponse !== null) {
      http_response_code(429);
      echo json_encode($lockedResponse);
      return;
    }

    //password correct? Every failure this phase produces before a code is
    //stored is answered with the SAME wrong-password body, so the phase cannot
    //be used to test whether a third-party address is registered:
    //  - no row for the client key, or the supplied current email is not that
    //    account's address: generic answer, plus a dummy verify burning the
    //    hashing time a real check costs (a wrong address must not answer
    //    faster than a wrong password)
    //  - wrong password: counted towards the account lockout, exactly as in
    //    the login - without this the request phase would be an uncounted
    //    password-guessing channel
    //  the uniqueness and resend-wait checks used to run before this and were
    //  what let a caller probe registration without any password; they only
    //  run after a correct password now
    $password = (string)($_POST['password'] ?? '');
    if ($user === null || (string)$user['email'] !== $currEmailHash) {
      password_verify_dummy($password);
      $output->password_error = 'Wrong password';
      echo json_encode($output);
      return;
    }
    //dual-path check: modern password_hash or legacy md5 (permanent) - see passwords.php
    if (!verify_user_password($conn, $currEmailHash, $user, $password)) {
      lockout_register_failure($conn, $currEmailHash);
      $output->password_error = 'Wrong password';
      echo json_encode($output);
      return;
    }
    //✅️

    // a correct password is a successful authentication: clear any lockout
    // state, same as the other password-checking endpoints
    lockout_reset($conn, $currEmailHash, $user);

    // minimum 60 s between sends to the same address - reachable only with a
    // correct password, so the 429 cannot betray registered-ness to anyone
    // else
    if (!empty($user['resend_wait'])) {
      http_response_code(429);
      echo json_encode(throttle_response((int)$user['resend_wait'], 'Too many code requests.'));
      return;
    }
    //✅️

    //new email is different from current?
    $newEmailHash = md5($newEmail);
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

    // store the pending change: the confirm step must be bound to the address
    // the code was emailed to, not to whatever the client resubmits later;
    // a fresh code invalidates the old one and zeroes the wrong-entry counter
    $email_change_code = generate_code(EMAIL_CHANGE_CODE_LENGTH);
    db_query(
      $conn,
      'UPDATE users SET pending_email = ?, email_change_code = ?, email_change_expires_at = NOW() + INTERVAL 10 MINUTE, email_change_misses = 0, last_code_sent_at = NOW() WHERE email = ?',
      'sss',
      [$newEmailHash, $email_change_code, $currEmailHash]
    );

    // the address is user input - escape it for the HTML email body
    $email_sent = send_email(
      'Confirm your new email - Receive.cash',
      'Enter this code to confirm changing your account email to <strong>' . htmlspecialchars($newEmail, ENT_QUOTES, 'UTF-8') . '</strong>:<br /><br /><strong>' . $email_change_code . '</strong>',
      $newEmail
    );
    if ($email_sent === true) {
      $output->change_code_sent = true;
    } else {
      $output->error = $email_sent;
    }
    echo json_encode($output);
    return;
    //endregion
  }

  //region Confirm phase - verify the code, then switch
  // per-IP backstop on the code verification endpoints
  $ipBlockedFor = ip_rate_limit('verify');
  if ($ipBlockedFor > 0) {
    http_response_code(429);
    echo json_encode(throttle_response($ipBlockedFor, 'Too many attempts.'));
    return;
  }

  // no row for the client key, or the supplied current email is not that
  // account's address: answer exactly like a wrong or expired code, so this
  // phase cannot confirm registered-ness either (a registered account with a
  // wrong code gets the same body below)
  if ($user === null || (string)$user['email'] !== $currEmailHash) {
    $output->verif_error = 'Wrong or expired verification code';
    echo json_encode($output);
    return;
  }

  // the row was already fetched above, with code_fresh computed for this phase

  $pendingEmailHash = (string)($user['pending_email'] ?? '');
  $storedCode = (string)($user['email_change_code'] ?? '');
  $codeCorrect = $storedCode !== '' && hash_equals($storedCode, $verifCode);

  if ($pendingEmailHash === '' || !$codeCorrect || empty($user['code_fresh'])) {
    if ($storedCode !== '' && !$codeCorrect) {
      // wrong code: count the miss; the 5th kills the code
      code_register_miss($conn, $currEmailHash, 'email_change');
    }
    $output->verif_error = 'Wrong or expired verification code';
    echo json_encode($output);
    return;
  }
  //✅️

  // the pending address was free at request time - re-check before the switch:
  // another account may have claimed it in the meantime
  $claimCheck = db_query($conn, 'SELECT id FROM users WHERE email = ? LIMIT 1', 's', [$pendingEmailHash])->get_result();
  if ($claimCheck->num_rows > 0) {
    // unconfirmable - drop the pending change
    db_query(
      $conn,
      "UPDATE users SET pending_email = NULL, email_change_code = '', email_change_expires_at = NULL WHERE email = ?",
      's',
      [$currEmailHash]
    );
    $output->new_email_error = 'New email is already registered';
    echo json_encode($output);
    return;
  }
  //✅️

  // switch the email hash to the pending one the code was emailed to and drop
  // pending codes in the same write: codes emailed to the old address must
  // not stay valid for the account under its new one (verif_code is cleared
  // defensively - a row in this flow always has a password)
  db_query(
    $conn,
    "UPDATE users SET email = ?, pending_email = NULL, email_change_code = '', email_change_expires_at = NULL, verif_code = '', verif_code_expires_at = NULL, pass_reset_code = '', pass_reset_code_expires_at = NULL WHERE email = ?",
    'ss',
    [$pendingEmailHash, $currEmailHash]
  );
  // notification to the OLD address; the new address is not interpolated here
  // (only its md5 is known in this phase)
  send_email(
    'Email changed - Receive.cash',
    "Your account's email address has been changed.",
    $currEmail
  );

  // the account's uid is unrelated to the address, so the switch rotates
  // nothing: the Firebase session and every Firestore document stay exactly
  // as they are - only the users row's lookup key changed
  $output->changed = true;
  echo json_encode($output);
  return;
  //endregion
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
}
echo json_encode($output);
