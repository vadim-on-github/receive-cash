import {useEffect} from 'react';
import {Provider, useSelector} from 'react-redux';
import {getAuth, onAuthStateChanged} from 'firebase/auth';
import {ThemeProvider as BootstrapThemeProvider} from 'react-bootstrap';
import Cryptos from './Cryptos';
import Header from "./Header";
import Home from "./Home";
import LoginForm from './modals/LoginForm';
import RegistrationForm from "./modals/RegistrationForm";
import UserPages from "./UserPages";
import {Footer} from "./Footer";
import {ConfirmModal} from "./modals/ConfirmModal";
import {ChangePasswordModal} from "./modals/ChangePasswordModal";
import {ResetPasswordModal} from "./modals/ResetPasswordModal";
import {ChangeEmailModal} from "./modals/ChangeEmailModal";
import {DeleteAccountModal} from "./modals/DeleteAccountModal";
import SavePageModal from "./modals/SavePageModal";
import {Privacy} from "./Privacy";
import {About} from "./About";
import {store} from '../state/store';
import {loadTheme} from '../state/theme';
import {authStateChangedHandler} from '../state/auth';
import {listenToPageData, stopListeningToPageData} from '../state/cryptos';

function App({body}) {
  return (
    <Provider store={store}>
      <AppContent body={body}/>
    </Provider>
  );
}

function AppContent({body}) {
  const theme = useSelector((state) => state.theme.theme);
  const loggedInUser = useSelector((state) => state.account.loggedInUser);

  useEffect(() => {
    loadTheme();

    onAuthStateChanged(getAuth(), authStateChangedHandler);

    const checkerIfWereAllowedToBeListeningToPageData = setInterval(() => {
      if (store.getState().page.allowedToBeListeningToPageData) {
        listenToPageData();
      } else {
        stopListeningToPageData();
      }
    }, 1000);

    return () => {
      clearInterval(checkerIfWereAllowedToBeListeningToPageData);
      stopListeningToPageData();
    };
  }, []);

  let content;
  if (body === 'cryptos') {
    content = <Cryptos/>;
  } else if (body === 'userPages' && loggedInUser !== '') {
    content = <UserPages/>;
  } else if (body === 'home') {
    content = <Home/>;
  } else if (body === 'privacy') {
    content = <Privacy/>;
  } else if (body === 'about') {
    content = <About/>;
  }

  return (
    <BootstrapThemeProvider
      breakpoints={['xxl', 'xl', 'lg', 'md', 'sm', 'xs', 'xxs', 'xxxs', 'xxxxs']}
      minBreakpoint="xxxxs"
    >
      <div className={`${theme}-theme d-flex flex-column h-100`}>
        <main className={`flex-shrink-0`}>
          <Header/>
          <LoginForm/>
          <RegistrationForm/>
          <ConfirmModal/>
          <ChangePasswordModal/>
          <ChangeEmailModal/>
          <ResetPasswordModal/>
          <DeleteAccountModal/>
          <SavePageModal/>
          {content}
        </main>
        <Footer/>
      </div>
    </BootstrapThemeProvider>
  );
}

export default App;
