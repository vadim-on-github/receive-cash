import type {ReactNode} from 'react';

//region Theme & routing

export type Theme = 'light' | 'dark';

/** which screen the router is showing (App renders content based on it) */
export type AppBody = 'home' | 'cryptos' | 'userPages' | 'privacy' | 'about';

//endregion

//region Crypto & user pages

/** a single crypto receiving address entry on a page */
export interface Crypto {
  id: string;
  name: string;
  symbol: string;
  address: string;
  /** CoinGecko image URL (may be absent for some cryptos) */
  logo?: string;
  /** small version of the logo used in lists/modals */
  icon?: string;
}

/** crypto search result from api.coingecko.com (AddCryptoForm) */
export interface CoinSearchResult {
  symbol: string;
  name: string;
  large?: string;
  thumb?: string;
}

/** a page document as stored in the Firestore `pages` collection */
export interface PageDocument {
  title: string;
  owner: string;
  creationEpoch?: number;
  updateEpoch?: number;
  cryptos?: Crypto[];
}

/** a user page as stored in the Firestore `pages` collection, plus its doc id */
export interface UserPage {
  id: string;
  /** drafts only carry the fields they have been given so far */
  title?: string;
  owner?: string;
  creationEpoch?: number;
  updateEpoch?: number;
  cryptos?: Crypto[];
  draft?: boolean;
}

/** fields a page is edited with (UserPage save) */
export interface SavePageFields {
  title: string;
  newSlug?: string;
}

/** result of saving an edited page - used to show the "link already exists" error */
export interface PageLinkError {
  slug: string;
  text: string;
  pageIdBeingSaved?: string | null;
}

//endregion

//region Auth & sharing

/** social identity providers the app can authenticate with */
export type SocialProvider = 'Facebook' | 'Twitter' | 'Google' | 'GitHub';

/** how the login/registration modal is being used */
export type AuthMethod = 'login' | 'register';

/** every network SocialIcon & the share buttons know how to render */
export type SocialNetwork = 'Google' | 'Facebook' | 'Twitter' | 'GitHub' | 'LinkedIn' | 'Telegram' | 'WhatsApp';

//endregion

//region Backend (rc-be PHP) endpoint responses

/** login.php */
export interface LoginResponse {
  registered?: boolean;
  password_set?: boolean;
  pass_correct?: boolean;
  /** the account's random uid - unrelated to the email address */
  uid?: string;
  /** Firebase custom token to exchange for a session */
  token?: string;
  /** md5 email key of an account whose Firestore data still sits under it;
   * present until the client completes the one-time migration and confirms it */
  legacy_uid?: string;
  /** Firebase custom token for legacy_uid, used by the migration only */
  legacy_token?: string;
}

/** 429 throttle response (login lockout / per-IP backstop) */
export interface ThrottleResponse {
  error: string;
  /** absolute ISO timestamp when the throttle lifts; the client counts down from it */
  retryAt: string;
}

/** create_custom_token.php */
export interface CustomTokenResponse {
  pass_correct?: boolean;
  token?: string;
}

/** change_password.php */
export interface ChangePasswordResponse {
  changed?: boolean;
  /** a fresh Firebase custom token, minted after the session revocation the change performs - the client signs in again with it to keep its own session */
  token?: string;
  error?: string;
}

/** change_email.php phase 1 (request mode: email the confirmation code to the NEW address) */
export interface ChangeEmailRequestResponse {
  change_code_sent?: boolean;
  /** the generic send-failure message when the email itself failed (the real error is logged server-side only) */
  email_error?: string;
  error?: string;
  curr_email_error?: string;
  new_email_error?: string;
  password_error?: string;
}

/** change_email.php phase 2 (confirm mode: verify the code, perform the switch) */
export interface ChangeEmailResponse {
  changed?: boolean;
  error?: string;
  verif_error?: string;
  curr_email_error?: string;
  new_email_error?: string;
  password_error?: string;
}

/** request_password_reset_code.php - neutral: identical for registered and unknown addresses */
export interface ResetCodeRequestResponse {
  requested?: boolean;
}

/** verify_password_reset_code.php - neutral: unknown addresses answer like wrong codes */
export interface VerifyResetCodeResponse {
  verif_code_correct?: boolean;
}

/** reset_password.php - neutral: unknown addresses answer like wrong codes */
export interface ResetPasswordResponse {
  verif_code_correct?: boolean;
  password_reset?: boolean;
}

/** send_new_user_email_verif_code.php */
export interface SendNewUserVerifCodeResponse {
  registered?: boolean;
  /** the one deliberate enumeration residual: says the address is registered and has a password, so the form can offer a login */
  password_set?: boolean;
  email_sent?: boolean;
  email_error?: string;
}

/** verifyUser.php - neutral: unknown addresses answer like wrong codes */
export interface VerifyUserResponse {
  verified?: boolean;
  verif_error?: string;
}

/** set_new_user_password.php */
export interface SetNewUserPassResponse {
  verified?: boolean;
  password_set?: boolean;
  uid?: string;
  /** Firebase custom token to sign the freshly created user in */
  firebase_token?: string;
  /** Firebase custom token (used by setNewUserPass) */
  token?: string;
  verif_error?: string;
  email_error?: string;
}

/** delete_new_account.php - neutral: unknown addresses answer like cancelled registrations */
export interface DeleteNewAccountResponse {
  deleted?: boolean;
  error?: string;
}

/** delete_account.php */
export interface DeleteAccountResponse {
  deleted?: boolean;
  user_not_found?: boolean;
  error?: string;
}

/** confirm_password.php */
export interface ConfirmPasswordResponse {
  pass_correct?: boolean;
}

//endregion

//region Shared component prop shapes

/** an image variant rendered by Jumbotron for a particular viewport */
export interface JumbotronImage {
  src: string;
  alt?: string;
}

/** the narrowest-viewport variant additionally reserves vertical space via a height/width percentage */
export interface JumbotronNarrowestImage extends JumbotronImage {
  hwPercent: number;
}

export interface JumbotronProps {
  id: string;
  theme: Theme;
  title: ReactNode;
  description: string;
  actions?: ReactNode;
  img?: JumbotronImage;
  imgForNarrowerVP?: JumbotronImage;
  imgForNarrowestVP?: JumbotronNarrowestImage;
}

//endregion
