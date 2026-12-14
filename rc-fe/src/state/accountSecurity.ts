import axios from 'axios';
import {store, accountActions, uiActions, userPagesActions, LOGGING} from './store';
import {validateEmail} from './utils';
import {loginWithEmailPass, signIntoFirebase} from './auth';
import {errorTextFromResponse, throttleDataFromResponse} from './utils';
import type {EmailChangeFailedPayload} from './store';
import type {
  ChangeEmailRequestResponse,
  ChangeEmailResponse,
  ChangePasswordResponse,
  ResetCodeRequestResponse,
  ResetPasswordResponse,
  VerifyResetCodeResponse,
} from '../types';

const {dispatch, getState} = store;

// handle of the "code verified" expiry timer - a resource, not app state
let resetPassCodeVerifiedTimeoutID: ReturnType<typeof setTimeout> | undefined = undefined;

export const setResetPassVerifCode = (code: string) =>
  dispatch(accountActions.resetPassVerifCodeSet(code));

export const clearChangePasswordError = () =>
  dispatch(accountActions.passwordChangeErrorCleared());

export const forgetPasswordWasChanged = () =>
  dispatch(accountActions.passwordChangeForgotten());

export const clearChangeEmailError = () => dispatch(accountActions.changeEmailErrorSet(''));

export const clearChangeEmailCurrEmailError = () =>
  dispatch(accountActions.changeEmailCurrEmailErrorSet(''));

export const clearChangeEmailNewEmailError = () =>
  dispatch(accountActions.changeEmailNewEmailErrorSet(''));

export const clearChangeEmailPasswordError = () =>
  dispatch(accountActions.changeEmailPasswordErrorSet(''));

export const forgetEmailWasChanged = () => dispatch(accountActions.emailChangeForgotten());

export const forgetPasswordWasReset = () => dispatch(accountActions.resetForgotten());

export const clearResetPassEmailError = () => dispatch(accountActions.resetPassEmailErrorSet(''));

export const clearResetPassVerifCodeError = () =>
  dispatch(accountActions.resetPassVerifCodeErrorSet(''));

