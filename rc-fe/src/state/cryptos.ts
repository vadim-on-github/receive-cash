import {doc, getDoc, onSnapshot, updateDoc, type Unsubscribe} from 'firebase/firestore';
import {db} from '../firebase-config';
import {store, pageActions, LOGGING} from './store';
import {getNavigate} from './navigation';
import type {Crypto, PageDocument} from '../types';

const {dispatch, getState} = store;

// handle of the active Firestore listener - a resource, not app state
let listenToPageDataSnapshot: Unsubscribe | null = null;

export const allowPageDataListening = () => dispatch(pageActions.listenerStateSet(true));

export const disallowPageDataListening = () => dispatch(pageActions.listenerStateSet(false));

export const clearNewCryptoNameError = () => dispatch(pageActions.newCryptoNameErrorSet(''));

export function listenToPageData() {
  if (listenToPageDataSnapshot !== null) return;
  const {pageSlug} = getState().route;
  // cryptos routes always carry a slug - without one there is no page to listen to
  if (!pageSlug) return;

  dispatch(pageActions.pageLoadStarted());
  if (LOGGING) console.log('starting to listen to page ' + pageSlug);
  const page = doc(db, `pages/${pageSlug}`);
  if (LOGGING) console.log('page doc reference:');
  if (LOGGING) console.log(page);

  listenToPageDataSnapshot = onSnapshot(doc(db, `pages/${pageSlug}`), (snapshot) => {
    if (LOGGING) console.log('snapshot received:');
    if (LOGGING) console.log(snapshot);
    const pageData = snapshot.data() as PageDocument | undefined;
    if (pageData) {
      dispatch(pageActions.pageDataReceived({
        title: pageData.title,
        owner: pageData.owner,
        cryptos: pageData.cryptos ? pageData.cryptos.map((crypto) => ({...crypto})) : undefined,
      }));
    } else if (pageSlug !== pageSlug.toLowerCase()) {
      // page ids are case-sensitive in Firestore - when the url slug carries
      // uppercase letters and no such page exists, fall back to the
      // all-lowercase id so urls like /Bob resolve to /bob
      redirectToLowercasePage(pageSlug);
    } else {
      dispatch(pageActions.pageNotFound());
    }
  });

}

/** resolves a page whose url slug has uppercase letters under its all-lowercase
 * id: redirects to the lowercase url (keeping the crypto part) when such a page
 * exists, shows the usual "page not found" otherwise */
async function redirectToLowercasePage(pageSlug: string) {
  const lowercaseSlug = pageSlug.toLowerCase();
  if (LOGGING) console.log('no page ' + pageSlug + ', trying ' + lowercaseSlug);
  const lowercaseDoc = await getDoc(doc(db, `pages/${lowercaseSlug}`));
  // the user may have navigated elsewhere while the lookup was in flight
  if (getState().route.pageSlug !== pageSlug) return;
  if (lowercaseDoc.exists()) {
    // drop the listener on the missing doc so the next listening tick attaches
    // to the lowercase page, then canonicalize the url
    stopListeningToPageData();
    const {requestedCrypto} = getState().route;
    getNavigate()('/' + lowercaseSlug + (requestedCrypto ? '/' + requestedCrypto : ''), {replace: true});
  } else {
    dispatch(pageActions.pageNotFound());
  }
}

export function stopListeningToPageData() {
  if (listenToPageDataSnapshot !== null) {
    listenToPageDataSnapshot();
    listenToPageDataSnapshot = null;
    if (LOGGING) console.log('stopped listening');
    dispatch(pageActions.pageLoadFinished());
  }
}

export function loadLocalCryptos() {
  const cryptos = JSON.parse(window.localStorage.getItem('cryptos') ?? 'null') as Crypto[] | null;
  dispatch(pageActions.localCryptosLoadFinished(cryptos ? cryptos.map((crypto) => ({...crypto})) : []));
}

// clones the cryptos so state always holds fresh object copies
const copyCryptos = (cryptos: Crypto[]) => cryptos.map((crypto) => ({...crypto}));

const getCryptosWithoutRefs = (cryptos: Crypto[]) =>
  cryptos.map(({id, name, symbol, logo, icon, address}) => ({id, name, symbol, logo, icon, address}));

export function saveCryptosToState(cryptos: Crypto[]) {
  dispatch(pageActions.cryptosReplaced(copyCryptos(cryptos)));
}

