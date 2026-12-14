<?php
// errors go to the log only - never to the client
ini_set('display_errors', '0');
error_reporting(E_ALL);

global $siteUrl;
require_once 'env.php';
require_once 'ipratelimit.php';

//region response hardening and per-IP cap (audit #6/#7).
// Every response here is a relaid third-party image or an empty not-found
// answer, so the CSP is locked down before anything else: a script-bearing
// SVG opened directly in a browser must not execute in the API origin, while
// the inline-style allowance keeps legitimate SVG fills rendering.
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'");

// The endpoint is anonymous and a cold cache miss below fans out into up to
// five outbound fetches of up to 2 MB each, in the same PHP worker pool the
// login endpoints share. The cap is sized well above real usage (one request
// per crypto card per cold page view; the Cache-Control headers on the
// responses keep repeat views in the browser's own cache entirely).
const ICON_IP_MAX_REQUESTS = 120;
const ICON_IP_WINDOW_SECONDS = 900; // 15 minutes

$ipBlockedFor = ip_rate_limit('icon', ICON_IP_MAX_REQUESTS, ICON_IP_WINDOW_SECONDS);
if ($ipBlockedFor > 0) {
    http_response_code(429);
    header('Retry-After: ' . $ipBlockedFor);
    header('Cache-Control: no-store');
    return;
}
//endregion

//region SSRF guard — validate before fetching, then harden every fetch (review C5).
// The server only relays bytes from an explicit allowlist of public icon hosts
// over https: no internal addresses, no other schemes, no redirect chasing,
// short timeouts, and a hard 2 MB streaming size cap.

const ICON_MAX_BYTES = 2 * 1024 * 1024;

/** Public icon CDNs a client-supplied "default" URL may point at. */
const ALLOWED_ICON_HOSTS = [
    'coin-images.coingecko.com', // current CoinGecko image host (search API thumb/large)
    'assets.coingecko.com',      // legacy CoinGecko image host, still on older stored rows
    'cryptologos.cc',            // curated icon CDN already used by the cascade below
];

/** File types this endpoint relays; candidates with other/missing types are skipped. */
const ALLOWED_ICON_EXTENSIONS = ['svg', 'png', 'jpg', 'jpeg', 'gif', 'webp'];

/**
 * Validate the client-controlled "default" URL before anything is fetched.
 * Returns the URL to fetch, or '' when the candidate must be skipped (the
 * curated cascade still runs — a rejected default is never an error).
 */
function validated_default_url(string $raw): string
{
    $url = trim($raw);
    // Spaces/control characters (including any a double-decode could smuggle
    // in) never belong in a URL and are the classic request-smuggling route.
    if ($url === '' || preg_match('/[\x00-\x20\x7f]/', $url)) {
        return '';
    }
    if (filter_var($url, FILTER_VALIDATE_URL) === false) {
        return '';
    }
    $parts = parse_url($url);
    if (!is_array($parts)
        || strtolower((string)($parts['scheme'] ?? '')) !== 'https'
        || !isset($parts['host'])) {
        return '';
    }
    // Exact host match: no suffix/substring tricks, no IP literals, no
    // lookalike spellings.
    $host = strtolower((string)$parts['host']);
    if (!in_array($host, ALLOWED_ICON_HOSTS, true)) {
        return '';
    }
    // Credentials or a non-standard port are never legitimate for these
    // hosts; reject rather than guess at intent.
    if (isset($parts['user']) || isset($parts['pass'])
        || (isset($parts['port']) && $parts['port'] !== 443)) {
        return '';
    }
    return $url;
}

/**
 * Trim name/symbol down to the characters the curated logo files actually use
 * (a-z0-9, "-" for spaces, and "$" — e.g. "$pac.svg"), so a crafted name or
 * symbol cannot escape the constructed path or change the host.
 */
function sanitize_logo_component(string $raw): string
{
    $component = str_replace(' ', '-', strtolower(trim($raw)));
    return (string)preg_replace('/[^a-z0-9$-]+/', '', $component);
}

