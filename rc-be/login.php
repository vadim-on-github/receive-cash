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
    $email = urldecode(substr($data, 6));
  } elseif (strpos($data, 'pass=') === 0) {
    $pass = urldecode(substr($data, 5));
  } elseif (strpos($data, 'migrationDone=') === 0) {
    // set by the client on the round-trip that confirms its one-time
    // legacy-uid migration (same credentials, password-checked again here)
    $migrationDone = urldecode(substr($data, 14));
  }
}

if (!$email || !$pass) {
  http_response_code(400);
  $output = new stdClass();
  $output->error = 'No email or pass provided';
  echo json_encode($output);
  return;
}

$output = new stdClass();
try {
  $conn = db_connect();
  $emailHash = md5($email);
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

  // 1) active per-account lock: answer with 429 BEFORE any password hashing or
  //    comparison; attempts made during a lockout increment nothing (the lock
  //    neither extends itself nor accelerates the next one)
  $lockedResponse = lockout_active_response($user);
  if ($lockedResponse !== null) {
    http_response_code(429);
    echo json_encode($lockedResponse);
    return;
  }

  // 2) per-IP backstop, sized well above the first lockout threshold so the
  //    DB lock's message and wait always win for real accounts
  $ipBlockedFor = ip_rate_limit('login');
  if ($ipBlockedFor > 0) {
    http_response_code(429);
    echo json_encode(throttle_response($ipBlockedFor, 'Too many attempts.'));
    return;
  }

  $output->registered = true;
  if ($user === null) {
    // 3) unknown email: the IDENTICAL generic invalid-credentials response a
    //    wrong password gets (no enumeration, no counter - there is no row to
    //    count on). The dummy verify burns the hashing time a real check
    //    costs, so the unknown row is not given away by timing either.
    password_verify_dummy($pass);
    $output->password_set = true;
    $output->pass_correct = false;
  } elseif (!user_has_password($user)) {
    $output->password_set = false;
  } else {
    $output->password_set = true;
    if (verify_user_password($conn, $emailHash, $user, $pass)) {
      lockout_reset($conn, $emailHash, $user);
      // a successful login proves ownership, so a pending reset code is no
      // longer needed - drop it, but only write when one is actually pending
      // (logins are far more frequent than resets)
      if ((string)($user['pass_reset_code'] ?? '') !== '') {
        db_query(
          $conn,
          "UPDATE users SET pass_reset_code = '', pass_reset_code_expires_at = NULL WHERE email = ?",
          's',
          [$emailHash]
        );
      }

      // public identity: the account's random uid, generated here for rows
      // created before the column existed - it is what the Firebase Auth user
      // and every public page's owner field carry
      $accountUid = account_ensure_uid($conn, $user);

      // one-time legacy migration: while uid_migrated is 0 the account's
      // Firestore data still sits under the md5 email key, so the response
      // also carries a token for that uid. The client moves the data and
      // confirms by re-posting the same credentials with migrationDone, which
      // flips the flag here - the completion signal is password-checked, not
      // client-trusted state. Until then every login re-offers the legacy uid,
      // so a migration interrupted anywhere simply reruns on the next one.
      $needsUidMigration = empty($user['uid_migrated']);
      if ($needsUidMigration && !empty($migrationDone)) {
        db_query($conn, 'UPDATE users SET uid_migrated = 1 WHERE id = ?', 'i', [(int)$user['id']]);
        $needsUidMigration = false;
      }

      $output->pass_correct = true;
      $output->uid = $accountUid;
      $output->token = create_custom_token($accountUid);
      if ($needsUidMigration) {
        $output->legacy_uid = $user['email'];
        $output->legacy_token = create_custom_token($user['email']);
      }
    } else {
      lockout_register_failure($conn, $emailHash);
      $output->pass_correct = false;
    }
  }
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
}
echo json_encode($output);
