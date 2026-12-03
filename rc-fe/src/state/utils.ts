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