/**
 * Fetch one icon over https with SSRF-safe curl settings and a streaming size
 * cap (a write callback, so a lying Content-Length cannot defeat it). Returns
 * [content_type, body] for a 200 response, or null when the candidate should
 * be skipped (non-200, transport failure, oversized).
 */
function fetch_icon(string $url): ?array
{
    $body = '';
    $oversized = false;
    $headers = [];

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,       // https only — never file/ftp/…
        CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_FOLLOWLOCATION => false,            // a 302 can never be chased
        CURLOPT_TIMEOUT => 5,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_WRITEFUNCTION => function (CurlHandle $ch, string $chunk) use (&$body, &$oversized): int {
            if (strlen($body) + strlen($chunk) > ICON_MAX_BYTES) {
                $oversized = true;
                return -1; // aborts the transfer; curl reports a write error
            }
            $body .= $chunk;
            return strlen($chunk);
        },
        CURLOPT_HEADERFUNCTION => function (CurlHandle $ch, string $line) use (&$headers): int {
            $colon = strpos($line, ':');
            if ($colon !== false) {
                // Header names differ in case between HTTP/1.1 and HTTP/2, so
                // store them lower-cased.
                $headers[strtolower(substr($line, 0, $colon))] = trim(substr($line, $colon + 1));
            }
            return strlen($line);
        },
    ]);
    curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);

    if ($status !== 200 || $oversized) {
        return null;
    }
    return [$headers['content-type'] ?? '', $body];
}

//endregion

//region icon cache (audit #7) — one file per candidate URL in the shared temp
// dir (the same store pattern as ipratelimit.php): the first line is the
// metadata header "ts<TAB>ttl<TAB>len<TAB>content-type" and the rest is the
// raw body. Positive results are kept for a day, failures for five minutes,
// so a coin missing from the curated sets stops refetching its dead
// candidates on every page view. The cache is best-effort: every miss or
// error degrades to a plain upstream fetch.

const ICON_CACHE_TTL_SECONDS = 86400;             // a day: icons change rarely
const ICON_CACHE_MISS_TTL_SECONDS = 300;          // five minutes: 404s and outages recover quickly
const ICON_CACHE_PRUNE_AFTER_SECONDS = 7 * 86400; // delete files untouched for a week
const ICON_CACHE_MAX_FILES = 5000;                // oldest-first eviction cap
const ICON_CACHE_PRUNE_ONE_IN = 100;              // 1-in-100 writes runs the prune pass

function icon_cache_dir(): string
{
    return sys_get_temp_dir() . '/receive-cash-icon-cache';
}

function icon_cache_path(string $url): string
{
    return icon_cache_dir() . '/' . md5($url) . '.cache';
}

/**
 * The uid every cache file must carry: the ip limiter store is created by the
 * same PHP pool a moment earlier in this same request, so its owner is the
 * pool's uid. When it is missing (limiter failed open, freshly cleaned temp
 * dir) the script owner stands in - the same uid on single-user deployments.
 */
function icon_cache_owner_uid(): ?int
{
    $storeOwner = @fileowner(ip_limit_store_path());
    if (is_int($storeOwner)) {
        return $storeOwner;
    }
    $scriptOwner = getmyuid();
    return is_int($scriptOwner) ? $scriptOwner : null;
}

/**
 * The shared temp dir can be planted by another local user (the same caveat
 * the ipratelimit.php store carries). The cache therefore only reads, writes
 * and prunes a directory owned by this PHP user, and entries that are
 * symlinks or carry another owner are ignored. A planted dir is never written
 * to and its contents are never served, so poisoning it merely disables the
 * cache - the endpoint degrades to plain fetching, like the limiter failing
 * open.
 */
function icon_cache_trusted_dir(): bool
{
    $ownerUid = icon_cache_owner_uid();
    if ($ownerUid === null) {
        return false;
    }
    $dir = icon_cache_dir();
    return !is_link($dir) && is_dir($dir) && @fileowner($dir) === $ownerUid;
}

