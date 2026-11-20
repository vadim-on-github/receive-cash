import {useLayoutEffect} from "react";
import {BrowserRouter, Route, Routes, useLocation, useNavigate, useParams} from "react-router-dom";
import App from "./App";
import {store, routeActions, pageActions, uiActions, accountActions, userPagesActions} from '../state/store';
import {setNavigate} from '../state/navigation';
import type {AppBody} from '../types';

function AppWrapper({body}: { body: AppBody }) {
  const params = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // keep the store's route mirror and navigate service in sync so actions
  // (the page-data listener, crypto CRUD) can read the current route;
  // layout effect so the sync lands before the first paint of the new route.
  // When the router lands on a different page (not just a crypto modal URL),
  // reset that page's view state and close modals - the old data is invalid
  // until the new snapshot/listener arrives, and modals never survive
  // navigation (matches the original remount behavior).
  useLayoutEffect(() => {
    const {pageSlug: prevPageSlug, body: prevBody} = store.getState().route;
    if (prevBody !== body || prevPageSlug !== params.pageSlug) {
      store.dispatch(pageActions.pageViewReset());
      store.dispatch(uiActions.uiVolatileReset());
      store.dispatch(accountActions.accountTransientReset());
      store.dispatch(userPagesActions.userPagesVolatileReset());
    }
    store.dispatch(routeActions.routeSet({
      body,
      pageSlug: params.pageSlug,
      requestedCrypto: params.cryptoSymbol,
    }));
    setNavigate(navigate);
  }, [body, params.pageSlug, params.cryptoSymbol, navigate, location.pathname]);

  return <App body={body}/>;
}

const Router = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route index path={"/"}
               element={<AppWrapper body='home'/>}/>
        <Route path={"/:pageSlug"}
               element={<AppWrapper body='cryptos'/>}/>
        <Route path={"/:pageSlug/:cryptoSymbol"}
               element={<AppWrapper body='cryptos'/>}/>
        <Route path={"/user/pages"}
               element={<AppWrapper body='userPages'/>}/>
        <Route path={"/privacy"}
               element={<AppWrapper body='privacy'/>}/>
        <Route path={"/about"}
               element={<AppWrapper body='about'/>}/>
      </Routes>
    </BrowserRouter>
  );
}

export default Router;
