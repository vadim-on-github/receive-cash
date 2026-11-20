import {configureStore, createSlice} from '@reduxjs/toolkit';

// app-wide debug logging flag (was state.logging in the old App component -
// it was initialized to true and never changed)
export const LOGGING = true;

const themeSlice = createSlice({
  name: 'theme',
  initialState: {theme: 'light'},
  reducers: {
    themeSet(state, {payload}) { state.theme = payload; },
  },
});

// route mirror, kept in sync from Router so actions (the page-data listener,
// crypto CRUD) can read the current route. Components use useParams and
// useNavigate directly instead.
const routeSlice = createSlice({
  name: 'route',
  initialState: {body: undefined, pageSlug: undefined, requestedCrypto: undefined},
  reducers: {
    routeSet(state, {payload}) {
      state.body = payload.body;
      state.pageSlug = payload.pageSlug;
      state.requestedCrypto = payload.requestedCrypto;
    },
  },
});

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
  },
  reducers: {
    loginFormSet(state, {payload}) { state.loginFormOpened = payload; },
    regFormSet(state, {payload}) { state.regFormOpened = payload; },
    resetPasswordFormSet(state, {payload}) { state.resetPasswordFormOpened = payload; },
    changePasswordModalSet(state, {payload}) { state.changePasswordModalShown = payload; },
    changeEmailModalSet(state, {payload}) { state.changeEmailModalShown = payload; },
    deleteAccountModalSet(state, {payload}) { state.deleteAccountModalShown = payload; },
    savePageModalSet(state, {payload}) { state.savePageModalOpened = payload; },
    savePageIntentSet(state, {payload}) { state.savePageIntent = payload; },
    confirmModalRequested(state, {payload}) {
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
  },
  reducers: {
    pageLoadStarted(state) { state.cryptosLoading = true; },
    pageLoadFinished(state) { state.cryptosLoading = false; },
    pageDataReceived(state, {payload}) {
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
    localCryptosLoadFinished(state, {payload}) {
      state.cryptos = payload;
    },
    listenerStateSet(state, {payload}) { state.allowedToBeListeningToPageData = payload; },
    newCryptoNameErrorSet(state, {payload}) { state.newCryptoNameError = payload; },
    cryptoAddStarted(state, {payload}) { state.cryptoBeingAddedAsync = payload; },
    cryptoAddFinished(state) { state.cryptoBeingAddedAsync = null; },
    cryptosReplaced(state, {payload}) { state.cryptos = payload; },
    cryptosSavingSet(state, {payload}) { state.savingCryptos = payload; },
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
  },
  reducers: {
    userPagesSet(state, {payload}) { state.userPages = payload; },
    userPagesLoadingSet(state, {payload}) { state.userPagesLoading = payload; },
    slugConflictSet(state, {payload}) { state.slugBeingSavedAlreadyExists = payload; },
    newPageTitleSet(state, {payload}) { state.newPageTitle = payload; },
    newPageSlugSet(state, {payload}) { state.newPageSlug = payload; },
    newPageFldsCleared(state) {
      state.newPageTitle = '';
      state.newPageSlug = '';
    },
    pageSavingSet(state, {payload}) { state.savingPage = payload; },
    userPageBeingDeletedSet(state, {payload}) { state.userPageBeingDeleted = payload; },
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

// session, login, registration and account management - one domain because
// these flows constantly read and reset each other's fields
const accountSlice = createSlice({
  name: 'account',
  initialState: {
    loggedInUser: '',   //this can only be a user that we already have in the database (user is registered)...
    loginProvider: '',  //...and this
    registeringNewUser: false,
    authenticatingSocialUserAsync: null,
    loginEmail: '',
    loginPass: '',
    loginEmailError: '',
    loginPassError: '',
    loggingInAsync: false,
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
  },
  reducers: {
    sessionStarted(state, {payload}) {
      state.loggedInUser = payload.uid;
      state.loginProvider = payload.provider;
    },
    loggedOut(state) {
      state.loggedInUser = '';
      state.loginProvider = '';
    },
    loginStarted(state) { state.loggingInAsync = true; },
    loginFinished(state) { state.loggingInAsync = false; },
    loginEmailSet(state, {payload}) { state.loginEmail = payload; },
    loginPassSet(state, {payload}) { state.loginPass = payload; },
    loginEmailErrorSet(state, {payload}) { state.loginEmailError = payload; },
    loginPassErrorSet(state, {payload}) { state.loginPassError = payload; },
    loginOfferedRegistration(state, {payload}) {
      state.newUserRegistered = true;
      state.newUserVerified = false;
      state.newUserEmail = payload.email;
      state.newUserPass = payload.pass;
      state.loginEmail = '';
      state.loginPass = '';
      state.loggingInAsync = false;
    },
    socialAuthStarted(state, {payload}) {
      state.registeringNewUser = true;
      state.authenticatingSocialUserAsync = payload;
    },
    socialAuthFinished(state) {
      state.authenticatingSocialUserAsync = null;
      state.registeringNewUser = false;
    },
    socialAccountCreated(state) { state.socialUserRegistered = true; },
    socialUserRegisteredSet(state, {payload}) { state.socialUserRegistered = payload; },
    registeringUserSet(state, {payload}) { state.registeringUser = payload; },
    newUserEmailSet(state, {payload}) { state.newUserEmail = payload; },
    newUserPassSet(state, {payload}) { state.newUserPass = payload; },
    newUserVerifCodeSet(state, {payload}) { state.newUserVerifCode = payload; },
    newUserEmailErrorSet(state, {payload}) { state.newUserEmailError = payload; },
    newUserVerifErrorSet(state, {payload}) { state.newUserVerifError = payload; },
    newUserVerifiedSet(state, {payload}) { state.newUserVerified = payload; },
    newUserRegistered(state) { state.newUserRegistered = true; },
    newUserPasswordWasSet(state) { state.newUserPasswordSet = true; },
    newUserOfferedToLogin(state) {
      state.newUserPasswordSet = true;
      state.regUserOfferedToLogin = true;
    },
    regUserOfferedToLoginSet(state, {payload}) { state.regUserOfferedToLogin = payload; },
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
    passwordChangeFailed(state, {payload}) { state.changePasswordError = payload; },
    passwordChangeErrorCleared(state) { state.changePasswordError = ''; },
    passwordChangeForgotten(state) { state.passwordChanged = false; },    emailChangeStarted(state) { state.changingEmail = true; },
    emailChangeFinished(state) { state.changingEmail = false; },
    emailChangeSucceeded(state) {
      state.emailChanged = true;
      state.changeEmailError = '';
      state.changingEmail = false;
    },
    emailChangeFailed(state, {payload}) {
      state.changeEmailError = payload.error;
      state.changeEmailCurrEmailError = payload.currEmailError;
      state.changeEmailNewEmailError = payload.newEmailError;
      state.changeEmailPasswordError = payload.passwordError;
      state.changingEmail = false;
    },
    changeEmailErrorSet(state, {payload}) { state.changeEmailError = payload; },
    changeEmailCurrEmailErrorSet(state, {payload}) { state.changeEmailCurrEmailError = payload; },
    changeEmailNewEmailErrorSet(state, {payload}) { state.changeEmailNewEmailError = payload; },
    changeEmailPasswordErrorSet(state, {payload}) { state.changeEmailPasswordError = payload; },
    emailChangeForgotten(state) { state.emailChanged = false; },
    passwordResetDone(state, {payload}) {
      state.passwordReset = true;
      state.loginPass = payload;
    },
    resetErrorSet(state, {payload}) { state.passwordResetError = payload; },
    resetForgotten(state) {
      state.passwordReset = false;
      state.loginEmail = '';
      state.resetPassVerifEmailSentTo = '';
      state.resetPassCodeVerifiedFor = '';
    },
    resetPassVerifCodeSet(state, {payload}) { state.resetPassVerifCode = payload; },
    resetPassEmailErrorSet(state, {payload}) { state.resetPassEmailError = payload; },
    resetPassVerifCodeErrorSet(state, {payload}) { state.resetPassVerifCodeError = payload; },
    resetPassVerifEmailSentToSet(state, {payload}) { state.resetPassVerifEmailSentTo = payload; },
    resetPassCodeVerifiedForSet(state, {payload}) { state.resetPassCodeVerifiedFor = payload; },
    requestingCodeSet(state, {payload}) { state.requestingPasswordResetCode = payload; },
    verifyingCodeSet(state, {payload}) { state.verifyingCodeForPassResetAsync = payload; },
    resettingSet(state, {payload}) { state.resettingPassword = payload; },
    codeEntryCleared(state) {
      state.resetPassVerifCode = '';
      state.resetPassCodeVerifiedFor = '';
    },
    deletingAccountSet(state, {payload}) { state.deletingAccount = payload; },
    accountDeletedSet(state, {payload}) { state.accountDeleted = payload; },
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
    },
  },
});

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

export const themeActions = themeSlice.actions;
export const routeActions = routeSlice.actions;
export const uiActions = uiSlice.actions;
export const pageActions = pageSlice.actions;
export const userPagesActions = userPagesSlice.actions;
export const accountActions = accountSlice.actions;
