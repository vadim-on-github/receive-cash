import {configureStore, createSlice, type PayloadAction} from '@reduxjs/toolkit';
import type {AppBody, Crypto, Theme, UserPage} from '../types';

// app-wide debug logging flag (was state.logging in the old App component -
// it was initialized to true and never changed)
export const LOGGING = true;

//region Theme slice

interface ThemeState {
  theme: Theme;
}

const themeSlice = createSlice({
  name: 'theme',
  initialState: {theme: 'light'} as ThemeState,
  reducers: {
    themeSet(state, {payload}: PayloadAction<Theme>) { state.theme = payload; },
  },
});

//endregion

//region Route slice

interface RouteState {
  body: AppBody | undefined;
  pageSlug: string | undefined;
  requestedCrypto: string | undefined;
}

// route mirror, kept in sync from Router so actions (the page-data listener,
// crypto CRUD) can read the current route. Components use useParams and
// useNavigate directly instead.
const routeSlice = createSlice({
  name: 'route',
  initialState: {body: undefined, pageSlug: undefined, requestedCrypto: undefined} as RouteState,
  reducers: {
    routeSet(state, {payload}: PayloadAction<RouteState>) {
      state.body = payload.body;
      state.pageSlug = payload.pageSlug;
      state.requestedCrypto = payload.requestedCrypto;
    },
  },
});

//endregion

//region UI slice

interface UiState {
  loginFormOpened: boolean;
  regFormOpened: boolean;
  resetPasswordFormOpened: boolean;
  changePasswordModalShown: boolean;
  changeEmailModalShown: boolean;
  deleteAccountModalShown: boolean;
  savePageModalOpened: boolean;
  savePageIntent: boolean;
  confirmModalShown: boolean;
  confirmModalText: string;
}

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    loginFormOpened: false,
    regFormOpened: false,
    resetPasswordFormOpened: false,
    changePasswordModalShown: false,
    changeEmailModalShown: false,
    deleteAccountModalShown: false,
    savePageModalOpened: false,
    savePageIntent: false,
    confirmModalShown: false,
    confirmModalText: '',
  } as UiState,
  reducers: {
    loginFormSet(state, {payload}: PayloadAction<boolean>) { state.loginFormOpened = payload; },
    regFormSet(state, {payload}: PayloadAction<boolean>) { state.regFormOpened = payload; },
    resetPasswordFormSet(state, {payload}: PayloadAction<boolean>) { state.resetPasswordFormOpened = payload; },
    changePasswordModalSet(state, {payload}: PayloadAction<boolean>) { state.changePasswordModalShown = payload; },
    changeEmailModalSet(state, {payload}: PayloadAction<boolean>) { state.changeEmailModalShown = payload; },
    deleteAccountModalSet(state, {payload}: PayloadAction<boolean>) { state.deleteAccountModalShown = payload; },
    savePageModalSet(state, {payload}: PayloadAction<boolean>) { state.savePageModalOpened = payload; },
    savePageIntentSet(state, {payload}: PayloadAction<boolean>) { state.savePageIntent = payload; },
    confirmModalRequested(state, {payload}: PayloadAction<string>) {
      state.confirmModalShown = true;
      state.confirmModalText = payload;
    },
    confirmModalClosed(state) { state.confirmModalShown = false; },
    // dispatched when the router lands on a different page - modals never
    // survive navigation (matches the original remount behavior)
    uiVolatileReset(state) {
      state.loginFormOpened = false;
      state.regFormOpened = false;
      state.resetPasswordFormOpened = false;
      state.changePasswordModalShown = false;
      state.changeEmailModalShown = false;
      state.deleteAccountModalShown = false;
      state.savePageModalOpened = false;
      state.savePageIntent = false;
      state.confirmModalShown = false;
      state.confirmModalText = '';
    },
  },
});

//endregion

//region Page slice

interface PageState {
  userPageTitle: string;
  cryptos: Crypto[];
  cryptosLoading: boolean;
  cryptosOwner: string;
  /** id of the crypto whose Firestore write is still in flight */
  cryptoBeingAddedAsync: string | null;
  newCryptoNameError: string;
  savingCryptos: boolean;
  allowedToBeListeningToPageData: boolean;
}

/** snapshot of a page document received from Firestore */
interface PageDataReceivedPayload {
  title: string;
  owner: string;
  cryptos?: Crypto[];
}

