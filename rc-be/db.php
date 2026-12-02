<?php
// Shared database helper.
// mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT) makes connection,
// prepare and execution failures throw instead of returning false, so no
// mysqli_error() text can ever reach a client. Endpoints wrap their queries in
// a top-level try/catch that answers with a generic 500 JSON.

require_once 'env.php';

/** connect with exceptions enabled; throws on any failure */
function db_connect(): mysqli
{
    global $db_host, $db_user, $db_pass, $db_name;
    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    $conn = new mysqli($db_host, $db_user, $db_pass, $db_name);
    $conn->set_charset('utf8mb4');
    return $conn;
}

/** prepare + bind + execute in one call; throws on any failure */
function db_query(mysqli $conn, string $sql, string $types = '', array $params = []): mysqli_stmt
{
    $stmt = $conn->prepare($sql);
    if ($types !== '') {
        $stmt->bind_param($types, ...$params);
    }
    $stmt->execute();
    return $stmt;
}
