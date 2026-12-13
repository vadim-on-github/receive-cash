import {store, uiActions, accountActions} from './store';

const {dispatch, getState} = store;

// the confirm modal's action callback is ephemeral (and a function), so it
// lives here instead of in the Redux state
let pendingConfirmAction: () => void = () => {};

export const confirmModal = (text: string, action: () => void) => {
  pendingConfirmAction = action;
  dispatch(uiActions.confirmModalRequested(text));
};

// passed to ConfirmModal as `action`
export const runConfirmAction = () => pendingConfirmAction();

export const closeConfirmModal = () => dispatch(uiActions.confirmModalClosed());

export const openLoginForm = () => dispatch(uiActions.loginFormSet(true));

export function closeLoginForm() {
  dispatch(uiActions.loginFormSet(false));
  dispatch(uiActions.savePageIntentSet(false));
}

export const openRegForm = () => dispatch(uiActions.regFormSet(true));

export function closeRegForm(keepSaveIntent = false) {
  const {ui, account} = getState();
  dispatch(uiActions.regFormSet(false));
  if (keepSaveIntent && account.loggedInUser === '') {
    // "Yes, log in" handoff: the login form takes over the flow, so the
    // draft-save intent has to survive - loginWithEmailPass opens the
    // SavePage modal with it once the login succeeds (F-03)
    return;
  }
  dispatch(uiActions.savePageIntentSet(false));
  dispatch(uiActions.savePageModalSet(ui.savePageIntent && account.loggedInUser !== ''));
}

export const openChangePasswordModal = () => dispatch(uiActions.changePasswordModalSet(true));

export const closeChangePasswordModal = () => dispatch(uiActions.changePasswordModalSet(false));

export const openChangeEmailModal = () => dispatch(uiActions.changeEmailModalSet(true));

export const closeChangeEmailModal = () => dispatch(uiActions.changeEmailModalSet(false));

export const openDeleteAccountModal = () => dispatch(uiActions.deleteAccountModalSet(true));

export function closeDeleteAccountModal() {
  dispatch(uiActions.deleteAccountModalSet(false));
  dispatch(accountActions.accountDeletedSet(false));
  dispatch(accountActions.deleteAccountErrorSet(''));
}

export const openSavePageModal = () => dispatch(uiActions.savePageModalSet(true));

export function closeSavePageModal() {
  dispatch(uiActions.savePageModalSet(false));
  dispatch(uiActions.savePageIntentSet(false));
}

export const setSavePageIntent = (val: boolean) => dispatch(uiActions.savePageIntentSet(val));

export const showResetPasswordModal = () => {
  dispatch(uiActions.loginFormSet(false));
  dispatch(uiActions.resetPasswordFormSet(true));
};