export async function saveNewPassword(currentPassword: string, newPassword: string) {
  const saveNewPassword = function (): Promise<ChangePasswordResponse> {
    return new Promise(function (resolve, reject) {
      axios<ChangePasswordResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/change_password.php',
        method: 'post',
        withCredentials: false,
        data: {
          uid: getState().account.loggedInUser,
          currPass: currentPassword,
          newPass: newPassword,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the password or verification code - log
        // the failure without it (audit #16)
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };

  dispatch(accountActions.passwordChangeStarted());
  let saveNewPasswordResult: ChangePasswordResponse;
  try {
    saveNewPasswordResult = await saveNewPassword();
  } catch (error) {
    // 4xx/5xx (throttle 429s included) carry {"error": "..."} - throttle 429s
    // also carry retryAt, which the modal counts down from live
    const throttle = throttleDataFromResponse(error);
    dispatch(accountActions.throttleUntilSet(throttle ? throttle.retryAt : ''));
    dispatch(accountActions.passwordChangeFailed(throttle ? throttle.error : errorTextFromResponse(error)));
    dispatch(accountActions.passwordChangeFinished());
    return;
  }
  if (LOGGING) console.log(saveNewPasswordResult);
  if (saveNewPasswordResult.changed) {
    dispatch(accountActions.passwordChangeSucceeded());
    // the password change revoked every Firebase session issued before it -
    // this device's included: sign in again with the fresh token the endpoint
    // minted after the revocation, so the current device keeps its session
    // while every other device is signed out (audit #13)
    if (saveNewPasswordResult.token) {
      try {
        await signIntoFirebase(saveNewPasswordResult.token);
      } catch {
        // without a fresh session the current one stops refreshing within
        // the hour (it was revoked) - sign out visibly instead of a session
        // that half-works
        dispatch(accountActions.loggedOut());
        dispatch(userPagesActions.userPagesSet([]));
      }
    }
  } else {
    dispatch(accountActions.passwordChangeFailed(
      saveNewPasswordResult.error ? saveNewPasswordResult.error : 'Something went wrong :('
    ));
  }
  dispatch(accountActions.passwordChangeFinished());
}

/**
 * phase 1 of the email change: verify the current password and have the
 * backend email a confirmation code to the NEW address. The switch itself
 * happens in confirmNewEmail, once the code proves the new inbox is theirs.
 */
export async function saveNewEmail(currEmail: string, newEmail: string, password: string) {
  if (!validateEmail(currEmail)) {
    dispatch(accountActions.changeEmailCurrEmailErrorSet('Invalid email address'));
    return;
  }
  if (!validateEmail(newEmail)) {
    dispatch(accountActions.changeEmailNewEmailErrorSet('Invalid email address'));
    return;
  }
  const requestChange = function (): Promise<ChangeEmailRequestResponse> {
    return new Promise(function (resolve, reject) {
      axios<ChangeEmailRequestResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/change_email.php',
        method: 'post',
        withCredentials: false,
        data: {
          uid: getState().account.loggedInUser,
          currEmail,
          newEmail,
          password,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the password or verification code - log
        // the failure without it (audit #16)
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };

  dispatch(accountActions.emailChangeStarted());
  let requestResult: ChangeEmailRequestResponse;
  try {
    requestResult = await requestChange();
  } catch (error) {
    // 4xx/5xx (throttle 429s included) carry {"error": "..."} - throttle 429s
    // also carry retryAt, which the modal counts down from live
    const throttle = throttleDataFromResponse(error);
    dispatch(accountActions.throttleUntilSet(throttle ? throttle.retryAt : ''));
    dispatch(accountActions.emailChangeFailed(emailChangeErrorPayload(
      throttle ? throttle.error : errorTextFromResponse(error)
    )));
    return;
  }
  if (LOGGING) console.log(requestResult);

  if (requestResult.change_code_sent) {
    // the request phase is over: release the in-flight flag, otherwise the
    // Confirm button stays disabled ('loading') and the modal refuses to
    // close for as long as the code step is shown
    dispatch(accountActions.emailChangeFinished());
    dispatch(accountActions.emailChangeCodeSentSet(true));
    return;
  }
  dispatch(accountActions.emailChangeFailed({
    error: requestResult.error
      ? requestResult.error
      : requestResult.email_error
        ? 'The code email could not be sent: ' + requestResult.email_error
        : '',
    currEmailError: requestResult.curr_email_error ? requestResult.curr_email_error : '',
    newEmailError: requestResult.new_email_error ? requestResult.new_email_error : '',
    passwordError: requestResult.password_error ? requestResult.password_error : '',
  }));
}

/** per-field payload of emailChangeFailed, defaulting every slot to '' */
function emailChangeErrorPayload(error: string): EmailChangeFailedPayload {
  return {
    error,
    currEmailError: '',
    newEmailError: '',
    passwordError: '',
  };
}

/**
 * phase 2 of the email change: verify the code emailed to the new address and
 * perform the switch. The account's uid does not depend on the address, so on
 * success nothing needs to move - the existing session simply continues.
 */
export async function confirmNewEmail(currEmail: string, verifCode: string) {
  const confirmChange = function (): Promise<ChangeEmailResponse> {
    return new Promise(function (resolve, reject) {
      axios<ChangeEmailResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/change_email.php',
        method: 'post',
        withCredentials: false,
        data: {
          uid: getState().account.loggedInUser,
          currEmail,
          verifCode,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the password or verification code - log
        // the failure without it (audit #16)
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };

  dispatch(accountActions.emailChangeStarted());
  let saveNewEmailResult: ChangeEmailResponse;
  try {
    saveNewEmailResult = await confirmChange();
  } catch (error) {
    // 4xx/5xx (throttle 429s included) carry {"error": "..."}; the code step
    // stays up so the entry can be corrected or retried - throttle 429s also
    // carry retryAt, which the modal counts down from live
    const throttle = throttleDataFromResponse(error);
    dispatch(accountActions.throttleUntilSet(throttle ? throttle.retryAt : ''));
    dispatch(accountActions.emailChangeFailed(emailChangeErrorPayload(
      throttle ? throttle.error : errorTextFromResponse(error)
    )));
    return;
  }
  if (LOGGING) console.log(saveNewEmailResult);

  if (saveNewEmailResult.changed) {
    // the account's uid is unrelated to its email address, so the switch
    // rotates nothing: the Firebase session and every Firestore document stay
    // exactly as they are - only the users row's lookup key changed server-side
    dispatch(accountActions.emailChangeSucceeded());
  } else {
    dispatch(accountActions.emailChangeFailed(emailChangeErrorPayload(
      saveNewEmailResult.verif_error
        ? saveNewEmailResult.verif_error
        : saveNewEmailResult.error
          ? saveNewEmailResult.error
          : 'Something went wrong :('
    )));
  }
}

export async function verifyEmailAndSendVerifCodeForPassReset() {
  const requestPasswordResetCode = function (): Promise<ResetCodeRequestResponse> {
    return new Promise(function (resolve, reject) {
      axios<ResetCodeRequestResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/request_password_reset_code.php',
        method: 'post',
        withCredentials: false,
        data: {
          email: getState().account.loginEmail,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the password or verification code - log
        // the failure without it (audit #16)
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };

  dispatch(accountActions.requestingCodeSet(true));
  let passwordResetCodeRequest: ResetCodeRequestResponse;
  try {
    passwordResetCodeRequest = await requestPasswordResetCode();
  } catch (error) {
    // 4xx/5xx (throttle 429s included) carry {"error": "..."} - throttle 429s
    // also carry retryAt, which the modal counts down from live
    const throttle = throttleDataFromResponse(error);
    dispatch(accountActions.requestingCodeSet(false));
    dispatch(accountActions.throttleUntilSet(throttle ? throttle.retryAt : ''));
    dispatch(accountActions.resetPassEmailErrorSet(throttle ? throttle.error : errorTextFromResponse(error)));
    return;
  }
  dispatch(accountActions.requestingCodeSet(false));

  if (LOGGING) console.log(passwordResetCodeRequest);
  // the response no longer says whether the address is registered: the code
  // entry step is shown for every address, unknown ones included - the
  // backend simply skips the send when the throttle window is still open
  dispatch(accountActions.resetPassVerifEmailSentToSet(getState().account.loginEmail));
}

export async function verifyCodeForPasswordReset() {
  const requestPasswordReset = function (): Promise<VerifyResetCodeResponse> {
    return new Promise(function (resolve, reject) {
      axios<VerifyResetCodeResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/verify_password_reset_code.php',
        method: 'post',
        withCredentials: false,
        data: {
          email: getState().account.loginEmail,
          verifCode: getState().account.resetPassVerifCode,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the password or verification code - log
        // the failure without it (audit #16)
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };

  dispatch(accountActions.verifyingCodeSet(true));
  let passwordResetRequest: VerifyResetCodeResponse;
  try {
    passwordResetRequest = await requestPasswordReset();
  } catch (error) {
    // 4xx/5xx (throttle 429s included) carry {"error": "..."} - throttle 429s
    // also carry retryAt, which the modal counts down from live
    const throttle = throttleDataFromResponse(error);
    dispatch(accountActions.verifyingCodeSet(false));
    dispatch(accountActions.throttleUntilSet(throttle ? throttle.retryAt : ''));
    dispatch(accountActions.resetPassVerifCodeErrorSet(throttle ? throttle.error : errorTextFromResponse(error)));
    return;
  }
  dispatch(accountActions.verifyingCodeSet(false));

  if (LOGGING) console.log(passwordResetRequest);
  if (passwordResetRequest.verif_code_correct) {
    dispatch(accountActions.resetPassCodeVerifiedForSet(getState().account.loginEmail));
    dispatch(accountActions.resetPassVerifCodeErrorSet(''));
    if (resetPassCodeVerifiedTimeoutID) clearTimeout(resetPassCodeVerifiedTimeoutID);
    resetPassCodeVerifiedTimeoutID = setTimeout(() => {
      resetPassCodeVerifiedTimeoutID = undefined;
      dispatch(accountActions.resetPassVerifCodeSet(''));
      dispatch(accountActions.resetPassCodeVerifiedForSet(''));
    }, 300000);
    // }, 3000)
  } else {
    dispatch(accountActions.resetPassVerifCodeErrorSet('Code incorrect'));
  }
}

export async function resetPasswordAndLogin(newPass: string) {
  const resetPassword = function (): Promise<ResetPasswordResponse> {
    return new Promise(function (resolve, reject) {
      axios<ResetPasswordResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/reset_password.php',
        method: 'post',
        withCredentials: false,
        data: {
          email: getState().account.resetPassCodeVerifiedFor,
          verifCode: getState().account.resetPassVerifCode,
          newPass,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the password or verification code - log
        // the failure without it (audit #16)
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };


  dispatch(accountActions.resettingSet(true));
  let passwordResetRequest: ResetPasswordResponse;
  try {
    passwordResetRequest = await resetPassword();
  } catch (error) {
    // 4xx/5xx carry {"error": "..."} - throttle 429s also carry retryAt, which
    // the modal counts down from live
    const throttle = throttleDataFromResponse(error);
    dispatch(accountActions.resettingSet(false));
    dispatch(accountActions.throttleUntilSet(throttle ? throttle.retryAt : ''));
    dispatch(accountActions.resetErrorSet(throttle ? throttle.error : errorTextFromResponse(error)));
    return;
  }
  dispatch(accountActions.resettingSet(false));

  if (LOGGING) console.log(passwordResetRequest);
  if (passwordResetRequest.password_reset) {
    dispatch(accountActions.passwordResetDone(newPass));
    loginWithEmailPass();
  } else {
    dispatch(accountActions.resetErrorSet('Password not changed'));
  }
}

export function closeResetPasswordModal() {
  dispatch(uiActions.resetPasswordFormSet(false));
  if (getState().account.resetPassCodeVerifiedFor !== '') {
    dispatch(accountActions.codeEntryCleared());
  }
}
