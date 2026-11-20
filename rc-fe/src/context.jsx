import {createContext, useContext} from "react";

// Theme: {theme, setTheme}
export const ThemeContext = createContext(null);

// Session: {loggedInUser, loginProvider, loggedIn, logOut, openLoginForm,
//           openRegForm, openChangePasswordModal, openChangeEmailModal,
//           openDeleteAccountModal}
export const SessionContext = createContext(null);

// Page: {body, pageSlug, requestedCrypto, navigate, logging, userPageTitle,
//        cryptosLoading, userPagesLoading, loggedInUserIsOwner, cryptos,
//        addCrypto, updateCrypto, deleteCrypto, saveCryptos, savingCryptos,
//        sortingAllowed, cryptoBeingAddedAsync, newCryptoNameError,
//        clearNewCryptoNameError, allowPageDataListening,
//        disallowPageDataListening, loadLocalCryptos, localCryptosLoaded,
//        clearNewPageFlds, setSavePageIntent, openSavePageModal}
export const PageContext = createContext(null);

export const useTheme = () => useContext(ThemeContext);
export const useSession = () => useContext(SessionContext);
export const usePage = () => useContext(PageContext);
