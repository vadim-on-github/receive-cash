<?php
// Per-IP backstop limiter for login, the code verification endpoints and the
// code-sending endpoints. It only slows probes against unknown usernames,
// code brute-force and sustained email flooding - sized WELL ABOVE the
// per-account limits (30 vs 10 login failures, 10 emails/hour) so the
// per-account locks always win for real accounts. It never stores
// per-account state.
//
// The store is a small JSON file in the shared temp dir guarded by an
// exclusive flock. Plain function statics cannot count across requests -
// PHP's request lifecycle re-initializes them on every request under every
// request-based SAPI (FPM, mod_php, the CLI server), which silently turned
// the original in-memory array into a no-op. The file store is still
// volatile BY DESIGN: it lives in the temp dir, dies with the machine and
// self-cleans as windows slide.

const IP_LIMIT_MAX_REQUESTS = 30;
const IP_LIMIT_WINDOW_SECONDS = 900; // 15 minutes
const IP_LIMIT_PRUNE_OLDER_THAN = 3600; // the longest window in use (email cap)

function ip_limit_store_path(): string
{
    return sys_get_temp_dir() . '/receive-cash-ip-limit.json';
}

/**
 * count one request for $bucket/$client IP; returns 0 when allowed, otherwise
 * the seconds until the oldest request in the window ages out.
 * Fails OPEN (with an error_log entry): a backstop must degrade to no-op,
 * never take the endpoint down.
 */
function ip_rate_limit(string $bucket, int $maxRequests = IP_LIMIT_MAX_REQUESTS, int $windowSeconds = IP_LIMIT_WINDOW_SECONDS): int
{
    $path = ip_limit_store_path();
    $fh = @fopen($path, 'c+'); // read/write, create if missing, do not truncate
    if ($fh === false || !flock($fh, LOCK_EX)) {
        error_log('IP rate limiter: cannot lock ' . $path . ' - backstop disabled for this request');
        if (is_resource($fh)) {
            fclose($fh);
        }
        return 0;
    }

    $hits = json_decode((string)stream_get_contents($fh), true);
    if (!is_array($hits)) {
        $hits = [];
    }

    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $key = $bucket . '|' . $ip;
    $now = time();

    // keep only timestamps inside the window
    $timestamps = array_values(array_filter(
        $hits[$key] ?? [],
        static fn($t): bool => is_int($t) && $t > $now - $windowSeconds
    ));

    if (count($timestamps) >= $maxRequests) {
        $hits[$key] = $timestamps;
        ip_limit_store_write($fh, $hits);
        // the window frees up when the oldest hit ages out
        return max(1, $timestamps[0] + $windowSeconds - $now);
    }

    $timestamps[] = $now;
    $hits[$key] = $timestamps;

    // opportunistic cleanup so abandoned buckets cannot grow without bound
    if (count($hits) > 5000) {
        foreach ($hits as $k => $t) {
            $t = array_values(array_filter(
                (array)$t,
                static fn($ts): bool => is_int($ts) && $ts > $now - IP_LIMIT_PRUNE_OLDER_THAN
            ));
            if ($t === []) {
                unset($hits[$k]);
            } else {
                $hits[$k] = $t;
            }
        }
    }

    ip_limit_store_write($fh, $hits);
    return 0;
}

/** replace the store's contents under the held lock */
function ip_limit_store_write($fh, array $hits): void
{
    rewind($fh);
    ftruncate($fh, 0);
    fwrite($fh, json_encode($hits));
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
}
