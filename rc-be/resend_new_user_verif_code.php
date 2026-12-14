<?php
header('Content-Type: application/json');
//header('Access-Control-Allow-Origin: https://receive.cash');
//header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
//header('Access-Control-Allow-Headers: X-Requested-With, Content-Type, Accept');

// errors go to the log only - never to the client
ini_set('display_errors', '0');
error_reporting(E_ALL);

require_once 'env.php';
require_once 'db.php';
require_once 'codes.php';
require_once 'passwords.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';
require_once 'sendEmail.php';

$email = $_POST['email'] ?? '';

$output = new stdClass();

if (!$email) {
    http_response_code(400);
    $output->error = 'No email provided';
    echo json_encode($output);
    return;
}

try {
    // per-IP cap: 10 code emails per hour regardless of the address
    $ipBlockedFor = ip_rate_limit('email', 10, 3600);
    if ($ipBlockedFor > 0) {
        http_response_code(429);
        echo json_encode(throttle_response($ipBlockedFor, 'Too many code requests.'));
        return;
    }

    $conn = db_connect();
    $email_hash = md5($email);
    $result = db_query(
        $conn,
        'SELECT *, ' . code_resend_wait_sql() . ' FROM users WHERE email = ?',
        's',
        [$email_hash]
    )->get_result();
    $rows_num = $result->num_rows;

    if ($rows_num > 0) {
        $user = $result->fetch_assoc();

        // minimum 60 s between sends to the same address, before any email
        if (!empty($user['resend_wait'])) {
            http_response_code(429);
            echo json_encode(throttle_response((int)$user['resend_wait'], 'Too many code requests.'));
            return;
        }

        // a registration code is only for accounts still setting one up:
        // rows that already have a password (either hash column) are past
        // registration and never need one (audit #18). The answer stays the
        // same verif_code_resent body a registered or unknown address gets,
        // so the endpoint cannot be used to test for a password either.
        if (!user_has_password($user)) {
            // a fresh code invalidates the old one and zeroes the wrong-entry counter
            $verif_code = generate_code(SIGNUP_CODE_LENGTH);
            db_query(
                $conn,
                'UPDATE users SET verif_code = ?, verif_code_expires_at = NOW() + INTERVAL 10 MINUTE, verif_misses = 0, last_code_sent_at = NOW() WHERE email = ?',
                'ss',
                [$verif_code, $email_hash]
            );
            $email_sent = send_email('Email verification - Receive.cash', 'Enter this code during registration:<br /><br /><strong>' . $verif_code . '</strong>', $email);
            if ($email_sent !== true) {
                $output->email_error = $email_sent;
            }
        }
        $output->verif_code_resent = true;
    } else {
        // unknown address: the same body a resent code gets, without sending
        // one - the response must not separate registered from unknown
        // addresses ("if the address is registered, a code has been sent")
        $output->verif_code_resent = true;
    }
} catch (Throwable $e) {
    http_response_code(500);
    $output->error = 'Internal server error';
}

echo json_encode($output);
