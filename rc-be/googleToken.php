<?php

use Firebase\JWT\JWT;

// errors go to the log only - never to the client
ini_set('display_errors', '0');
error_reporting(E_ALL);

require_once 'vendor/autoload.php';
// Service account credentials ($service_account_email, $private_key) come from the gitignored env.php
require_once 'env.php';

function create_custom_token($uid)
{
  global $service_account_email, $private_key;

  $now_seconds = time();
  $payload = array(
    "iss" => $service_account_email,
    "sub" => $service_account_email,
    "aud" => "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
    "iat" => $now_seconds,
    "exp" => $now_seconds + (60 * 60),  // Maximum expiration time is one hour
    "uid" => $uid
  );

  try {
    return JWT::encode($payload, $private_key, "RS256");
  } catch (Throwable $err) {
    // the real error goes to the log only: callers treat an empty token as
    // "sign-in impossible now" and answer with their generic failure, so a
    // JWT exception message never reaches a caller in the token field (audit #9)
    error_log('create_custom_token failed: ' . $err->getMessage());
    return '';
  }
}

//region Session revocation (audit #13)

/**
 * an OAuth access token for the Identity Platform admin API, minted with the
 * same service account key the custom tokens are signed with (JWT bearer
 * grant). Returns null on any failure - revocation is best-effort and must
 * never take the password flows down.
 *
 * NOTE: this needs more than token-signing power: the service account must
 * hold the IAM permission identitytoolkit.accounts.update on the Firebase
 * project (e.g. via the "Firebase Authentication Admin" role). Until that is
 * granted the accounts:update call answers 403 and revocation is skipped
 * with a log entry.
 */
function identity_platform_access_token(): ?string
{
  global $service_account_email, $private_key;

  $now = time();
  try {
    $assertion = JWT::encode(array(
      "iss" => $service_account_email,
      "sub" => $service_account_email,
      // the scope accounts:update below accepts
      "scope" => "https://www.googleapis.com/auth/identitytoolkit",
      "aud" => "https://oauth2.googleapis.com/token",
      "iat" => $now,
      "exp" => $now + 3600,
    ), $private_key, "RS256");
  } catch (Throwable $err) {
    error_log('session revocation: cannot sign the OAuth assertion: ' . $err->getMessage());
    return null;
  }

  $ch = curl_init('https://oauth2.googleapis.com/token');
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => http_build_query([
      'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      'assertion' => $assertion,
    ]),
    CURLOPT_TIMEOUT => 5,
    CURLOPT_CONNECTTIMEOUT => 3,
  ]);
  $body = curl_exec($ch);
  $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);

  $data = is_string($body) ? json_decode($body, true) : null;
  if ($status !== 200 || !is_array($data) || empty($data['access_token'])) {
    error_log('session revocation: no access token (HTTP ' . $status . ')');
    return null;
  }
  return (string)$data['access_token'];
}

/**
 * invalidate every Firebase refresh token issued to $firebaseUid before now:
 * sessions minted for a password that has since changed cannot outlive it
 * (the next ID-token refresh is refused). Best effort by design - any failure
 * is logged and reported as false, never surfaced as an error to the caller's
 * client (the credential change itself has already succeeded when this runs).
 */
function revoke_firebase_sessions(string $firebaseUid): bool
{
  $accessToken = identity_platform_access_token();
  if ($accessToken === null) {
    return false;
  }

  $ch = curl_init('https://identitytoolkit.googleapis.com/v1/accounts:update');
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => [
      'Content-Type: application/json',
      'Authorization: Bearer ' . $accessToken,
    ],
    CURLOPT_POSTFIELDS => json_encode([
      'localId' => $firebaseUid,
      // string (int64): the boundary - tokens minted before this second are
      // refused from now on. Tokens are always minted AFTER this call in the
      // password flows, so a client's fresh session survives its own revocation.
      'validSince' => (string)time(),
    ]),
    CURLOPT_TIMEOUT => 5,
    CURLOPT_CONNECTTIMEOUT => 3,
  ]);
  $body = curl_exec($ch);
  $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);

  if ($status !== 200) {
    error_log('session revocation failed for ' . $firebaseUid . ' (HTTP ' . $status . ')'
      . (is_string($body) ? ': ' . $body : ''));
    return false;
  }
  return true;
}

//endregion
