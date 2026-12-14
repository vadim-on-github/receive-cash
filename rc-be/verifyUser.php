<?php
header('Content-Type: application/json');

// errors go to the log only - never to the client
ini_set('display_errors', '0');
error_reporting(E_ALL);

require_once 'env.php';
require_once 'db.php';
require_once 'codes.php';
require_once 'lockout.php';
require_once 'ipratelimit.php';
require_once 'sendEmail.php';
require_once 'googleToken.php';

$output = new stdClass();
$email = $_POST['email'] ?? '';
$verifCodeProvided = normalize_code((string)($_POST['verifCode'] ?? ''));

if (!$email || !$verifCodeProvided) {
    http_response_code(400);
    $output->error = 'No email or verification code provided';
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

    $emailHash = md5($email);
    $result = db_query(
        $conn,
        "SELECT *, (verif_code_expires_at IS NOT NULL AND verif_code_expires_at > NOW()) AS code_fresh
         FROM users WHERE email = ?",
        's',
        [$emailHash]
    )->get_result();
    $rows_num = $result->num_rows;
    if ($rows_num > 0) {
        $user = $result->fetch_assoc();
        $verifCodeStored = (string)($user['verif_code'] ?? '');
        $codeCorrect = $verifCodeStored !== '' && hash_equals($verifCodeStored, $verifCodeProvided);
        if ($codeCorrect && !empty($user['code_fresh'])) {
            $output->verified = true;
        } else {
            if ($verifCodeStored !== '' && !$codeCorrect) {
                // wrong code: count the miss; the 5th kills the code and a
                // resend becomes the only way forward
                code_register_miss($conn, $emailHash, 'verif');
            }
            $output->verified = false;
            $output->verif_error = 'Wrong code';
        }
    } else {
        // unknown address: the same body a wrong code gets - the response must
        // not separate registered from unknown addresses
        $output->verified = false;
        $output->verif_error = 'Wrong code';
    }
} catch (Throwable $e) {
    http_response_code(500);
    $output->error = 'Internal server error';
}

echo json_encode($output);