export function saveCryptosToLocalStorage(cryptos: Crypto[]) {
  if (cryptos.length) {
    window.localStorage.setItem('cryptos', JSON.stringify(getCryptosWithoutRefs(cryptos)));
  } else {
    window.localStorage.removeItem('cryptos');
  }
}

export async function addCrypto(crypto: Crypto): Promise<boolean | undefined> {
  const cryptos = [...getState().page.cryptos];
  let isUnique = true;
  cryptos.forEach((c) => {
    if (c.symbol === crypto.symbol) {
      isUnique = false;
    }
  });
  if (!isUnique) {
    dispatch(pageActions.newCryptoNameErrorSet('The page already has this crypto'));
    return false;
  }
  cryptos.push(crypto);
  saveCryptosToState(cryptos);
  const {loggedInUser} = getState().account;
  const {cryptosOwner} = getState().page;
  const {pageSlug: routePageSlug} = getState().route;
  if (
    loggedInUser !== '' &&
    loggedInUser === cryptosOwner &&
    routePageSlug !== 'draft'
  ) {
    dispatch(pageActions.cryptoAddStarted(crypto.id));
    await updateDoc(doc(db, `pages/${routePageSlug}`), {
      cryptos: getCryptosWithoutRefs(cryptos),
      updateEpoch: Date.now(),
    });
    dispatch(pageActions.cryptoAddFinished());
    if (LOGGING) console.log(Date.now());
  } else {
    window.localStorage.setItem('cryptos', JSON.stringify(getCryptosWithoutRefs(cryptos)));
  }
}

/** fields Crypto needs to save an edited receiving address */
export type UpdateCryptoData = Pick<Crypto, 'id' | 'name' | 'logo' | 'address'>;

export async function updateCrypto(crypto: UpdateCryptoData) {
  // state is frozen by Redux - build a new element instead of mutating
  const newCryptos = getState().page.cryptos.map((elem) =>
    elem.id === crypto.id ? {...elem, address: crypto.address} : elem
  );
  saveCryptosToState(newCryptos);

  const {loggedInUser} = getState().account;
  const {cryptosOwner} = getState().page;
  const {pageSlug: routePageSlug} = getState().route;
  if (loggedInUser !== '' && routePageSlug && routePageSlug !== 'draft' && loggedInUser === cryptosOwner) {
    await updateDoc(doc(db, `pages/${routePageSlug}`), {
      cryptos: getCryptosWithoutRefs(newCryptos),
      updateEpoch: Date.now(),
    });
  } else {
    saveCryptosToLocalStorage(newCryptos);
  }
}

export async function deleteCrypto(crypto: Pick<Crypto, 'id'>) {
  const cryptos = [...getState().page.cryptos];
  const newCryptos: Crypto[] = [];
  cryptos.forEach((elem) => {
    if (elem.id !== crypto.id) {
      newCryptos.push(elem);
    }
  });
  saveCryptosToState(newCryptos);

  const {loggedInUser} = getState().account;
  const {cryptosOwner} = getState().page;
  const {pageSlug: routePageSlug} = getState().route;
  if (routePageSlug !== 'draft' && loggedInUser !== '' && loggedInUser === cryptosOwner) {
    dispatch(pageActions.pageLoadStarted());
    await updateDoc(doc(db, `pages/${routePageSlug}`), {
      cryptos: getCryptosWithoutRefs(newCryptos),
      updateEpoch: Date.now(),
    });
  } else {
    saveCryptosToLocalStorage(newCryptos);
  }
  getNavigate()(`/${routePageSlug}`, {replace: true});
}

export async function saveCryptos(cryptos: Crypto[]) {
  dispatch(pageActions.cryptosReplaced(cryptos));
  dispatch(pageActions.cryptosSavingSet(true));
  const {loggedInUser} = getState().account;
  const {cryptosOwner} = getState().page;
  const {pageSlug: routePageSlug} = getState().route;
  if (loggedInUser !== '' && loggedInUser === cryptosOwner && routePageSlug !== 'draft') {
    dispatch(pageActions.pageLoadStarted());
    await updateDoc(doc(db, `pages/${routePageSlug}`), {
      cryptos: getCryptosWithoutRefs(cryptos),
      updateEpoch: Date.now(),
    });
  } else {
    saveCryptosToLocalStorage(cryptos);
  }
  dispatch(pageActions.cryptosSavingSet(false));
}