// the page being viewed
const pageSlice = createSlice({
  name: 'page',
  initialState: {
    userPageTitle: '',
    cryptos: [],
    cryptosLoading: false,
    cryptosOwner: '',
    cryptoBeingAddedAsync: null,
    newCryptoNameError: '',
    savingCryptos: false,
    allowedToBeListeningToPageData: false,
  } as PageState,
  reducers: {
    pageLoadStarted(state) { state.cryptosLoading = true; },
    pageLoadFinished(state) { state.cryptosLoading = false; },
    pageDataReceived(state, {payload}: PayloadAction<PageDataReceivedPayload>) {
      state.userPageTitle = payload.title;
      state.cryptosOwner = payload.owner;
      if (payload.cryptos) state.cryptos = payload.cryptos;
      state.cryptosLoading = false;
    },
    pageNotFound(state) {
      state.cryptos = [];
      state.userPageTitle = 'Page not found :(';
      state.cryptosLoading = false;
    },
    localCryptosLoadFinished(state, {payload}: PayloadAction<Crypto[]>) {
      state.cryptos = payload;
    },
    listenerStateSet(state, {payload}: PayloadAction<boolean>) { state.allowedToBeListeningToPageData = payload; },
    newCryptoNameErrorSet(state, {payload}: PayloadAction<string>) { state.newCryptoNameError = payload; },
    cryptoAddStarted(state, {payload}: PayloadAction<string>) { state.cryptoBeingAddedAsync = payload; },
    cryptoAddFinished(state) { state.cryptoBeingAddedAsync = null; },
    cryptosReplaced(state, {payload}: PayloadAction<Crypto[]>) { state.cryptos = payload; },
    cryptosSavingSet(state, {payload}: PayloadAction<boolean>) { state.savingCryptos = payload; },
    // dispatched when the router lands on a different page: the old page's
    // data is invalid until the new snapshot/listener arrives
    pageViewReset(state) {
      state.cryptos = [];
      state.cryptosOwner = '';
      state.userPageTitle = '';
      state.cryptosLoading = false;
      state.cryptoBeingAddedAsync = null;
      state.newCryptoNameError = '';
    },
  },
});

//endregion

//region User pages slice

interface UserPagesState {
  userPages: UserPage[];
  userPagesLoading: boolean;
  slugBeingSavedAlreadyExists: boolean;
  newPageTitle: string;
  newPageSlug: string;
  savingPage: boolean;
  /** id of the page whose deletion/saving is still in flight */
  userPageBeingDeleted: string | null;
}

// the logged-in user's pages
const userPagesSlice = createSlice({
  name: 'userPages',
  initialState: {
    userPages: [],
    userPagesLoading: false,
    slugBeingSavedAlreadyExists: false,
    newPageTitle: '',
    newPageSlug: '',
    savingPage: false,
    userPageBeingDeleted: null,
  } as UserPagesState,
  reducers: {
    userPagesSet(state, {payload}: PayloadAction<UserPage[]>) { state.userPages = payload; },
    userPagesLoadingSet(state, {payload}: PayloadAction<boolean>) { state.userPagesLoading = payload; },
    slugConflictSet(state, {payload}: PayloadAction<boolean>) { state.slugBeingSavedAlreadyExists = payload; },
    newPageTitleSet(state, {payload}: PayloadAction<string>) { state.newPageTitle = payload; },
    newPageSlugSet(state, {payload}: PayloadAction<string>) { state.newPageSlug = payload; },
    newPageFldsCleared(state) {
      state.newPageTitle = '';
      state.newPageSlug = '';
    },
    pageSavingSet(state, {payload}: PayloadAction<boolean>) { state.savingPage = payload; },
    userPageBeingDeletedSet(state, {payload}: PayloadAction<string | null>) { state.userPageBeingDeleted = payload; },
    draftPageRemoved(state) {
      state.userPages = state.userPages.filter((page) => !page.draft);
    },
    // dispatched when the router lands on a different page
    userPagesVolatileReset(state) {
      state.slugBeingSavedAlreadyExists = false;
      state.newPageTitle = '';
      state.newPageSlug = '';
      state.savingPage = false;
      state.userPageBeingDeleted = null;
    },
  },
});

//endregion

//region Account slice

