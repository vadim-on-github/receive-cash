import {
  deleteUser,
  FacebookAuthProvider,
  getAuth,
  GithubAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithPopup,
  signInWithCustomToken,
  signInWithPopup,
  signOut,
  TwitterAuthProvider,
  type User,
} from 'firebase/auth';
import axios from 'axios';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import {db} from '../firebase-config';
import {store, accountActions, uiActions, pageActions, userPagesActions, LOGGING} from './store';
import {validateEmail} from './utils';
import {closeLoginForm, openRegForm} from './ui';
import {getUserPages} from './pages';
import {getNavigate} from './navigation';
import type {AuthProvider} from 'firebase/auth';
import type {
  LoginResponse,
  ThrottleResponse,
  CustomTokenResponse,
  SocialProvider,
  AuthMethod,
  DeleteAccountResponse,
  DeleteNewAccountResponse
} from '../types';

const {dispatch, getState} = store;

export interface AuthOptions {
  provider: SocialProvider;
  type: AuthMethod;
}

export const setLoginEmail = (email: string) => dispatch(accountActions.loginEmailSet(email));

export const setLoginPass = (pass: string) => dispatch(accountActions.loginPassSet(pass));

export const setLoginEmailError = (error: string) => dispatch(accountActions.loginEmailErrorSet(error));

export const setLoginPassError = (error: string) => dispatch(accountActions.loginPassErrorSet(error));

export const setNewUserVerifCode = (code: string) => dispatch(accountActions.newUserVerifCodeSet(code));

// the security rules only allow reading the signed-in user's own document,
// so a user lookup is a direct get - never a collection read
async function getUser(uid: string) {
  return getDoc(doc(db, 'users', uid));
}

export function authenticateSocialUser(options: AuthOptions) {
  const auth = getAuth();
  const provider: AuthProvider | null =
    options.provider === 'Facebook' ? new FacebookAuthProvider() :
      options.provider === 'Twitter' ? new TwitterAuthProvider() :
        options.provider === 'Google' ? new GoogleAuthProvider() :
          options.provider === 'GitHub' ? new GithubAuthProvider() : null;
  if (!provider) {
    alert('Authentication provider not acquired');
    return;
  }
  dispatch(accountActions.socialAuthStarted(options.provider));
  signInWithPopup(auth, provider)
    .then((result) => {
      const uid = result.user.uid;

      //check if user is registered
      getUser(uid).then(async (userDoc) => {
        const userIsNew = !userDoc.exists();
        if (userIsNew) {
          if (LOGGING) console.log('Registering a new user');
          await setDoc(doc(db, `users/${uid}`), {
            loginProvider: options.provider,
          });
          dispatch(accountActions.socialAccountCreated());
        } else {
          const {savePageIntent} = getState().ui;
          dispatch(uiActions.regFormSet(false));
          dispatch(uiActions.savePageModalSet(savePageIntent));
          dispatch(uiActions.savePageIntentSet(false));
        }
        dispatch(accountActions.sessionStarted({uid, provider: options.provider}));
        dispatch(accountActions.socialAuthFinished());
        dispatch(accountActions.loginEmailSet(''));
        dispatch(accountActions.loginPassSet(''));
        dispatch(uiActions.loginFormSet(false));
        dispatch(accountActions.newUserFieldsCleared());
        dispatch(accountActions.regUserOfferedToLoginSet(false));
      });

      // This gives you a Facebook Access Token. You can use it to access the Facebook API.
      // const credential = FacebookAuthProvider.credentialFromResult(result);
      // const accessToken = credential.accessToken;
    })
    .catch((error) => {
      dispatch(accountActions.socialAuthFinished());
      const errorMessage = error.message;
      console.error(errorMessage);
    });
}

export function loginHandler(uid: string, inBackground = false) {
  //check if user is registered
  getUser(uid).then(userDoc => {
    const userData = userDoc.data();
    if (userDoc.exists()) {
      // close the login form without closeLoginForm()'s abandon semantics:
      // this handler also runs from the auth-state listener when the
      // account-creation sign-in completes, and closeLoginForm() clears
      // savePageIntent - wiping the floppy icon's draft-save intent before
      // the user's Cool! click could consume it, so the SavePage modal never
      // opened. The login modal closes itself on a successful login
      // (loginWithEmailPass), and a user-initiated close still goes through
      // closeLoginForm() and abandons the intent as before.
      dispatch(uiActions.loginFormSet(false));
      dispatch(accountActions.sessionStarted({uid, provider: userData!.loginProvider}));
      dispatch(accountActions.loginEmailSet(''));
      dispatch(accountActions.loginPassSet(''));
      dispatch(accountActions.newUserEmailSet(''));
      dispatch(accountActions.newUserPassSet(''));
    } else {
      if (!getState().account.registeringNewUser && !inBackground) {
        logOut().then(() => alert('User not found'));
      }
    }
    dispatch(accountActions.socialAuthFinished());
  });
}

