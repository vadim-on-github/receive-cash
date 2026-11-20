import {store, themeActions} from './store';

const {dispatch} = store;

const getSystemTheme = () =>
  window.matchMedia('(prefers-color-scheme: dark)') ? 'dark' : 'light';

export function setTheme(variant) {
  window.localStorage.setItem('theme', variant);
  dispatch(themeActions.themeSet(variant));
}

export function loadTheme() {
  const localTheme = window.localStorage.getItem('theme');
  if (localTheme) {
    dispatch(themeActions.themeSet(localTheme));
  } else {
    dispatch(themeActions.themeSet(getSystemTheme()));
  }
}