function icon_cache_trusted_file(string $path): bool
{
    if (!icon_cache_trusted_dir() || is_link($path)) {
        return false;
    }
    return @fileowner($path) === icon_cache_owner_uid();
}

/**
 * Read one cache entry. Returns [content_type, body] for a cached icon, false
 * for a cached failure (the candidate is skipped the same way a fresh failure
 * would be), null on a miss or when an expired/corrupt/foreign file was
 * discarded.
 */
function icon_cache_get(string $url)
{
    $path = icon_cache_path($url);
    if (!icon_cache_trusted_file($path)) {
        return null;
    }
    $fh = @fopen($path, 'r');
    if ($fh === false || !flock($fh, LOCK_SH)) {
        if (is_resource($fh)) {
            fclose($fh);
        }
        return null;
    }
    $head = (string)fgets($fh);
    $body = (string)stream_get_contents($fh);
    flock($fh, LOCK_UN);
    fclose($fh);

    // discard anything not shaped exactly like a written entry
    $meta = explode("\t", rtrim($head, "\r\n"));
    if (count($meta) !== 4
        || !ctype_digit($meta[0]) || !ctype_digit($meta[1]) || !ctype_digit($meta[2])) {
        @unlink($path);
        return null;
    }
    [$ts, $ttl, $len, $type] = $meta;
    if (time() - (int)$ts > (int)$ttl) {
        @unlink($path);
        return null;
    }
    if ($type === '-') {
        // recorded failure: header only, never a body
        if ((int)$len !== 0 || $body !== '') {
            @unlink($path);
            return null;
        }
        return false;
    }
    // the declared length ties the body to the metadata line, so a truncated
    // or tampered file is dropped instead of served; the type must still be
    // an image and the body still within the fetch size cap
    if ((int)$len !== strlen($body)
        || strlen($body) > ICON_MAX_BYTES
        || stripos($type, 'image/') !== 0) {
        @unlink($path);
        return null;
    }
    return [$type, $body];
}

/**
 * Store one candidate result: $icon === null records the failure for the
 * short miss TTL, otherwise the [content_type, body] pair for the day TTL.
 * Best-effort - every failure to write is silently ignored.
 */
function icon_cache_put(string $url, ?array $icon): void
{
    $dir = icon_cache_dir();
    if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
        return;
    }
    $path = icon_cache_path($url);
    if (!icon_cache_trusted_dir()) {
        return; // never write into a directory this PHP user does not own
    }
    if (file_exists($path) && !icon_cache_trusted_file($path)) {
        return; // a foreign or symlinked entry is never overwritten
    }
    $fh = @fopen($path, 'c'); // no truncation before the lock is held
    if ($fh === false || !flock($fh, LOCK_EX)) {
        if (is_resource($fh)) {
            fclose($fh);
        }
        return;
    }
    ftruncate($fh, 0);
    rewind($fh);
    if ($icon === null) {
        fwrite($fh, time() . "\t" . ICON_CACHE_MISS_TTL_SECONDS . "\t0\t-\n");
    } else {
        [$content_type, $body] = $icon;
        fwrite($fh, time() . "\t" . ICON_CACHE_TTL_SECONDS . "\t" . strlen($body) . "\t" . $content_type . "\n");
        fwrite($fh, $body);
    }
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);

    // opportunistic growth bound, as in ipratelimit.php
    if (random_int(1, ICON_CACHE_PRUNE_ONE_IN) === 1) {
        icon_cache_prune();
    }
}

/** Delete week-old files, then evict the oldest entries beyond the cap. */
function icon_cache_prune(): void
{
    $dir = icon_cache_dir();
    $files = @scandir($dir);
    if ($files === false) {
        return;
    }
    $cutoff = time() - ICON_CACHE_PRUNE_AFTER_SECONDS;
    $entries = [];
    foreach ($files as $file) {
        if (substr($file, -6) !== '.cache') {
            continue;
        }
        $path = $dir . '/' . $file;
        if (!icon_cache_trusted_file($path)) {
            continue;
        }
        $mtime = @filemtime($path);
        if ($mtime === false) {
            continue;
        }
        if ($mtime < $cutoff) {
            @unlink($path);
            continue;
        }
        $entries[$path] = $mtime;
    }
    if (count($entries) > ICON_CACHE_MAX_FILES) {
        asort($entries);
        foreach (array_keys($entries) as $path) {
            if (count($entries) <= ICON_CACHE_MAX_FILES) {
                break;
            }
            @unlink($path);
            unset($entries[$path]);
        }
    }
}