export function authStateChangedHandler(user: User | null) {
  if (user) {
    const uid = user.uid;
    if (!getState().account.registeringNewUser) {
      loginHandler(uid, true);
    }
  }
}

export function logOut(): Promise<void> {
  return new Promise(function (resolve) {
    const signOutAsyncFunc = async function () {
      await signOut(getAuth());
    };
    signOutAsyncFunc().then(() => {
      dispatch(accountActions.loggedOut());
      dispatch(userPagesActions.userPagesSet([]));
      if (window.location.pathname.match(/\/user\/pages/)) {
        getNavigate()('/', {replace: true});
        dispatch(pageActions.cryptosReplaced([]));
      }
      resolve();
    });
  });
}

export async function loginWithEmailPass() {
  const postLogin = function (overrides: {
    email?: string;
    pass?: string;
    migrationDone?: boolean
  } = {}): Promise<LoginResponse> {
    return new Promise(function (resolve, reject) {
      const {loginEmail, loginPass} = getState().account;
      const data: Record<string, string | number> = {
        email: overrides.email ?? loginEmail,
        pass: overrides.pass ?? loginPass,
      };
      if (overrides.migrationDone) data.migrationDone = 1;
      axios<LoginResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/login.php',
        method: 'post',
        withCredentials: false,
        data,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the password - log the failure without it
        console.error('Login request failed:', error.message);
        reject(error);
      });
    });
  };

  if (!validateEmail(getState().account.loginEmail)) {
    dispatch(accountActions.loginEmailErrorSet('Invalid email address'));
    return false;
  }

  dispatch(accountActions.loginStarted());
  let loginResult: LoginResponse;
  try {
    loginResult = await postLogin();
  } catch (error) {
    // 429 from the login lockout / per-IP backstop carries {error, retryAt};
    // the login form renders a live countdown from the absolute timestamp
    const throttle = (error as { response?: { data?: ThrottleResponse } } | undefined)?.response?.data;
    if (throttle?.retryAt) {
      dispatch(accountActions.loginLockoutSet(throttle.retryAt));
    } else {
      dispatch(accountActions.loginPassErrorSet('Something went wrong :('));
    }
    dispatch(accountActions.loginFinished());
    return false;
  }
  if (LOGGING) console.log(loginResult);

  dispatch(accountActions.loginEmailErrorSet(''));
  dispatch(accountActions.loginPassErrorSet(''));
  if (loginResult.registered) {
    if (loginResult.password_set) {
      if (loginResult.pass_correct) {
        if (loginResult.legacy_uid) {
          // one-time migration: this account still identifies itself publicly
          // by the md5 of its email address - move its Firestore data to the
          // random uid the backend has just assigned before opening the
          // session under it. The credentials are captured before the
          // migration because its sign-ins clear the form state.
          const credentials = {email: getState().account.loginEmail, pass: getState().account.loginPass};
          const migrated = await migrateLegacyUid(loginResult.legacy_uid, loginResult);
          if (!migrated) {
            dispatch(accountActions.loggedOut());
            dispatch(accountActions.loginPassErrorSet('Something went wrong :('));
            dispatch(accountActions.loginFinished());
            return false;
          }
          // tell the backend the Firestore side is done; it then stops
          // offering the legacy uid. On failure the first response still
          // carries a valid session - the backend flag simply clears on the
          // next login.
          try {
            loginResult = await postLogin({...credentials, migrationDone: true});
          } catch {
            // keep the first response
          }
        }
        signIntoFirebase(loginResult.token!).then(() => {
          const {savePageIntent} = getState().ui;
          dispatch(accountActions.sessionStarted({
            uid: loginResult.uid!,
            provider: 'email and password',
          }));
          dispatch(accountActions.loginFinished());
          dispatch(accountActions.loginEmailSet(''));
          dispatch(accountActions.loginPassSet(''));
          dispatch(uiActions.savePageModalSet(savePageIntent));
          dispatch(uiActions.savePageIntentSet(false));
          dispatch(accountActions.newUserFieldsCleared());
          closeLoginForm();
        }).catch(() => {
          console.error('Sign-in error');
          dispatch(accountActions.loginFinished());
        });
      } else {
        dispatch(accountActions.loginPassErrorSet('Wrong password'));
        dispatch(accountActions.loginFinished());
      }
    } else {
      const {loginEmail, loginPass} = getState().account;
      dispatch(accountActions.loginOfferedRegistration({email: loginEmail, pass: loginPass}));
      closeLoginForm();
      openRegForm();
    }
  } else {
    dispatch(accountActions.loginEmailErrorSet('This email address is not registered'));
    dispatch(accountActions.loginFinished());
  }
}

