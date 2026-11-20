import {doc, onSnapshot, updateDoc} from 'firebase/firestore';
import {db} from '../firebase-config';
import {store, pageActions, LOGGING} from './store';
import {getNavigate} from './navigation';

const {dispatch, getState} = store;

// handle of the active Firestore listener - a resource, not app state
let listenToPageDataSnapshot = null;

export const allowPageDataListening = () => dispatch(pageActions.listenerStateSet(true));

export const disallowPageDataListening = () => dispatch(pageActions.listenerStateSet(false));

export const clearNewCryptoNameError = () => dispatch(pageActions.newCryptoNameErrorSet(''));

export function listenToPageData() {
  if (listenToPageDataSnapshot !== null) return;
  const {pageSlug} = getState().route;

  dispatch(pageActions.pageLoadStarted());
  if (LOGGING) console.log('starting to listen to page ' + pageSlug);
  const page = doc(db, `pages/${pageSlug}`);
  if (LOGGING) console.log('page doc reference:');
  if (LOGGING) console.log(page);

  listenToPageDataSnapshot = onSnapshot(doc(db, `pages/${pageSlug}`), (snapshot) => {
    if (LOGGING) console.log('snapshot received:');
    if (LOGGING) console.log(snapshot);
    const pageData = snapshot.data();
    if (pageData) {
      dispatch(pageActions.pageDataReceived({
        title: pageData.title,
        owner: pageData.owner,
        cryptos: pageData.cryptos ? pageData.cryptos.map((crypto) => ({...crypto})) : undefined,
      }));
    } else {
      dispatch(pageActions.pageNotFound());
    }
  });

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
  const cryptos = JSON.parse(window.localStorage.getItem('cryptos'));
  dispatch(pageActions.localCryptosLoadFinished(cryptos ? cryptos.map((crypto) => ({...crypto})) : []));
}

// clones the cryptos so state always holds fresh object copies
const copyCryptos = (cryptos) => cryptos.map((crypto) => ({...crypto}));

const getCryptosWithoutRefs = (cryptos) =>
  cryptos.map(({id, name, symbol, logo, icon, address}) => ({id, name, symbol, logo, icon, address}));

export function saveCryptosToState(cryptos) {
  dispatch(pageActions.cryptosReplaced(copyCryptos(cryptos)));
}

export function saveCryptosToLocalStorage(cryptos) {
  if (cryptos.length) {
    window.localStorage.setItem('cryptos', JSON.stringify(getCryptosWithoutRefs(cryptos)));
  } else {
    window.localStorage.removeItem('cryptos');
  }
}

export async function addCrypto(crypto) {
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

export async function updateCrypto(crypto) {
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

export async function deleteCrypto(crypto) {
  const cryptos = [...getState().page.cryptos];
  const newCryptos = [];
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

export async function saveCryptos(cryptos) {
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
