import type {ThrottleResponse} from '../types';

export function validateEmail(email: string): RegExpMatchArray | null {
  return String(email)
    .toLowerCase()
    .match(
      /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
    );
}

/** human wait text for a live countdown: "45 seconds", "1 minute", "2 minutes 31 seconds" */
export function formatWaitSeconds(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} second${seconds === 1 ? '' : 's'}`;
  }
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  let text = `${minutes} minute${minutes === 1 ? '' : 's'}`;
  if (rest > 0) {
    text += ` ${rest} second${rest === 1 ? '' : 's'}`;
  }
  return text;
}

/**
 * the {"error": "..."} body carried by every backend error response
 * (400/429/500 alike, throttle 429s included) - axios surfaces it on
 * error.response.data; falls back to generic text when there is none
 */
export function errorTextFromResponse(error: unknown, fallback = 'Something went wrong :('): string {
  const data = (error as {response?: {data?: {error?: string}}} | undefined)?.response?.data;
  return data && typeof data.error === 'string' && data.error !== '' ? data.error : fallback;
}

// every backend throttle 429 embeds the wait as "... Please try again in X.";
// the marker lets the client recognize those messages and rebuild them live
export const THROTTLE_WAIT_MARKER = ' Please try again in ';

/**
 * {error, retryAt} carried by every backend throttle 429 (login lockout, per-IP
 * backstop, resend throttle alike); null for every other error shape
 */
export function throttleDataFromResponse(error: unknown): ThrottleResponse | null {
  const data = (error as {response?: {data?: ThrottleResponse}} | undefined)?.response?.data;
  if (data
    && typeof data.error === 'string' && data.error !== ''
    && typeof data.retryAt === 'string' && data.retryAt !== '') {
    return data;
  }
  return null;
}

/**
 * a throttle message with its wait rebuilt from the absolute retryAt: the
 * server's "Please try again in X" is frozen at send time, so the client
 * substitutes a countdown computed per second (no drift from a skewed clock).
 * Non-throttle errors and missing retryAt pass through untouched; once the
 * window has passed, the message invites a retry.
 */
export function liveThrottleMessage(staticError: string, retryAt: string, now: number): string {
  if (retryAt === '' || !staticError.includes(THROTTLE_WAIT_MARKER)) {
    return staticError;
  }
  const prefix = staticError.slice(0, staticError.indexOf(THROTTLE_WAIT_MARKER));
  const secondsLeft = Math.ceil((Date.parse(retryAt) - now) / 1000);
  return secondsLeft > 0
    ? `${prefix}${THROTTLE_WAIT_MARKER}${formatWaitSeconds(secondsLeft)}.`
    : `${prefix} You can try again now.`;
}