export function signIntoFirebase(token: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const auth = getAuth();
    signInWithCustomToken(auth, token)
      .then((userCredential) => {
        // Signed in
        const user = userCredential.user;
        if (LOGGING) console.log('logged into firebase:');
        if (LOGGING) console.log(user);
        resolve(true);
        // ...
      })
      .catch((error) => {
        const errorCode = error.code;
        const errorMessage = error.message;
        console.error(errorCode + ': ' + errorMessage);
        reject(false);
        // ...
      });
  });
}

/**
 * one-time migration for accounts that still identify themselves publicly by
 * the md5 of their email address: reassigns the pages to the account's new
 * random uid, drops the legacy users document and Firebase Auth user, and
 * creates the users document under the new uid. The owner-scoped writes run
 * while signed in as the legacy uid - the security rules reserve them to the
 * document's current owner - and the app is left signed out afterwards.
 * Returns false when anything failed; the backend keeps offering the legacy
 * uid until the migration is confirmed, so the next login simply reruns it
 * (already-migrated pages no longer match the legacy query, the legacy users
 * document delete and the legacy Firebase user delete are no-ops then).
 */
async function migrateLegacyUid(legacyUid: string, loginResult: LoginResponse): Promise<boolean> {
  const auth = getAuth();
  const newUid = loginResult.uid!;
  try {
    await signInWithCustomToken(auth, loginResult.legacy_token!);
    // reassign the pages first - this is only allowed while still signed in
    // as the legacy uid, because the rules require the caller to already be
    // the document's owner
    const legacyPages = await getDocs(query(collection(db, 'pages'), where('owner', '==', legacyUid)));
    await Promise.all(legacyPages.docs.map((page) => updateDoc(page.ref, {owner: newUid})));

    // legacy users document and Firebase Auth user: deleted while the legacy
    // session is the current one (own document, recent login)
    await deleteDoc(doc(db, 'users', legacyUid));
    await deleteUser(auth.currentUser!);
    await signOut(auth);

    // the new users document can only be created under the new uid
    await signInWithCustomToken(auth, loginResult.token!);
    await setDoc(doc(db, `users/${newUid}`), {
      loginProvider: 'email and password',
    });
    await signOut(auth);
    return true;
  } catch (error) {
    console.error('Account uid migration failed');
    console.error(error);
    await signOut(auth).catch(() => undefined);
    return false;
  }
}