interface AccountState {
  /** uid of a registered (present-in-the-database) user, '' while logged out */
  loggedInUser: string;
  /** how the logged-in user signed in ('email and password' or a provider name) */
  loginProvider: string;
  registeringNewUser: boolean;
  /** provider whose popup authentication is still in flight */
  authenticatingSocialUserAsync: string | null;
  loginEmail: string;
  loginPass: string;
  loginEmailError: string;
  loginPassError: string;
  loggingInAsync: boolean;
  /** absolute ISO timestamp until which the login form shows a lockout countdown; '' when none */
  loginLockoutUntil: string;
  /** absolute ISO retryAt of the most recent throttle 429 ('' when none);
   * the modals rebuild their "Please try again in X" from it every second */
  throttleUntil: string;
  newUserEmail: string;
  newUserEmailError: string;
  newUserPass: string;
  newUserRegistered: boolean;
  newUserVerified: boolean;
  newUserVerifCode: string;
  newUserVerifError: string;
  newUserPasswordSet: boolean;
  regUserOfferedToLogin: boolean;
  socialUserRegistered: boolean;
  registeringUser: boolean;
  changePasswordError: string;
  passwordChanging: boolean;
  passwordChanged: boolean;
  changeEmailError: string;
  changeEmailCurrEmailError: string;
  changeEmailNewEmailError: string;
  changeEmailPasswordError: string;
  changingEmail: boolean;
  emailChanged: boolean;
  /** phase-1 done: the confirmation code was emailed to the new address; the modal shows its code step */
  emailChangeCodeSent: boolean;
  passwordReset: boolean;
  resetPassEmailError: string;
  resetPassVerifCode: string;
  resetPassVerifCodeError: string;
  resetPassVerifEmailSentTo: string;
  resetPassCodeVerifiedFor: string;
  requestingPasswordResetCode: boolean;
  verifyingCodeForPassResetAsync: boolean;
  passwordResetError: string;
  resettingPassword: boolean;
  deletingAccount: boolean;
  accountDeleted: boolean;
  /** last account-deletion failure, shown in the deletion modal; '' when none */
  deleteAccountError: string;
}

/** payload of loginOfferedRegistration - the credentials are carried over from the login form */
interface LoginOfferedRegistrationPayload {
  email: string;
  pass: string;
}

/** payload of emailChangeFailed - the backend reports each field's error separately */
export interface EmailChangeFailedPayload {
  error: string;
  currEmailError: string;
  newEmailError: string;
  passwordError: string;
}

