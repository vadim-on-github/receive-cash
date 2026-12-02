<?php
// Per-IP backstop limiter for login and the code
// verification endpoints. In-memory and volatile BY DESIGN: it only slows
// probes against unknown usernames and sustained flooding, and its store is
// acceptable to lose on restart. Sized WELL ABOVE the first per-account
// lockout threshold (10 vs 30) so the DB lock's message and wait always win
// for real accounts - this limiter must never mask the account lock. It never
// stores per-account state.

const IP_LIMIT_MAX_REQUESTS = 30;
const IP_LIMIT_WINDOW_SECONDS = 900; // 15 minutes

/**
 * count one request for $bucket/$client IP; returns 0 when allowed, otherwise
 * the seconds until the oldest request in the window ages out
 */
function ip_rate_limit(string $bucket, int $maxRequests = IP_LIMIT_MAX_REQUESTS, int $windowSeconds = IP_LIMIT_WINDOW_SECONDS): int
{
    static $hits = []; // "bucket|ip" => [unix timestamps, oldest first]

    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $key = $bucket . '|' . $ip;
    $now = time();

    // keep only timestamps inside the window
    $timestamps = array_values(array_filter(
        $hits[$key] ?? [],
        static fn(int $t): bool => $t > $now - $windowSeconds
    ));

    if (count($timestamps) >= $maxRequests) {
        $hits[$key] = $timestamps;
        // the window frees up when the oldest hit ages out
        return max(1, $timestamps[0] + $windowSeconds - $now);
    }

    $timestamps[] = $now;
    $hits[$key] = $timestamps;

    // opportunistic cleanup so abandoned buckets cannot grow without bound
    if (count($hits) > 5000) {
        foreach ($hits as $k => $t) {
            $t = array_values(array_filter($t, static fn(int $ts): bool => $ts > $now - $windowSeconds));
            if ($t === []) {
                unset($hits[$k]);
            } else {
                $hits[$k] = $t;
            }
        }
    }

    return 0;
}
