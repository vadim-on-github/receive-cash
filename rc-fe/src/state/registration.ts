import axios from 'axios';
import {doc, setDoc} from 'firebase/firestore';
import {db} from '../firebase-config';
import {store, accountActions, LOGGING} from './store';
import {validateEmail} from './utils';
import {signIntoFirebase, deleteNewAccount} from './auth';
import {closeRegForm} from './ui';
import {errorTextFromResponse, throttleDataFromResponse} from './utils';
import type {FormEvent} from 'react';
import type {
  SendNewUserVerifCodeResponse,
  SetNewUserPassResponse,
  VerifyUserResponse,
} from '../types';

const {dispatch, getState} = store;

export const setRegistrationEmail = (e: FormEvent<HTMLInputElement>) =>
  dispatch(accountActions.newUserEmailSet(e.currentTarget.value.trim()));

export const setRegistrationPass = (e: FormEvent<HTMLInputElement>) =>
  dispatch(accountActions.newUserPassSet(e.currentTarget.value));

export const setVerifError = (error: string) => dispatch(accountActions.newUserVerifErrorSet(error));

export const setEmailError = (error: string) => dispatch(accountActions.newUserEmailErrorSet(error));

export const setVerified = (bool: boolean) => dispatch(accountActions.newUserVerifiedSet(bool));

export const deverifyNewAccount = () => dispatch(accountActions.newUserVerifiedSet(false));

export const forgetSocialUserRegistered = () =>
  dispatch(accountActions.socialUserRegisteredSet(false));

export function cancelNewUserVerif() {
  dispatch(accountActions.newUserVerifCanceled());
}

