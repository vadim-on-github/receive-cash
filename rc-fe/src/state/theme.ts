import {store, themeActions} from './store';
import type {Theme} from '../types';

const {dispatch} = store;

const getSystemTheme = (): Theme =>
  window.matchMedia('(prefers-color-scheme: dark)') ? 'dark' : 'light';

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
