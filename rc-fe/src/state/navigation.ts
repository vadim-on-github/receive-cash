// react-router's navigate is a hook value - actions can't call useNavigate,
// so App hands the latest navigate function to this module-level service.
import type {NavigateFunction} from 'react-router-dom';

let navigate: NavigateFunction = () => {};

export const setNavigate = (navigateFn: NavigateFunction) => {
  navigate = navigateFn;
};

export const getNavigate = (): NavigateFunction => navigate;
