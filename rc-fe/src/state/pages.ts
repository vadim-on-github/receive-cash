import {collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, setDoc, where, type WithFieldValue} from 'firebase/firestore';
import {db} from '../firebase-config';
import {store, userPagesActions, pageActions, uiActions, LOGGING} from './store';
import {saveCryptosToLocalStorage} from './cryptos';
import {getNavigate} from './navigation';
import type {FormEvent} from 'react';
import type {Crypto, UserPage} from '../types';

const {dispatch, getState} = store;

const RESERVED_PAGE_SLUGS: string[] = [
  'draft',
  'account',
  'accounts',
  'user',
  'users',
  'about',
  'story',
  'ourstory',
  'ourstories',
  'our-story',
  'our_story',
  'our-stories',
  'our_stories',
  'support',
  'help',
  'contact',
  'contacts',
  'contact-us',
  'contact_us',
  'contactus',
  'connect',
  'connectwithus',
  'connect-with-us',
  'connect_with_us',
  'cards',
  'business',
  'store',
  'shop',
  'donate',
  'donation',
  'donations',
  'settings',
  'options',
  'preferences',
  'profile',
  'pages',
  'mypages',
  'my-pages',
  'my_pages',
  'crypto',
  'cryptos',
  'cryptocurrency',
  'cryptocurrencies',
  'crypto-currency',
  'crypto_currency',
  'crypto-currencies',
  'crypto_currencies',
  'receive',
  'receive-cash',
  'receive_cash',
  'receivecash',
  'cash',
  'money',
  'coins',
  'coin',
  'rc',
  'privacy',
  'privacy-policy',
  'privacy_policy',
  'privacypolicy',
  'terms',
  'terms-and-conditions',
  'terms_and_conditions',
  'termsandconditions',
  'termsconditions',
  'terms-conditions',
  'terms_conditions',
  'credit',
  'credits',
  'careers',
  'career',
  'job',
  'jobs',
  'work',
  'hire',
  'hiring',
  'team',
  'teammembers',
  'team_members',
  'team-members',
  'teammember',
  'team_member',
  'team-member',
  'vadim',
  'haiduk',
  'vhaiduk',
  'vadimhaiduk',
  'vadimh',
  'vadim-h',
  'vadim-haiduk',
  'vadim_haiduk',
  'vadim_h',
  'vadim-h',
  'h-vadim',
  'h_vadim',
  'hvadim',
  'haidukvadim',
  'haiduk-vadim',
  'haiduk_vadim',
  'pos',
  'storefront',
  'store-front',
  'store_front',
  'possystem',
  'pos-system',
  'pos_system',
  'system',
  'status',
  'intro',
  'introduction',
  'referral',
  'referrals',
  'refer',
  'password',
  'passwords',
  'reset-password',
  'resetpassword',
  'reset_password',
  'changeemail',
  'change-email',
  'change_email',
  'delete',
  'deleteaccount',
  'delete-account',
  'delete_account',
  'signup',
  'sign-up',
  'sign_up',
  'join',
  'joinus',
  'join-us',
  'join_us',
  'login',
  'log-in',
  'log_in',
  'logout',
  'log_out',
  'log-in',
  'signin',
  'sign-in',
  'sign_in',
  'register',
  'start',
  'begin',
  'enter',
  'develop',
  'developer',
  'repo',
  'repository',
  'repos',
  'repositories',
  'share',
  'address',
  'addresses',
  'add',
  'remove',
  'delete',
  'edit',
  'rename',
  'newcrypto',
  'new-crypto',
  'new_crypto',
  'mycrypto',
  'my-crypto',
  'my_crypto',
  'mycryptos',
  'my-cryptos',
  'my_cryptos',
  'feedback',
  'issues',
  'submit-issue',
  'submitissue',
  'submit_issue',
  'feature',
  'features',
  'guide',
  'guides',
  'manual',
  'manuals',
  'instruction',
  'instructions',
  'doc',
  'docs',
  'documentation',
  'documentations',
  'report',
  'report-bug',
  'report-bugs',
  'reportbug',
  'reportbugs',
  'report_bug',
  'report_bugs'
];

/** data of a new page document written to Firestore */
type NewPageData = WithFieldValue<Omit<UserPage, 'id'>>;

export const setPages = (pages: UserPage[]) => dispatch(userPagesActions.userPagesSet(pages));

export const setNewPageTitle = (e: FormEvent<HTMLInputElement>) =>
  dispatch(userPagesActions.newPageTitleSet(e.currentTarget.value));