// session, login, registration and account management - one domain because
// these flows constantly read and reset each other's fields
const accountSlice = createSlice({
  name: 'account',
  initialState: {
    loggedInUser: '',
    loginProvider: '',
    registeringNewUser: false,
    authenticatingSocialUserAsync: null,
    loginEmail: '',
    loginPass: '',
    loginEmailError: '',
    loginPassError: '',
    loggingInAsync: false,
    loginLockoutUntil: '',
    throttleUntil: '',
    newUserEmail: '',
    newUserEmailError: '',
    newUserPass: '',
    newUserRegistered: false,
    newUserVerified: false,
    newUserVerifCode: '',
    newUserVerifError: '',
    newUserPasswordSet: false,
    regUserOfferedToLogin: false,
    socialUserRegistered: false,
    registeringUser: false,
    changePasswordError: '',
    passwordChanging: false,
    passwordChanged: false,
    changeEmailError: '',
    changeEmailCurrEmailError: '',
    changeEmailNewEmailError: '',
    changeEmailPasswordError: '',
    changingEmail: false,
    emailChanged: false,
    emailChangeCodeSent: false,
    passwordReset: false,
    resetPassEmailError: '',
    resetPassVerifCode: '',
    resetPassVerifCodeError: '',
    resetPassVerifEmailSentTo: '',
    resetPassCodeVerifiedFor: '',
    requestingPasswordResetCode: false,
    verifyingCodeForPassResetAsync: false,
    passwordResetError: '',
    resettingPassword: false,
    deletingAccount: false,
    accountDeleted: false,
    deleteAccountError: '',
  } as AccountState,
  reducers: {
    sessionStarted(state, {payload}: PayloadAction<{uid: string, provider: string}>) {
      state.loggedInUser = payload.uid;
      state.loginProvider = payload.provider;
    },
    loggedOut(state) {
      state.loggedInUser = '';
      state.loginProvider = '';
    },
    loginStarted(state) {
      state.loggingInAsync = true;
      state.loginLockoutUntil = '';
    },
    loginFinished(state) { state.loggingInAsync = false; },
    loginEmailSet(state, {payload}: PayloadAction<string>) { state.loginEmail = payload; },
    loginPassSet(state, {payload}: PayloadAction<string>) { state.loginPass = payload; },
    loginEmailErrorSet(state, {payload}: PayloadAction<string>) { state.loginEmailError = payload; },
    loginPassErrorSet(state, {payload}: PayloadAction<string>) { state.loginPassError = payload; },
    loginLockoutSet(state, {payload}: PayloadAction<string>) { state.loginLockoutUntil = payload; },
    throttleUntilSet(state, {payload}: PayloadAction<string>) { state.throttleUntil = payload; },
    loginOfferedRegistration(state, {payload}: PayloadAction<LoginOfferedRegistrationPayload>) {
      state.newUserRegistered = true;
      state.newUserVerified = false;
      state.newUserEmail = payload.email;
      state.newUserPass = payload.pass;
      state.loginEmail = '';
      state.loginPass = '';
      state.loggingInAsync = false;
    },
    socialAuthStarted(state, {payload}: PayloadAction<string>) {
      state.registeringNewUser = true;
      state.authenticatingSocialUserAsync = payload;
    },
    socialAuthFinished(state) {
      state.authenticatingSocialUserAsync = null;
      state.registeringNewUser = false;
    },
    socialAccountCreated(state) { state.socialUserRegistered = true; },
    socialUserRegisteredSet(state, {payload}: PayloadAction<boolean>) { state.socialUserRegistered = payload; },
    registeringUserSet(state, {payload}: PayloadAction<boolean>) { state.registeringUser = payload; },
    newUserEmailSet(state, {payload}: PayloadAction<string>) { state.newUserEmail = payload; },
    newUserPassSet(state, {payload}: PayloadAction<string>) { state.newUserPass = payload; },
    newUserVerifCodeSet(state, {payload}: PayloadAction<string>) { state.newUserVerifCode = payload; },
    newUserEmailErrorSet(state, {payload}: PayloadAction<string>) { state.newUserEmailError = payload; },
    newUserVerifErrorSet(state, {payload}: PayloadAction<string>) { state.newUserVerifError = payload; },
    newUserVerifiedSet(state, {payload}: PayloadAction<boolean>) { state.newUserVerified = payload; },
    newUserRegistered(state) { state.newUserRegistered = true; },
    newUserPasswordWasSet(state) { state.newUserPasswordSet = true; },
    newUserOfferedToLogin(state) {
      // regUserOfferedToLogin only: newUserPasswordSet must stay false - the
      // password existed before this visit, and the form shows the
      // "already registered & verified" offer, not the created-account alert
      state.regUserOfferedToLogin = true;
    },
    regUserOfferedToLoginSet(state, {payload}: PayloadAction<boolean>) { state.regUserOfferedToLogin = payload; },
    newUserFieldsCleared(state) {
      state.newUserEmail = '';
      state.newUserPass = '';
      state.newUserVerifCode = '';
      state.newUserRegistered = false;
      state.newUserVerified = false;
      state.newUserPasswordSet = false;
      state.newUserEmailError = '';
      state.newUserVerifError = '';
    },
    newUserVerifCanceled(state) {
      state.newUserEmail = '';
      state.newUserPass = '';
      state.newUserVerified = false;
      state.newUserRegistered = false;
      state.newUserVerifError = '';
      state.newUserVerifCode = '';
    },
    registrationReset(state) {
      state.newUserEmail = '';
      state.newUserPass = '';
      state.newUserVerifCode = '';
      state.newUserRegistered = false;
      state.newUserVerified = false;
      state.newUserPasswordSet = false;
      state.newUserEmailError = '';
      state.newUserVerifError = '';
      state.regUserOfferedToLogin = false;
      state.socialUserRegistered = false;
    },
    passwordChangeStarted(state) { state.passwordChanging = true; },
    passwordChangeFinished(state) { state.passwordChanging = false; },
    passwordChangeSucceeded(state) {
      state.passwordChanged = true;
      state.changePasswordError = '';
    },
    passwordChangeFailed(state, {payload}: PayloadAction<string>) { state.changePasswordError = payload; },
    passwordChangeErrorCleared(state) { state.changePasswordError = ''; },
    passwordChangeForgotten(state) { state.passwordChanged = false; },    emailChangeStarted(state) { state.changingEmail = true; },
    emailChangeFinished(state) { state.changingEmail = false; },
    emailChangeSucceeded(state) {
      state.emailChanged = true;
      state.changeEmailError = '';
      state.changingEmail = false;
      state.emailChangeCodeSent = false;
    },
    emailChangeCodeSentSet(state, {payload}: PayloadAction<boolean>) { state.emailChangeCodeSent = payload; },
    emailChangeFailed(state, {payload}: PayloadAction<EmailChangeFailedPayload>) {
      state.changeEmailError = payload.error;
      state.changeEmailCurrEmailError = payload.currEmailError;
      state.changeEmailNewEmailError = payload.newEmailError;
      state.changeEmailPasswordError = payload.passwordError;
      state.changingEmail = false;
    },
    changeEmailErrorSet(state, {payload}: PayloadAction<string>) { state.changeEmailError = payload; },
    changeEmailCurrEmailErrorSet(state, {payload}: PayloadAction<string>) { state.changeEmailCurrEmailError = payload; },
    changeEmailNewEmailErrorSet(state, {payload}: PayloadAction<string>) { state.changeEmailNewEmailError = payload; },
    changeEmailPasswordErrorSet(state, {payload}: PayloadAction<string>) { state.changeEmailPasswordError = payload; },
    emailChangeForgotten(state) {
      state.emailChanged = false;
      state.emailChangeCodeSent = false;
    },
    passwordResetDone(state, {payload}: PayloadAction<string>) {
      state.passwordReset = true;
      state.loginPass = payload;
    },
    resetErrorSet(state, {payload}: PayloadAction<string>) { state.passwordResetError = payload; },
    resetForgotten(state) {
      state.passwordReset = false;
      state.loginEmail = '';
      state.resetPassVerifEmailSentTo = '';
      state.resetPassCodeVerifiedFor = '';
    },
    resetPassVerifCodeSet(state, {payload}: PayloadAction<string>) { state.resetPassVerifCode = payload; },
    resetPassEmailErrorSet(state, {payload}: PayloadAction<string>) { state.resetPassEmailError = payload; },
    resetPassVerifCodeErrorSet(state, {payload}: PayloadAction<string>) { state.resetPassVerifCodeError = payload; },
    resetPassVerifEmailSentToSet(state, {payload}: PayloadAction<string>) { state.resetPassVerifEmailSentTo = payload; },
    resetPassCodeVerifiedForSet(state, {payload}: PayloadAction<string>) { state.resetPassCodeVerifiedFor = payload; },
    requestingCodeSet(state, {payload}: PayloadAction<boolean>) { state.requestingPasswordResetCode = payload; },
    verifyingCodeSet(state, {payload}: PayloadAction<boolean>) { state.verifyingCodeForPassResetAsync = payload; },
    resettingSet(state, {payload}: PayloadAction<boolean>) { state.resettingPassword = payload; },
    codeEntryCleared(state) {
      state.resetPassVerifCode = '';
      state.resetPassCodeVerifiedFor = '';
    },
    deletingAccountSet(state, {payload}: PayloadAction<boolean>) { state.deletingAccount = payload; },
    accountDeletedSet(state, {payload}: PayloadAction<boolean>) { state.accountDeleted = payload; },
    deleteAccountErrorSet(state, {payload}: PayloadAction<string>) { state.deleteAccountError = payload; },
    // dispatched when the router lands on a different page: in-flight flags
    // would otherwise stay stuck if a navigation interrupted a flow
    accountTransientReset(state) {
      state.registeringNewUser = false;
      state.authenticatingSocialUserAsync = null;
      state.loggingInAsync = false;
      state.registeringUser = false;
      state.passwordChanging = false;
      state.changingEmail = false;
      state.requestingPasswordResetCode = false;
      state.verifyingCodeForPassResetAsync = false;
      state.resettingPassword = false;
      state.deletingAccount = false;
      state.deleteAccountError = '';
    },
  },
});

//endregion

//region Store

export function createAppStore() {
  return configureStore({
    reducer: {
      theme: themeSlice.reducer,
      route: routeSlice.reducer,
      ui: uiSlice.reducer,
      page: pageSlice.reducer,
      userPages: userPagesSlice.reducer,
      account: accountSlice.reducer,
    },
  });
}

// the app's singleton store
export const store = createAppStore();

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = ReturnType<AppStore['dispatch']>;

export const themeActions = themeSlice.actions;
export const routeActions = routeSlice.actions;
export const uiActions = uiSlice.actions;
export const pageActions = pageSlice.actions;
export const userPagesActions = userPagesSlice.actions;
export const accountActions = accountSlice.actions;

//endregion