/**
 * Decide whether a fetched icon is servable for this candidate's extension -
 * which is also what makes it cacheable. Returns [content_type, body] or null
 * when the candidate must be skipped (cached as a failure).
 */
function usable_icon(string $ext, string $upstream_type, string $body): ?array
{
    if ($ext === 'svg') {
        // This branch only fetches .svg candidates. Trust the upstream type
        // only when it really is an image; a missing header falls back to the
        // correct svg type (as before), but a present non-image type is a
        // binary/error response — skip it (the old todo on cryptologos).
        if ($upstream_type !== '' && stripos($upstream_type, 'image/') !== 0) {
            return null;
        }
        return [$upstream_type === '' ? 'image/svg+xml' : $upstream_type, $body];
    }

    // Legacy quirk kept from the old fetcher: some upstreams answer a missing
    // file with a 200 page whose body says "404 Not Found".
    if (strpos($body, '404 Not Found') !== false) {
        return null;
    }
    return ['image/' . $ext, $body];
}

//endregion

//region candidate cascade — curated sets first, then the stored CoinGecko URL,
// then the older curated set and the cryptologos fallback.

$name_raw = is_string($_GET['name'] ?? null) ? $_GET['name'] : '';
$symbol_raw = is_string($_GET['symbol'] ?? null) ? $_GET['symbol'] : '';
$default_raw = is_string($_GET['default'] ?? null) ? $_GET['default'] : '';

$name = sanitize_logo_component($name_raw);
$symbol = sanitize_logo_component($symbol_raw);

$logo_urls = [
    "https://auth.{$siteUrl}/crypto-logos-2/{$name}-{$symbol}-logo.svg",
    "https://auth.{$siteUrl}/crypto-logos-2/{$name}-{$symbol}-logo.png",
    // Kept from the old code: the stored value is decoded once more here.
    validated_default_url(urldecode($default_raw)),
    "https://auth.{$siteUrl}/crypto-logos-1/{$symbol}.svg",
    "https://cryptologos.cc/logos/{$name}-{$symbol}-logo.svg",
];
//endregion

$served = false;
foreach ($logo_urls as $logo_url) {
    if ($logo_url === '') {
        continue; // missing name/symbol, or a rejected "default"
    }
    $ext = strtolower((string)pathinfo((string)parse_url($logo_url, PHP_URL_PATH), PATHINFO_EXTENSION));
    if (!in_array($ext, ALLOWED_ICON_EXTENSIONS, true)) {
        continue;
    }

    // Cache first (audit #7): a hit serves with no outbound fetch at all;
    // false means this exact URL failed recently and is skipped the same way
    // a fresh failure would be.
    $icon = icon_cache_get($logo_url);
    if ($icon === false) {
        continue;
    }
    if ($icon === null) {
        $fetched = fetch_icon($logo_url);
        $icon = $fetched === null ? null : usable_icon($ext, $fetched[0], $fetched[1]);
        icon_cache_put($logo_url, $icon);
    }
    if ($icon === null) {
        continue;
    }

    [$content_type, $body] = $icon;
    header('Cache-Control: public, max-age=' . ICON_CACHE_TTL_SECONDS);
    header('Content-type: ' . $content_type);
    echo $body;
    $served = true;
    break;
}

if (!$served) {
    // nothing found for any candidate: keep the browser from pinning the
    // empty answer for a day - let it retry after the miss TTL instead
    header('Cache-Control: max-age=' . ICON_CACHE_MISS_TTL_SECONDS);
}