export const setNewPageSlug = (e: FormEvent<HTMLInputElement>) => {
  // page handles are stored all-lowercase so that urls can resolve
  // case-insensitively (see the lowercase fallback in listenToPageData)
  dispatch(userPagesActions.newPageSlugSet(e.currentTarget.value.toLowerCase().replace(/[^a-z0-9\-_]/g, '')));
  dispatch(userPagesActions.slugConflictSet(false));
};

export const clearNewPageFlds = () => dispatch(userPagesActions.newPageFldsCleared());

export const emptyCryptos = () => dispatch(pageActions.cryptosReplaced([]));

export async function getUserPages() {
  //go thru all pages and see if any have this uid as the owner
  const q = query(
    collection(db, 'pages'),
    where('owner', '==', getState().account.loggedInUser),
    orderBy('creationEpoch', 'asc')
  );
  dispatch(userPagesActions.userPagesLoadingSet(true));
  const pages = await getDocs(q);
  const userPages: UserPage[] = pages.docs.map(page => {
    return {
      ...page.data(),
      id: page.id
    } as UserPage;
  });
  const localCryptos = window.localStorage.getItem('cryptos');
  if (localCryptos) {
    userPages.push({
      id: 'draft',
      draft: true,
      cryptos: JSON.parse(localCryptos) as Crypto[]
    });
  }
  if (LOGGING) console.log(userPages);
  dispatch(userPagesActions.userPagesSet(userPages));
  dispatch(userPagesActions.userPagesLoadingSet(false));
}

export async function newUserPageSlugIsValid(slug: string) {
  //single-doc read instead of a whole-collection scan - the security rules
  //deny listing pages to anyone, while single page documents are public
  const pageDoc = await getDoc(doc(db, 'pages', slug));
  const pageSlugAlreadyExists = pageDoc.exists();
  let pageSlugIsReserved = false;
  if (RESERVED_PAGE_SLUGS.includes(slug)) {
    pageSlugIsReserved = true;
  }
  return !(pageSlugAlreadyExists || pageSlugIsReserved);
}

export async function createUserPage(cryptos?: Crypto[]) {
  const slugIsValid = await newUserPageSlugIsValid(getState().userPages.newPageSlug);

  dispatch(userPagesActions.slugConflictSet(!slugIsValid));

  const {newPageTitle, newPageSlug} = getState().userPages;
  const {loggedInUser} = getState().account;
  if (
    newPageTitle === '' ||
    newPageSlug === '' ||
    !slugIsValid
  ) {
    dispatch(userPagesActions.pageSavingSet(false));
    return false;
  }

  dispatch(userPagesActions.slugConflictSet(false));

  const data: NewPageData = {
    title: newPageTitle,
    owner: loggedInUser,
    creationEpoch: Date.now(),
    updateEpoch: Date.now(),
  };
  if (cryptos) data.cryptos = cryptos;
  if (LOGGING) console.log(data);
  await setDoc(doc(db, 'pages', getState().userPages.newPageSlug), data);
  dispatch(userPagesActions.newPageFldsCleared());
  return true;
}

export async function deleteUserPage(id: string, uid: string) {
  dispatch(userPagesActions.userPageBeingDeletedSet(id));
  if (LOGGING) console.log(`deleting page ${id} by ${uid}`);
  await deleteDoc(doc(db, `pages/${id}`));
  await getUserPages();
  dispatch(userPagesActions.userPageBeingDeletedSet(null));
}

export function deleteDraftPage() {
  dispatch(userPagesActions.draftPageRemoved());
  saveCryptosToLocalStorage([]);
}

export async function saveNewEmptyPage() {
  dispatch(userPagesActions.pageSavingSet(true));
  await createUserPage();
  dispatch(userPagesActions.pageSavingSet(false));
  await getUserPages();
}

export async function saveOpenedDraftPage() {
  // in the class version the slug was read before any state update was
  // flushed, so it still held the slug that was just typed - keep that behavior
  const {newPageSlug: typedPageSlug} = getState().userPages;
  const cryptos = JSON.parse(window.localStorage.getItem('cryptos') ?? 'null') as Crypto[] | null;
  if (cryptos) {
    dispatch(userPagesActions.pageSavingSet(true));
    const pageCreated = await createUserPage(cryptos);
    if (!pageCreated) {
      console.error('Error saving local cryptos');
      if (getState().account.loggedInUser !== '') {
        getNavigate()('/draft');
      }
      return false;
    }

    dispatch(userPagesActions.newPageFldsCleared());
    dispatch(userPagesActions.pageSavingSet(false));
    dispatch(uiActions.savePageModalSet(false));

    getNavigate()('/' + typedPageSlug, {replace: true});

    window.localStorage.removeItem('cryptos');
    return true;
  } else {
    if (LOGGING) console.log('No local cryptos to save');
    return false;
  }
}
