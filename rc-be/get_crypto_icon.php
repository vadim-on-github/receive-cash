<?php
global $siteUrl;
require_once 'env.php';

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
    curl_close($ch);

    if ($status !== 200 || $oversized) {
        return null;
    }
    return [$headers['content-type'] ?? '', $body];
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

foreach ($logo_urls as $logo_url) {
    if ($logo_url === '') {
        continue; // missing name/symbol, or a rejected "default"
    }
    $ext = strtolower((string)pathinfo((string)parse_url($logo_url, PHP_URL_PATH), PATHINFO_EXTENSION));
    if (!in_array($ext, ALLOWED_ICON_EXTENSIONS, true)) {
        continue;
    }

    $icon = fetch_icon($logo_url);
    if ($icon === null) {
        continue;
    }
    [$upstream_type, $body] = $icon;

    if ($ext === 'svg') {
        // This branch only fetches .svg candidates. Trust the upstream type
        // only when it really is an image; a missing header falls back to the
        // correct svg type (as before), but a present non-image type is a
        // binary/error response — skip it (the old todo on cryptologos).
        if ($upstream_type !== '' && stripos($upstream_type, 'image/') !== 0) {
            continue;
        }
        header('Content-type: ' . ($upstream_type === '' ? 'image/svg+xml' : $upstream_type));
        echo $body;
        break;
    }

    // Legacy quirk kept from the old fetcher: some upstreams answer a missing
    // file with a 200 page whose body says "404 Not Found".
    if (strpos($body, '404 Not Found') !== false) {
        continue;
    }
    header('Content-type: image/' . $ext);
    echo $body;
    break;
}
