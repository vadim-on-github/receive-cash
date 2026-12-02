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
