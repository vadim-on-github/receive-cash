import {useSelector, type TypedUseSelectorHook} from 'react-redux';
import {useEffect, useState} from 'react';
import {liveThrottleMessage, THROTTLE_WAIT_MARKER} from './utils';
import type {RootState} from './store';

/** pre-typed useSelector for the app's store */
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

/** re-renders once a second while active - drives the live throttle countdowns */
export function useSecondTick(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) {
      return;
    }
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [active]);
  return now;
}

/**
 * a 429 "Please try again in X" message rebuilt from the absolute retryAt
 * every second; any other error text passes through unchanged and does not
 * start a timer
 */
export function useLiveThrottleMessage(staticError: string, retryAt: string): string {
  const active = retryAt !== '' && staticError.includes(THROTTLE_WAIT_MARKER);
  const now = useSecondTick(active);
  return liveThrottleMessage(staticError, retryAt, now);
}
