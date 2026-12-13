import {store, themeActions} from './store';
import type {Theme} from '../types';

const {dispatch} = store;

// matchMedia always returns a MediaQueryList object (truthy even when the
// query does not match) - the system preference is its .matches flag (F-01)
const getSystemTheme = (): Theme =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

export function setTheme(variant: Theme) {
  window.localStorage.setItem('theme', variant);
  dispatch(themeActions.themeSet(variant));
}

export function loadTheme() {
  const localTheme = window.localStorage.getItem('theme') as Theme | null;
  if (localTheme) {
    dispatch(themeActions.themeSet(localTheme));
  } else {
    dispatch(themeActions.themeSet(getSystemTheme()));
  }
}
