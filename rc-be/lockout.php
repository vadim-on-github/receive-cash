<?php
// DB-persisted per-account login throttling.
//
// State lives on the users row (survives restarts, counts across source IPs):
//   - failedLoginAttempts: cumulative failures since the last success; NOT
//     reset when a lockout triggers
//   - lockoutCount: lockouts triggered since the last success; determines the
//     next threshold and wait duration
//   - lockedUntil: while in the future, logins are blocked; expiry is checked
//     lazily against NOW() - no cron/timer needed
//
// Thresholds escalate per lockout: #1 after 10 failures, then +8 (18), +5 (23),
// then +3 for every further one (26, 29, 32, ...). Waits: 1 -> 3 -> 5 -> 8 ->
// 10 minutes, capped at 15. A hard "account locked" state is deliberately NOT
// used: escalating waits with a cap bound the abuse of anyone deliberately
// feeding wrong passwords to keep a victim waiting.
//
// Contract for 429 responses: {"error": "Too many login attempts. Please try
// again in 3 minutes.", "retryAt": "<absolute ISO timestamp>"} - retryAt lets
// the client count down without further requests.

require_once 'db.php';

//region Thresholds & waits

/** cumulative failure count that triggers the next lockout, given lockoutCount */
function lockout_next_threshold(int $lockoutCount): int
{
    if ($lockoutCount <= 0) {
        return 10;
    }
    if ($lockoutCount === 1) {
        return 18;
    }
    return 23 + ($lockoutCount - 2) * 3;
}

/** wait in minutes for the lockout being triggered (1-based lockout number) */
function lockout_wait_minutes(int $lockoutNumber): int
{
    $waits = [1, 3, 5, 8, 10];
    return ($lockoutNumber >= 1 && $lockoutNumber <= count($waits)) ? $waits[$lockoutNumber - 1] : 15;
}

//endregion

//region 429 response helpers

/** human wait text: "45 seconds", "1 minute", "2 minutes 30 seconds" */
function throttle_wait_text(int $seconds): string
{
    if ($seconds < 60) {
        return $seconds . ($seconds === 1 ? ' second' : ' seconds');
    }
    $minutes = intdiv($seconds, 60);
    $rest = $seconds % 60;
    $text = $minutes . ($minutes === 1 ? ' minute' : ' minutes');
    if ($rest > 0) {
        $text .= ' ' . $rest . ($rest === 1 ? ' second' : ' seconds');
    }
    return $text;
}

/** {"error": "...", "retryAt": "<ISO>"} for a 429; $message has no wait text */
function throttle_response(int $secondsRemaining, string $message = 'Too many login attempts.'): stdClass
{
    $seconds = max(1, $secondsRemaining);
    $out = new stdClass();
    $out->error = $message . ' Please try again in ' . throttle_wait_text($seconds) . '.';
    $out->retryAt = gmdate('Y-m-d\TH:i:s.000\Z', time() + $seconds);
    return $out;
}

/**
 * active-lock check against fields computed by MySQL in the SELECT
 * (locked_now / lock_seconds); returns the 429 body or null when not locked
 */
function lockout_active_response(?array $user): ?stdClass
{
    if ($user !== null && !empty($user['locked_now'])) {
        return throttle_response((int)$user['lock_seconds']);
    }
    return null;
}

//endregion

//region Counter updates

/**
 * wrong password: increment the cumulative failure count and, when it reaches
 * the next threshold, trigger the next lockout - all atomically in one row
 * lock (safe under concurrent attempts). Attempts made during an active
 * lockout never reach this: callers check the lock first, so the lock neither
 * extends itself nor accelerates the next one.
 *
 * MySQL evaluates SET assignments left to right and later assignments see
 * updated values, so:
 *   - clause 1 increments failedLoginAttempts;
 *   - clauses 2-3 read the ALREADY incremented value (no +1);
 *   - clause 2 (lockedUntil) still sees the ORIGINAL lockoutCount, so
 *     lockoutCount + 1 is the number of the lockout being triggered;
 *   - clause 3 then increments lockoutCount.
 */
function lockout_register_failure(mysqli $conn, string $emailHash): void
{
    $threshold = 'CASE WHEN lockoutCount = 0 THEN 10 WHEN lockoutCount = 1 THEN 18 ELSE 23 + (lockoutCount - 2) * 3 END';
    $waitMinutes = 'CASE WHEN lockoutCount + 1 = 1 THEN 1 WHEN lockoutCount + 1 = 2 THEN 3 WHEN lockoutCount + 1 = 3 THEN 5 WHEN lockoutCount + 1 = 4 THEN 8 WHEN lockoutCount + 1 = 5 THEN 10 ELSE 15 END';
    $trigger = "failedLoginAttempts >= $threshold";
    db_query(
        $conn,
        "UPDATE users SET
            failedLoginAttempts = failedLoginAttempts + 1,
            lockedUntil = IF($trigger, NOW() + INTERVAL ($waitMinutes) MINUTE, lockedUntil),
            lockoutCount = lockoutCount + IF($trigger, 1, 0)
         WHERE email = ?",
        's',
        [$emailHash]
    );
}

/** success (or successful password change/reset): reset all three fields, but only write when something changed */
function lockout_reset(mysqli $conn, string $emailHash, ?array $user): void
{
    if ($user === null) {
        return;
    }
    if ((int)($user['failedLoginAttempts'] ?? 0) === 0
        && (int)($user['lockoutCount'] ?? 0) === 0
        && ($user['lockedUntil'] ?? null) === null) {
        return;
    }
    db_query(
        $conn,
        'UPDATE users SET failedLoginAttempts = 0, lockoutCount = 0, lockedUntil = NULL WHERE email = ?',
        's',
        [$emailHash]
    );
}

//endregion
