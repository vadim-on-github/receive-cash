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
  }
}

require_once 'env.php';
require_once 'db.php';
require_once 'codes.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';
require_once 'sendEmail.php';

$output = new stdClass();

if (!$email) {
  http_response_code(400);
  $output->error = 'No email provided';
  echo json_encode($output);
  return;
}

try {
  // per-IP cap: 10 code emails per hour regardless of the address - and
  // therefore unable to leak registered-ness
  $ipBlockedFor = ip_rate_limit('email', 10, 3600);
  if ($ipBlockedFor > 0) {
    http_response_code(429);
    echo json_encode(throttle_response($ipBlockedFor, 'Too many code requests.'));
    return;
  }

  $conn = db_connect();
  $emailToken = md5($email);
  $result = db_query(
    $conn,
    'SELECT *, ' . code_resend_wait_sql() . ' FROM users WHERE email = ?',
    's',
    [$emailToken]
  )->get_result();
  $rows_num = $result->num_rows;

  $sendAttempted = false;
  if ($rows_num === 1) {
    $user = $result->fetch_assoc();

    if (empty($user['resend_wait'])) {
      // a fresh code invalidates the old one and zeroes the wrong-entry counter
      $verif_code = generate_code(RESET_CODE_LENGTH);
      db_query(
        $conn,
        'UPDATE users SET pass_reset_code = ?, pass_reset_code_expires_at = NOW() + INTERVAL 15 MINUTE, reset_misses = 0, last_code_sent_at = NOW() WHERE email = ?',
        'ss',
        [$verif_code, $emailToken]
      );
      $email_sent = send_email('Password reset - Receive.cash', 'Enter this code to change your password:<br /><br /><strong>' . $verif_code . '</strong>', $email);
      $sendAttempted = true;
      if ($email_sent !== true) {
        // ops visibility only: the response must not distinguish a registered
        // address from an unknown one, so send failures go to the log
        error_log('Password reset email failed: ' . $email_sent);
      }
    }
    // inside the 60 s resend window the send is skipped silently: the response
    // stays identical to the unknown-address one - a 429 here would only be
    // reachable for registered addresses and would betray exactly that
  }

  if (!$sendAttempted) {
    // the SMTP send runs only for registered addresses and takes a few
    // hundred milliseconds; without padding, response timing alone would undo
    // the neutral response above (mod_php cannot flush the body before the
    // send). Burn a randomized interval that overlaps the send-time
    // distribution so the two are hard to separate remotely - this is a
    // mitigation, not parity: a send slow enough to fall outside the range is
    // still distinguishable with enough samples. Tune the range to the
    // observed send duration of the mail relay.
    usleep(random_int(150000, 1500000));
  }

  // one neutral response for registered and unknown addresses alike: "if the
  // address is registered, a code has been sent"
  $output->requested = true;
} catch (Throwable $e) {
  http_response_code(500);
  $output->error = 'Internal server error';
}

echo json_encode($output);