export async function sendNewUserEmailVerifCode() {
  if (LOGGING) console.log(getState().account.newUserEmail);

  const send = (): Promise<SendNewUserVerifCodeResponse> => {
    return new Promise(function (resolve, reject) {
      axios<SendNewUserVerifCodeResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/send_new_user_email_verif_code.php',
        method: 'post',
        withCredentials: false,
        data: {
          email: getState().account.newUserEmail,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the email or verification code - log the
        // failure without it (audit #16)
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };
  if (!validateEmail(getState().account.newUserEmail.trim())) {
    dispatch(accountActions.newUserEmailErrorSet('Invalid email address'));
    return;
  }

  dispatch(accountActions.registeringUserSet(true));

  let request: SendNewUserVerifCodeResponse;
  try {
    request = await send();
  } catch (error) {
    // 4xx/5xx (throttle 429s included) carry {"error": "..."} - throttle 429s
    // also carry retryAt, which the form counts down from live
    const throttle = throttleDataFromResponse(error);
    dispatch(accountActions.throttleUntilSet(throttle ? throttle.retryAt : ''));
    dispatch(accountActions.newUserEmailErrorSet(throttle ? throttle.error : errorTextFromResponse(error)));
    dispatch(accountActions.registeringUserSet(false));
    return;
  }

  if (request.registered) {
    dispatch(accountActions.newUserRegistered());
  }
  if (request.password_set) {
    dispatch(accountActions.newUserOfferedToLogin());
  }

  if (LOGGING) console.log(request);

  dispatch(accountActions.registeringUserSet(false));
}

export async function saveNewUserPass() {
  const saveNewUserPass = function (): Promise<SetNewUserPassResponse> {
    return new Promise(function (resolve, reject) {
      axios<SetNewUserPassResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/set_new_user_password.php',
        method: 'post',
        withCredentials: false,
        data: {
          email: getState().account.newUserEmail,
          pass: getState().account.newUserPass,
          verifCode: getState().account.newUserVerifCode,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the email or verification code - log the
        // failure without it (audit #16)
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };

  dispatch(accountActions.registeringUserSet(true));

  let savingNewUserPass: SetNewUserPassResponse;
  try {
    savingNewUserPass = await saveNewUserPass();
  } catch (error) {
    // 4xx/5xx carry {"error": "..."} - throttle 429s also carry retryAt, which
    // the form counts down from live
    const throttle = throttleDataFromResponse(error);
    dispatch(accountActions.throttleUntilSet(throttle ? throttle.retryAt : ''));
    dispatch(accountActions.newUserVerifErrorSet(throttle ? throttle.error : errorTextFromResponse(error)));
    dispatch(accountActions.registeringUserSet(false));
    return;
  }
  if (LOGGING) console.log(savingNewUserPass);

  if (savingNewUserPass.password_set) {
    const uid = savingNewUserPass.uid!;
    try {
      await signIntoFirebase(savingNewUserPass.firebase_token!);
      await setDoc(doc(db, `users/${uid}`), {
        loginProvider: 'email and password',
      });
      // session first, success alert second: the alert is what renders the
      // Cool! button, and closeRegForm() plus the modal's onExited reset read
      // loggedInUser at click time - with the alert already up while the
      // session was still starting, an early Cool! click skipped both the
      // draft-save handoff (no SavePage modal) and the registration reset,
      // leaking the created-state flag into the next reg-modal open (F-08)
      dispatch(accountActions.sessionStarted({uid, provider: 'email and password'}));
      dispatch(accountActions.newUserPasswordWasSet());
    } catch (error) {
      // no session, so no success alert: the form returns to its enabled
      // password step and the spinner is released below; the created row keeps
      // its password, so cancelUserReg's delete request is refused by the
      // backend's password guard
      console.error('Error signing into Firebase', error);
      dispatch(accountActions.newUserVerifErrorSet('Something went wrong :('));
    }
  } else {
    dispatch(accountActions.newUserVerifErrorSet(savingNewUserPass.verif_error ?? ''));
  }
  dispatch(accountActions.registeringUserSet(false));
}

export async function verifyNewUser() {
  const verifyUser = function (): Promise<VerifyUserResponse> {
    return new Promise(function (resolve, reject) {
      axios<VerifyUserResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/verifyUser.php',
        method: 'post',
        withCredentials: false,
        data: {
          email: getState().account.newUserEmail,
          verifCode: getState().account.newUserVerifCode,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the email or verification code - log the
        // failure without it (audit #16)
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };

  dispatch(accountActions.registeringUserSet(true));

  let userVerification: VerifyUserResponse;
  try {
    userVerification = await verifyUser();
  } catch (error) {
    // 4xx/5xx (throttle 429s included) carry {"error": "..."} - throttle 429s
    // also carry retryAt, which the form counts down from live
    const throttle = throttleDataFromResponse(error);
    dispatch(accountActions.throttleUntilSet(throttle ? throttle.retryAt : ''));
    dispatch(accountActions.newUserVerifErrorSet(throttle ? throttle.error : errorTextFromResponse(error)));
    dispatch(accountActions.registeringUserSet(false));
    return;
  }
  if (LOGGING) console.log(userVerification);

  if (userVerification.verified) {
    dispatch(accountActions.newUserVerifiedSet(true));
  } else {
    dispatch(accountActions.newUserVerifErrorSet(userVerification.verif_error ?? ''));
  }
  dispatch(accountActions.registeringUserSet(false));
}

export async function setNewUserPass() {
  const setPass = function (): Promise<SetNewUserPassResponse> {
    return new Promise(function (resolve, reject) {
      axios<SetNewUserPassResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/set_new_user_password.php',
        method: 'post',
        withCredentials: false,
        data: {
          email: getState().account.newUserEmail,
          pass: getState().account.newUserPass,
          verifCode: getState().account.newUserVerifCode,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the email or verification code - log the
        // failure without it (audit #16)
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };

  dispatch(accountActions.registeringUserSet(true));

  let settingPass: SetNewUserPassResponse;
  try {
    settingPass = await setPass();
  } catch (error) {
    // 4xx/5xx carry {"error": "..."} - throttle 429s also carry retryAt, which
    // the form counts down from live
    const throttle = throttleDataFromResponse(error);
    dispatch(accountActions.throttleUntilSet(throttle ? throttle.retryAt : ''));
    dispatch(accountActions.newUserVerifErrorSet(throttle ? throttle.error : errorTextFromResponse(error)));
    dispatch(accountActions.registeringUserSet(false));
    return;
  }
  if (LOGGING) console.log(settingPass);

  if (settingPass.verified) {
    dispatch(accountActions.newUserVerifiedSet(settingPass.verified));
    const uid = settingPass.uid!;

    const signedIn = await signIntoFirebase(settingPass.token!);
    if (signedIn) {
      await setDoc(doc(db, `users/${uid}`), {
        loginProvider: 'email and password',
      });
      dispatch(accountActions.sessionStarted({uid, provider: 'email and password'}));
      closeRegForm();
    } else {
      console.error('Error signing in after user verification');
    }
  } else {
    dispatch(accountActions.newUserVerifErrorSet(settingPass.verif_error ?? ''));
  }
  dispatch(accountActions.registeringUserSet(false));
}

export async function cancelUserReg() {
  // offeredToLogin: the address belongs to an existing account - cancelling
  // the offer ("No", or closing the modal) must not ask the server to delete
  // its row the way an abandoned in-progress registration is deleted
  const {newUserRegistered, newUserPasswordSet, regUserOfferedToLogin} = getState().account;
  if (newUserRegistered && !newUserPasswordSet && !regUserOfferedToLogin) {
    await deleteNewAccount();
  }
  dispatch(accountActions.registrationReset());
}
