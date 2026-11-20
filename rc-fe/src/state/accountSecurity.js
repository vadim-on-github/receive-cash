import axios from 'axios';
import {deleteUser, getAuth, signInWithCustomToken, signOut} from 'firebase/auth';
import {deleteDoc, doc, setDoc, updateDoc} from 'firebase/firestore';
import {db} from '../firebase-config';
import {store, accountActions, uiActions, LOGGING} from './store';
import {validateEmail} from './utils';
import {loginWithEmailPass} from './auth';

const {dispatch, getState} = store;

// handle of the "code verified" expiry timer - a resource, not app state
let resetPassCodeVerifiedTimeoutID = 0;

export const setResetPassVerifCode = (code) =>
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

export async function saveNewPassword(currentPassword, newPassword) {
  const saveNewPassword = function () {
    return new Promise(function (resolve, reject) {
      axios({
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
        console.error(error);
        reject(error);
      });
    });
  };

  dispatch(accountActions.passwordChangeStarted());
  const saveNewPasswordResult = await saveNewPassword();
  if (LOGGING) console.log(saveNewPasswordResult);
  if (saveNewPasswordResult.changed) {
    dispatch(accountActions.passwordChangeSucceeded());
  } else {
    dispatch(accountActions.passwordChangeFailed(
      saveNewPasswordResult.mysql_error ? saveNewPasswordResult.mysql_error : 'Something went wrong :('
    ));
  }
  dispatch(accountActions.passwordChangeFinished());
}

export async function saveNewEmail(currEmail, newEmail, password) {
  if (!validateEmail(currEmail)) {
    dispatch(accountActions.changeEmailCurrEmailErrorSet('Invalid email address'));
    return;
  }
  if (!validateEmail(newEmail)) {
    dispatch(accountActions.changeEmailNewEmailErrorSet('Invalid email address'));
    return;
  }
  const saveNewEmail = function () {
    return new Promise(function (resolve, reject) {
      axios({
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
        console.error(error);
        reject(error);
      });
    });
  };

  dispatch(accountActions.emailChangeStarted());
  const saveNewEmailResult = await saveNewEmail();

  if (saveNewEmailResult.changed) {
    const oldUid = getState().account.loggedInUser;

    //update user's document id in the users collection by deleting old and creating new
    await setDoc(doc(db, `users/${saveNewEmailResult.new_uid}`), {
      loginProvider: 'email and password',
    });
    await deleteDoc(doc(db, `users/${oldUid}`));

    //go thru all documents in pages collection and whichever has owner field === oldUid, change that document's owner
    const changePageOwners = () => {
      const promises = [];
      getState().userPages.userPages.filter(page => {
        return page.id !== 'draft';
      }).forEach(page => {
        promises.push(updateDoc(doc(db, `pages/${page.id}`), {owner: saveNewEmailResult.new_uid}));
      });
      return Promise.all(promises);
    };
    await changePageOwners();

    //re-login with old uid & so we could delete it in firebase (have to be recently logged in order to delete a uid)
    const auth = getAuth();
    await signOut(auth);
    await signInWithCustomToken(auth, saveNewEmailResult.tokenForOldUid);
    const user = auth.currentUser;
    await deleteUser(user);
    await signOut(auth);
    signInWithCustomToken(auth, saveNewEmailResult.token).then(() => {
      dispatch(accountActions.sessionStarted({
        uid: saveNewEmailResult.new_uid,
        provider: 'email and password',
      }));
      dispatch(accountActions.emailChangeSucceeded());
    }).catch(() => {
      console.error('Sign-in error');
    });
  } else {
    dispatch(accountActions.emailChangeFailed({
      error: saveNewEmailResult.error ? saveNewEmailResult.error : '',
      currEmailError: saveNewEmailResult.curr_email_error ? saveNewEmailResult.curr_email_error : '',
      newEmailError: saveNewEmailResult.new_email_error ? saveNewEmailResult.new_email_error : '',
      passwordError: saveNewEmailResult.password_error ? saveNewEmailResult.password_error : '',
    }));
  }
}

export async function verifyEmailAndSendVerifCodeForPassReset() {
  const requestPasswordResetCode = function () {
    return new Promise(function (resolve, reject) {
      axios({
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
        console.error(error);
        reject(error);
      });
    });
  };

  dispatch(accountActions.requestingCodeSet(true));
  const passwordResetCodeRequest = await requestPasswordResetCode();
  dispatch(accountActions.requestingCodeSet(false));

  if (LOGGING) console.log(passwordResetCodeRequest);
  if (passwordResetCodeRequest.user_found) {
    if (passwordResetCodeRequest.verif_code_email_sent) {
      dispatch(accountActions.resetPassVerifEmailSentToSet(getState().account.loginEmail));
    } else {
      dispatch(accountActions.resetPassEmailErrorSet('Email not sent'));
    }
  } else {
    dispatch(accountActions.resetPassEmailErrorSet('Email not registered'));
  }
}

export async function verifyCodeForPasswordReset() {
  const requestPasswordReset = function () {
    return new Promise(function (resolve, reject) {
      axios({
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
        console.error(error);
        reject(error);
      });
    });
  };

  dispatch(accountActions.verifyingCodeSet(true));
  const passwordResetRequest = await requestPasswordReset();
  dispatch(accountActions.verifyingCodeSet(false));

  if (LOGGING) console.log(passwordResetRequest);
  if (passwordResetRequest.verif_code_correct) {
    dispatch(accountActions.resetPassCodeVerifiedForSet(getState().account.loginEmail));
    dispatch(accountActions.resetPassVerifCodeErrorSet(''));
    if (resetPassCodeVerifiedTimeoutID) clearTimeout(resetPassCodeVerifiedTimeoutID);
    resetPassCodeVerifiedTimeoutID = setTimeout(() => {
      resetPassCodeVerifiedTimeoutID = 0;
      dispatch(accountActions.resetPassVerifCodeSet(''));
      dispatch(accountActions.resetPassCodeVerifiedForSet(''));
    }, 300000);
    // }, 3000)
  } else {
    dispatch(accountActions.resetPassVerifCodeErrorSet('Code incorrect'));
  }
}

export async function resetPasswordAndLogin(newPass) {
  const resetPassword = function () {
    return new Promise(function (resolve, reject) {
      axios({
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
        console.error(error);
        reject(error);
      });
    });
  };


  dispatch(accountActions.resettingSet(true));
  const passwordResetRequest = await resetPassword();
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
