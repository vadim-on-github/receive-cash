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

$output = new stdClass();

if (!$email) {
    http_response_code(400);
    $output->error = 'No email provided';
    echo json_encode($output);
    return;
}

require_once 'env.php';
require_once 'db.php';
require_once 'passwords.php';
require_once 'uids.php';
require_once 'codes.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';
require_once 'sendEmail.php';
require_once 'cleanup_stale_accounts.php';

try {
    // per-IP cap: 10 code emails per hour regardless of the address - bounds
    // the open-relay abuse and how many addresses one IP can probe
    $ipBlockedFor = ip_rate_limit('email', 10, 3600);
    if ($ipBlockedFor > 0) {
        http_response_code(429);
        echo json_encode(throttle_response($ipBlockedFor, 'Too many code requests.'));
        return;
    }

    $conn = db_connect();
    cleanup_stale_accounts($conn);
    $email_hash = md5($email);
    $result = db_query(
        $conn,
        'SELECT *, ' . code_resend_wait_sql() . ' FROM users WHERE email = ?',
        's',
        [$email_hash]
    )->get_result();
    $rows_num = $result->num_rows;

    $verif_code = generate_code(SIGNUP_CODE_LENGTH);

    if ($rows_num === 0) {
        // every row is born with its random public uid and marked migrated -
        // nothing of a new account is ever published under the md5 key
        db_query(
            $conn,
            'INSERT INTO users(email, uid, uid_migrated, verif_code, verif_code_expires_at, last_code_sent_at) VALUES(?, ?, 1, ?, NOW() + INTERVAL 10 MINUTE, NOW())',
            'sss',
            [$email_hash, generate_account_uid(), $verif_code]
        );
        $email_sent = send_email('Email verification - Receive.cash', 'Enter this code during registration:<br /><br /><strong>' . $verif_code . '</strong>', $email);
        if ($email_sent === true) {
            $output->email_sent = true;
        } else {
            $output->email_error = $email_sent;
        }
    } else {
        $user = $result->fetch_assoc();

        // minimum 60 s between sends to the same address, before any email
        if (!empty($user['resend_wait'])) {
            http_response_code(429);
            echo json_encode(throttle_response((int)$user['resend_wait'], 'Too many code requests.'));
            return;
        }

        // password_set: the registration form offers a login instead. This is
        // the deliberately KEPT enumeration residual of the signup flow (the
        // response says the address is registered and has a password) - the
        // owner chose the "log in instead" convenience over a neutral
        // response that would leave a password-account holder waiting for a
        // code email that never comes. user_created / user_already_present
        // (new vs in-progress registration) were removed: nothing reads them
        // and they told registered-ness apart.
        $output->password_set = user_has_password($user); // covers both hash generations (legacy md5 rows count)

        if (!$output->password_set) {
            // a fresh code invalidates the old one and zeroes the wrong-entry counter
            db_query(
                $conn,
                'UPDATE users SET verif_code = ?, verif_code_expires_at = NOW() + INTERVAL 10 MINUTE, verif_misses = 0, last_code_sent_at = NOW() WHERE email = ?',
                'ss',
                [$verif_code, $email_hash]
            );

            $email_sent = send_email('Email verification - Receive.cash', 'Enter this code during registration:<br /><br /><strong>' . $verif_code . '</strong>', $email);
            if ($email_sent === true) {
                $output->email_sent = true;
            } else {
                $output->email_error = $email_sent;
            }
        }
    }

    $output->registered = true;
} catch (Throwable $e) {
    http_response_code(500);
    $output->error = 'Internal server error';
}

echo json_encode($output);
