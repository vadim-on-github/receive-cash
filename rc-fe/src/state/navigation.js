// react-router's navigate is a hook value - actions can't call useNavigate,
// so App hands the latest navigate function to this module-level service.
let navigate = () => {};

export const setNavigate = (navigateFn) => {
  navigate = navigateFn;
};

export const getNavigate = () => navigate;