export async function deleteAccount(password?: string) {
  const get_custom_token = function (): Promise<CustomTokenResponse> {
    return new Promise(function (resolve, reject) {
      axios<CustomTokenResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/create_custom_token.php',
        method: 'post',
        withCredentials: false,
        data: {
          email: getState().account.loggedInUser,
          pass: password,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the password - log the failure without it
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };
  const delete_email_account = function (): Promise<DeleteAccountResponse> {
    return new Promise(function (resolve, reject) {
      axios<DeleteAccountResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/delete_account.php',
        method: 'post',
        withCredentials: false,
        data: {
          emailHash: getState().account.loggedInUser,
          pass: password,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }).then(function (response) {
        resolve(response.data);
      }).catch(function (error) {
        // the request body carries the password - log the failure without it
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };
  dispatch(accountActions.deletingAccountSet(true));
  dispatch(accountActions.deleteAccountErrorSet(''));

  //delete user's pages and uid from custom users table
  //whether the Firestore batch has committed - its deletes are irreversible,
  //so a later failure has to re-create the profile document (best effort)
  let batchCommitted = false;
  try {
    if (getState().userPages.userPages.length === 0) await getUserPages();
    const batch = writeBatch(db);
    getState().userPages.userPages.filter(page => page.id !== 'draft').forEach(page => {
      batch.delete(doc(db, 'pages', page.id));
    });
    batch.delete(doc(db, 'users', getState().account.loggedInUser));

    //re-login so we could delete the uid in firebase (have to be recently logged in order to delete a uid)
    const auth = getAuth();
    if (getState().account.loginProvider === 'email and password') {
      await signOut(auth);
      const token = await get_custom_token();
      if (LOGGING) console.log(token);
      if (!token.token) {
        throw new Error('create_custom_token returned no token');
      }
      // the fresh session is the recent login: deleting with the user object
      // captured before the sign-out answers auth/requires-recent-login (F-06)
      const credential = await signInWithCustomToken(auth, token.token);

      // the Firestore deletes run while the fresh session is the current one:
      // the rules reserve them to the document's owner, and a successful
      // deleteUser() signs the session out, so committing after it is denied
      await batch.commit();
      batchCommitted = true;

      try {
        await deleteUser(credential.user);
      } catch (err) {
        // one retry: a refused delete leaves the fresh session signed in, and
        // a transient blip is the realistic failure once the login is recent
        if (!auth.currentUser) {
          throw err;
        }
        console.error('Retrying user deletion');
        console.error(err);
        await deleteUser(auth.currentUser!);
      }

      const accountDeletion = await delete_email_account();
      if (LOGGING) console.log(accountDeletion);
    } else {
      const provider: AuthProvider | '' =
        getState().account.loginProvider === 'Facebook' ? new FacebookAuthProvider() :
          getState().account.loginProvider === 'Twitter' ? new TwitterAuthProvider() :
            getState().account.loginProvider === 'Google' ? new GoogleAuthProvider() :
              getState().account.loginProvider === 'GitHub' ? new GithubAuthProvider() : '';
      const user = auth.currentUser!;
      try {
        await reauthenticateWithPopup(user, provider as AuthProvider);
      } catch (err) {
        // a closed popup is the user backing out, not a failed deletion
        const code = (err as { code?: string }).code;
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          return;
        }
        throw err;
      }
      await batch.commit();
      batchCommitted = true;
      await deleteUser(user);
    }

    if (window.location.pathname.match(/\/user\/pages/)) {
      getNavigate()('/', {replace: true});
    } else {
      getState().userPages.userPages.forEach(page => {
        const regex = new RegExp('/' + page.id);
        if (regex.test(window.location.pathname)) {
          getNavigate()('/', {replace: true});
        }
      });
    }
    await logOut();
    dispatch(accountActions.accountDeletedSet(true));
    dispatch(accountActions.socialUserRegisteredSet(false));
  } catch (error) {
    console.error('Account deletion failed');
    console.error(error);
    if (batchCommitted) {
      // the batch deleted the pages and the profile document but the Auth
      // deletion did not happen: re-create the profile document so the
      // account stays usable (its pages are gone in that case)
      await setDoc(doc(db, 'users', getState().account.loggedInUser), {
        loginProvider: getState().account.loginProvider,
      }).catch(() => undefined);
    }
    dispatch(accountActions.deleteAccountErrorSet('Account deletion failed. Please try again.'));
  } finally {
    dispatch(accountActions.deletingAccountSet(false));
  }
}

export async function deleteNewAccount() {
  const delete_email_account = function (): Promise<DeleteNewAccountResponse> {
    return new Promise(function (resolve, reject) {
      axios<DeleteNewAccountResponse>({
        url: import.meta.env.VITE_AUTH_HOST + '/delete_new_account.php',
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
        // the request body carries the password - log the failure without it
        console.error('Request failed:', error.message);
        reject(error);
      });
    });
  };
  dispatch(accountActions.registeringUserSet(true));
  try {
    const accountDeletion = await delete_email_account();
    if (LOGGING) console.log(accountDeletion);
  } catch (error) {
    // best effort: a failed cancel leaves the row to the stale-account
    // cleanup; never leave the registration spinner stuck on it.
    // Log the failure without the request body it carries (audit #16)
    console.error('Registration-cancel request failed:', (error as {message?: string}).message);
  }
  dispatch(accountActions.registeringUserSet(false));
}
