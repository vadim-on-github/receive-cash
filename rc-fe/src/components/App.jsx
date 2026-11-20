import React, {useEffect, useRef, useState} from 'react';
import Cryptos from './Cryptos';
import Header from "./Header";
import Home from "./Home";
import {db} from '../firebase-config';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import LoginForm from './modals/LoginForm';
import {
  deleteUser,
  FacebookAuthProvider,
  getAuth,
  GithubAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithCustomToken,
  signInWithPopup,
  signOut,
  TwitterAuthProvider
} from "firebase/auth";
import RegistrationForm from "./modals/RegistrationForm";
import UserPages from "./UserPages";
import axios from "axios";
import {ThemeProvider} from "react-bootstrap";
import {Footer} from "./Footer";
import {ConfirmModal} from "./modals/ConfirmModal";
import {ChangePasswordModal} from "./modals/ChangePasswordModal";
import {ResetPasswordModal} from "./modals/ResetPasswordModal";
import {ChangeEmailModal} from "./modals/ChangeEmailModal";
import {DeleteAccountModal} from "./modals/DeleteAccountModal";
import SavePageModal from "./modals/SavePageModal";
import {getSystemTheme} from "./Theme";
import {Privacy} from "./Privacy";
import {About} from "./About";

function App(props) {
  // mirror the props so async flows always read the latest values (same as class `this.props`)
  const propsRef = useRef(props);
  propsRef.current = props;

  //<editor-fold desc="State">
  const [state, setStateRaw] = useState({
    logging: true,
    theme: 'light',
    userPageTitle: '',
    cryptos: [],
    cryptosLoading: false,
    cryptosOwner: '',
    loggedInUser: '',       //this can only be a user that we already have in the database (user is registered)...
    loginProvider: '',   //...and this
    watchingAuthState: false,
    userDataInitFetched: false,
    pageDataInitFetched: false,
    loginFormOpened: false,
    regFormOpened: false,
    resetPasswordFormOpened: false,
    registeringNewUser: false,
    allowedToBeListeningToPageData: false,
    userPages: [],
    userPagesLoading: false,
    slugBeingSavedAlreadyExists: false,
    newPageTitle: '',
    newPageSlug: '',
    savingPage: false,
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
    loginEmail: '',
    loginPass: '',
    loginEmailError: '',
    loginPassError: '',
    loggingInAsync: false,
    confirmModalShown: false,
    confirmModalText: '',
    confirmModalAction: null,
    cryptoBeingAddedAsync: null,
    authenticatingSocialUserAsync: null,
    registeringUser: false,
    savePageIntent: false,
    newCryptoNameError: '',
    newCryptoAddressError: '',
    changePasswordModalShown: false,
    changePasswordError: '',
    passwordChanging: false,
    changeEmailModalShown: false,
    changeEmailError: '',
    changeEmailCurrEmailError: '',
    changeEmailNewEmailError: '',
    changeEmailPasswordError: '',
    changingEmail: false,
    passwordChanged: false,
    emailChanged: false,
    passwordReset: false,
    resetPassPasswordError: '',
    resetPassEmailError: '',
    resetPassVerifCode: '',
    resetPassVerifCodeError: '',
    resetPassVerifEmailSentTo: '',
    resetPassCodeVerifiedFor: '',
    requestingPasswordResetCode: false,
    verifyingCodeForPassResetAsync: false,
    passwordResetError: '',
    resettingPassword: false,
    deleteAccountModalShown: false,
    deletingAccount: false,
    accountDeleted: false,
    savingCryptos: false,
    savePageModalOpened: false,
    localCryptosLoaded: false,
    userPageBeingDeleted: null
  });
  const stateRef = useRef(state); // live mirror of the state, kept up to date by setState below

  // class-style setState: merges a partial state object and supports an "after commit" callback
  const callbackQueueRef = useRef([]);
  const setState = (partial, callback) => {
    const update = typeof partial === 'function' ? partial(stateRef.current) : partial;
    stateRef.current = {...stateRef.current, ...update};
    setStateRaw(stateRef.current);
    if (callback) callbackQueueRef.current.push(callback);
  }
  // run queued setState callbacks after the re-render commits (same as class setState callbacks)
  useEffect(() => {
    const callbackQueue = callbackQueueRef.current;
    while (callbackQueue.length) {
      callbackQueue.shift()();
    }
  });

  const listenToPageDataSnapshot = useRef(null);
  const resetPassCodeVerifiedTimeoutID = useRef(0);

  useEffect(() => {
    loadTheme()

    if (!stateRef.current.watchingAuthState) {
      onAuthStateChanged(getAuth(), authStateChangedHandler)
      setState({watchingAuthState: true});
    }

    const checkerIfWereAllowedToBeListeningToPageData = setInterval(() => {
      if (stateRef.current.allowedToBeListeningToPageData) {
        listenToPageData()
      } else {
        stopListeningToPageData()
      }
    }, 1000);

    return () => {
      clearInterval(checkerIfWereAllowedToBeListeningToPageData);
      stopListeningToPageData()
    };
  }, []);

  //<editor-fold desc="Theme">
  const setTheme = (variant) => {
    window.localStorage.setItem("theme", variant);
    setState({theme: variant});
  }
  const loadTheme = () => {
    const localTheme = window.localStorage.getItem("theme");
    if (localTheme) {
      setState({theme: localTheme});
    } else {
      setState({theme: getSystemTheme()})
    }
  }

  //</editor-fold>

  //<editor-fold desc="Pages">
  const getUserPages = async () => {
    //go thru all pages and see if any have this uid as the owner
    const q = query(
      collection(db, 'pages'),
      where("owner", '==', stateRef.current.loggedInUser),
      orderBy("creationEpoch", "asc")
    );
    await setState({userPagesLoading: true})
    const pages = await getDocs(q);
    const userPages = pages.docs.map(page => {
      return {
        ...page.data(),
        id: page.id
      }
    });
    const localCryptos = window.localStorage.getItem('cryptos');
    if (localCryptos) {
      userPages.push({
        id: 'draft',
        draft: true,
        cryptos: JSON.parse(localCryptos)
      })
    }
    if (stateRef.current.logging) console.log(userPages);
    setState({userPages, userPagesLoading: false})
  }
  const newUserPageSlugIsValid = async (slug) => {
    const pages = await getDocs(collection(db, `pages`));
    const reservedPageSlugs = [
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
      "receivecash",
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
    ]
    let pageSlugAlreadyExists = false;
    let pageSlugIsReserved = false;
    pages.forEach(page => {
      if (slug === page.id) {
        pageSlugAlreadyExists = true;
      }
    });
    if (reservedPageSlugs.includes(slug)) {
      pageSlugIsReserved = true;
    }
    return !(pageSlugAlreadyExists || pageSlugIsReserved);
  }
  const createUserPage = async (cryptos) => {
    const slugIsValid = await newUserPageSlugIsValid(stateRef.current.newPageSlug);

    setState({slugBeingSavedAlreadyExists: !slugIsValid})

    if (
      stateRef.current.newPageTitle === '' ||
      stateRef.current.newPageSlug === '' ||
      !slugIsValid
    ) {
      setState({savingPage: false})
      return false
    }

    setState({slugBeingSavedAlreadyExists: false})

    const data = {
      title: stateRef.current.newPageTitle,
      owner: stateRef.current.loggedInUser,
      creationEpoch: Date.now(),
      updateEpoch: Date.now(),
    }
    if (cryptos) data.cryptos = cryptos;
    if (stateRef.current.logging) console.log(data);
    await setDoc(doc(db, `pages`, stateRef.current.newPageSlug), data);
    setState({
      newPageTitle: '',
      newPageSlug: ''
    })
    return true;
  }
  const deleteUserPage = async (id, uid) => {
    setState({userPageBeingDeleted: id})
    if (stateRef.current.logging) console.log(`deleting page ${id} by ${uid}`)
    await deleteDoc(doc(db, `pages/${id}`));
    await getUserPages();
    setState({userPageBeingDeleted: null})
  }
  const deleteDraftPage = () => {
    const newSetOfPages = [];
    stateRef.current.userPages.forEach((page) => {
      if (!page.draft) {
        newSetOfPages.push(page);
      }
    })
    setState({userPages: newSetOfPages});
    saveCryptosToLocalStorage([])
  }
  const saveNewEmptyPage = async () => {
    setState({savingPage: true});
    await createUserPage();
    setState({
      savingPage: false
    });
    await getUserPages()
  }
  const saveOpenedDraftPage = async () => {
    const cryptos = JSON.parse(window.localStorage.getItem('cryptos'));
    if (cryptos) {
      const typedPageSlug = stateRef.current.newPageSlug;
      setState({savingPage: true});
      const pageCreated = await createUserPage(cryptos);
      if (!pageCreated) {
        console.error('Error saving local cryptos');
        if (stateRef.current.loggedInUser !== '') {
          propsRef.current.navigate('/draft');
        }
        return false;
      }

      await setState({
        newPageTitle: '',
        newPageSlug: '',
        savingPage: false,
        savePageModalOpened: false,

      })
      // in the class version the slug was read before the state update above was flushed,
      // so it still held the slug that was just typed - capture it the same way
      await propsRef.current.navigate('/' + typedPageSlug, {replace: true})

      window.localStorage.removeItem("cryptos");
      return true;
    } else {
      if (stateRef.current.logging) console.log('No local cryptos to save')
      return false;
    }
  }
  //</editor-fold>

  //<editor-fold desc="Users">
  const getUsers = async () => {
    return await getDocs(collection(db, 'users'));
  }
  const authenticateSocialUser = (options) => {
    const auth = getAuth()
    const provider =
      options.provider === 'Facebook' ? new FacebookAuthProvider() :
        options.provider === 'Twitter' ? new TwitterAuthProvider() :
          options.provider === 'Google' ? new GoogleAuthProvider() :
            options.provider === 'GitHub' ? new GithubAuthProvider() : null;
    if (!provider) {
      alert('Authentication provider not acquired');
      return;
    }
    setState({
      registeringNewUser: true,
      authenticatingSocialUserAsync: options.provider
    }, () => {
      signInWithPopup(auth, provider)
        .then((result) => {
          const uid = result.user.uid;

          //check if user is registered
          getUsers().then(async (users) => {
            let userIsNew = true;
            users.docs.forEach(doc => {
              if (doc.id === uid) {
                userIsNew = false;
              }
            });
            if (userIsNew) {
              if (stateRef.current.logging) console.log("Registering a new user");
              await setDoc(doc(db, `users/${uid}`), {
                loginProvider: options.provider
              })
              setState({
                socialUserRegistered: true,
              })
            } else {
              setState({
                regFormOpened: false,
                savePageModalOpened: stateRef.current.savePageIntent,
                savePageIntent: false
              })
            }
            setState({
              loggedInUser: uid,
              loginProvider: options.provider,
              loginEmail: '',
              loginPass: '',
              authenticatingSocialUserAsync: null,
              registeringNewUser: false,
              loginFormOpened: false,
              newUserEmail: '',
              newUserPass: '',
              newUserVerifCode: '',
              newUserRegistered: false,
              newUserVerified: false,
              newUserPasswordSet: false,
              newUserEmailError: '',
              newUserVerifError: '',
              regUserOfferedToLogin: false
            });
          });

          // This gives you a Facebook Access Token. You can use it to access the Facebook API.
          // const credential = FacebookAuthProvider.credentialFromResult(result);
          // const accessToken = credential.accessToken;
        })
        .catch((error) => {
          setState({
            authenticatingSocialUserAsync: null,
            registeringNewUser: false,
          })
          const errorMessage = error.message;
          console.error(errorMessage)
        });
    });
  }
  const loginHandler = (uid, inBackground = false) => {
    //check if user is registered
    getUsers().then(users => {
      let userFound = false,
        userData;
      users.forEach(user => {
        if (user.id === uid) {
          userFound = true;
          userData = user.data();
          closeLoginForm();
        }
      });
      if (userFound) {
        setState({
          loggedInUser: uid,
          loginProvider: userData.loginProvider,
          loginEmail: '',
          loginPass: '',
          newUserEmail: '',
          newUserPass: ''
        });
      } else {
        if (!stateRef.current.registeringNewUser && !inBackground) {
          logOut().then(() => alert('User not found'));
        }
      }
      setState({authenticatingSocialUserAsync: null})
    });
  }
  const authStateChangedHandler = user => {
    if (user) {
      const uid = user.uid;
      if (!stateRef.current.registeringNewUser) {
        loginHandler(uid, true);
      }
    }
  }
  const logOut = () => {
    return new Promise(function (resolve) {
      const signOutAsyncFunc = async function () {
        await signOut(getAuth())
      };
      signOutAsyncFunc().then(() => {
        const newState = {
          loggedInUser: '',
          loginProvider: '',
          userPages: []
        };
        if (window.location.pathname.match(/\/user\/pages/)) {
          propsRef.current.navigate('/', {replace: true});
          newState.cryptos = [];
        }
        setState(newState, resolve);
      });
    });
  }
  const validateEmail = (email) => {
    return String(email)
      .toLowerCase()
      .match(
        /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
      );
  }
  const sendNewUserEmailVerifCode = async () => {
    setState({registeringUser: true})
    if (stateRef.current.logging) console.log(stateRef.current.newUserEmail);

    const send = () => {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/send_new_user_email_verif_code.php',
          method: 'post',
          withCredentials: false,
          data: {
            email: stateRef.current.newUserEmail
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    };
    if (!validateEmail(stateRef.current.newUserEmail.trim())) {
      setState({newUserEmailError: "Invalid email address"});
      setState({registeringUser: false})
      return;
    }

    const request = await send();

    if (request.registered) {
      setState({newUserRegistered: true})
    }
    if (request.password_set) {
      setState({newUserPasswordSet: true, regUserOfferedToLogin: true})
    }

    if (stateRef.current.logging) console.log(request);

    setState({registeringUser: false})
  }
  const saveNewUserPass = async () => {
    const saveNewUserPass = function () {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/set_new_user_password.php',
          method: 'post',
          withCredentials: false,
          data: {
            email: stateRef.current.newUserEmail,
            pass: stateRef.current.newUserPass
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    };

    setState({registeringUser: true})

    const savingNewUserPass = await saveNewUserPass();
    if (stateRef.current.logging) console.log(savingNewUserPass);

    if (savingNewUserPass.password_set) {
      setState({newUserPasswordSet: true})
      const uid = savingNewUserPass.uid;
      const signedInToFirebase = await signIntoFirebase(savingNewUserPass.firebase_token);
      if (signedInToFirebase) {
        await setDoc(doc(db, `users/${uid}`), {
          loginProvider: 'email and password'
        });
        setState({
          loggedInUser: uid,
          loginProvider: 'email and password'
        })
      } else {
        console.error('Error signing into Firebase');
      }
    } else {
      setState({newUserVerifError: savingNewUserPass.verif_error})
    }
    setState({registeringUser: false})
  }
  const cancelUserReg = async () => {
    if (stateRef.current.newUserRegistered && !stateRef.current.newUserPasswordSet) {
      await deleteNewAccount();
    }
    setState({
      newUserEmail: '',
      newUserPass: '',
      newUserVerifCode: '',
      newUserRegistered: false,
      newUserVerified: false,
      newUserPasswordSet: false,
      newUserEmailError: '',
      newUserVerifError: '',
      regUserOfferedToLogin: false,
      socialUserRegistered: false
    })
  }
  const signIntoFirebase = (token) => {
    return new Promise((resolve, reject) => {
      const auth = getAuth();
      signInWithCustomToken(auth, token)
        .then((userCredential) => {
          // Signed in
          const user = userCredential.user;
          if (stateRef.current.logging) console.log('logged into firebase:');
          if (stateRef.current.logging) console.log(user);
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
    })
  }
  const verifyNewUser = async () => {
    const verifyUser = function () {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/verifyUser.php',
          method: 'post',
          withCredentials: false,
          data: {
            email: stateRef.current.newUserEmail,
            verifCode: stateRef.current.newUserVerifCode
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    };

    setState({registeringUser: true})

    const userVerification = await verifyUser();
    if (stateRef.current.logging) console.log(userVerification);

    if (userVerification.verified) {
      setState({newUserVerified: true})
    } else {
      setState({newUserVerifError: userVerification.verif_error})
    }
    setState({registeringUser: false})
  }
  const setNewUserPass = async () => {
    const setPass = function () {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/set_new_user_password.php',
          method: 'post',
          withCredentials: false,
          data: {
            email: stateRef.current.newUserEmail,
            pass: stateRef.current.newUserPass
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    };

    setState({registeringUser: true})

    const settingPass = await setPass();
    if (stateRef.current.logging) console.log(settingPass);

    if (settingPass.verified) {
      setState({newUserVerified: settingPass.verified})
      const uid = settingPass.uid;

      const signedIn = await signIntoFirebase(settingPass.token);
      if (signedIn) {
        await setDoc(doc(db, `users/${uid}`), {
          loginProvider: 'email and password'
        });
        setState({
          loggedInUser: uid,
          loginProvider: 'email and password'
        }, closeRegForm)
      } else {
        console.error('Error signing in after user verification');
      }
    } else {
      setState({newUserVerifError: settingPass.verif_error})
    }
    setState({registeringUser: false})
  }

  const loginWithEmailPass = async () => {
    const login = function () {
      return new Promise(function (resolve, reject) {
        const data = {
          email: stateRef.current.loginEmail,
          pass: stateRef.current.loginPass,
        }
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/login.php',
          method: 'post',
          withCredentials: false,
          data,
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error("ERROR!");
          console.error(error);
          reject(error);
        });
      })
    };

    if (!validateEmail(stateRef.current.loginEmail)) {
      setState({
        loginEmailError: 'Invalid email address'
      })
      return false
    }

    setState({loggingInAsync: true});
    const loginResult = await login();
    if (stateRef.current.logging) console.log(loginResult);

    setState({
      loginEmailError: '',
      loginPassError: ''
    }, () => {
      if (loginResult.registered) {
        if (loginResult.password_set) {
          if (loginResult.pass_correct) {
            signIntoFirebase(loginResult.token).then(() => {
              setState({
                loggedInUser: loginResult.uid,
                loginProvider: 'email and password',
                loggingInAsync: false,
                loginEmail: '',
                loginPass: '',
                savePageModalOpened: stateRef.current.savePageIntent,
                savePageIntent: false,
                newUserEmail: '',
                newUserPass: '',
                newUserVerifCode: '',
                newUserRegistered: false,
                newUserVerified: false,
                newUserPasswordSet: false,
                newUserEmailError: '',
                newUserVerifError: '',
              });
              closeLoginForm();
            }).catch(() => {
              console.error('Sign-in error');
              setState({loggingInAsync: false})
            });
          } else {
            setState({
              loginPassError: 'Wrong password',
              loggingInAsync: false
            })
          }
        } else {
          setState({
            newUserRegistered: true,
            newUserVerified: false,
            newUserEmail: stateRef.current.loginEmail,
            newUserPass: stateRef.current.loginPass,
            loginEmail: '',
            loginPass: '',
            loggingInAsync: false
          }, () => {
            closeLoginForm();
            openRegForm();
          })
        }
      } else {
        setState({
          loginEmailError: 'This email address is not registered',
          loggingInAsync: false
        })
      }
    })
  }
  const userIsRegistered = async (uid) => {
    return await getUsers().then((users) => {
      let userIsRegistered = false;
      users.forEach((user) => {
        if (user.id === uid) {
          userIsRegistered = true;
        }
      })
      return userIsRegistered;
    });

  }
  const closeLoginForm = () => setState({
    loginFormOpened: false,
    savePageIntent: false
  });
  const openLoginForm = () => {
    setState({loginFormOpened: true});
  }
  const closeRegForm = () => {
    setState({
      regFormOpened: false,
      registeringNewUser: false,
      savePageModalOpened: stateRef.current.savePageIntent && stateRef.current.loggedInUser !== '',
      savePageIntent: false
    });
  }
  const openRegForm = () => setState({regFormOpened: true});
  const cancelNewUserVerif = () => {
    setState({
      newUserEmail: '',
      newUserPass: '',
      newUserVerified: false,
      newUserRegistered: false,
      newUserVerifError: '',
      newUserVerifCode: '',
    })
  }
  const saveNewPassword = async (currentPassword, newPassword) => {
    const saveNewPassword = function () {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/change_password.php',
          method: 'post',
          withCredentials: false,
          data: {
            uid: stateRef.current.loggedInUser,
            currPass: currentPassword,
            newPass: newPassword
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    };

    setState({passwordChanging: true})
    const saveNewPasswordResult = await saveNewPassword();
    if (stateRef.current.logging) console.log(saveNewPasswordResult);
    if (saveNewPasswordResult.changed) {
      setState({
        passwordChanged: true,
        changePasswordError: ''
      })
    } else {
      setState({
        changePasswordError: saveNewPasswordResult.mysql_error ? saveNewPasswordResult.mysql_error : 'Something went wrong :('
      })
    }
    setState({passwordChanging: false})
  }
  const saveNewEmail = async (currEmail, newEmail, password) => {
    if (!validateEmail(currEmail)) {
      setState({changeEmailCurrEmailError: 'Invalid email address'});
      return
    }
    if (!validateEmail(newEmail)) {
      setState({changeEmailNewEmailError: 'Invalid email address'});
      return
    }
    const saveNewEmail = function () {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/change_email.php',
          method: 'post',
          withCredentials: false,
          data: {
            uid: stateRef.current.loggedInUser,
            currEmail,
            newEmail,
            password
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    };

    await setState({changingEmail: true});
    const saveNewEmailResult = await saveNewEmail();

    if (saveNewEmailResult.changed) {
      const oldUid = stateRef.current.loggedInUser;

      //update user's document id in the users collection by deleting old and creating new
      await setDoc(doc(db, `users/${saveNewEmailResult.new_uid}`), {
        loginProvider: 'email and password'
      })
      await deleteDoc(doc(db, `users/${oldUid}`));

      //go thru all documents in pages collection and whichever has owner field === oldUid, change that document's owner
      const changePageOwners = () => {
        const promises = [];
        stateRef.current.userPages.filter(page => {
          return page.id !== 'draft'
        }).forEach(page => {
          promises.push(updateDoc(doc(db, `pages/${page.id}`), {owner: saveNewEmailResult.new_uid}))
        })
        return Promise.all(promises)
      }
      await changePageOwners();

      //re-login with old uid & so we could delete it in firebase (have to be recently logged in order to delete a uid)
      const auth = getAuth();
      await signOut(auth);
      await signInWithCustomToken(auth, saveNewEmailResult.tokenForOldUid)
      const user = auth.currentUser;
      await deleteUser(user);
      await signOut(auth);
      signInWithCustomToken(auth, saveNewEmailResult.token).then(() => {
        setState({
          loggedInUser: saveNewEmailResult.new_uid,
          loginProvider: 'email and password',
          emailChanged: true,
          changeEmailError: '',
          changingEmail: false
        });
      }).catch(() => {
        console.error('Sign-in error');
      });
    } else {
      setState({
        changeEmailError: saveNewEmailResult.error ? saveNewEmailResult.error : '',
        changeEmailCurrEmailError: saveNewEmailResult.curr_email_error ? saveNewEmailResult.curr_email_error : '',
        changeEmailNewEmailError: saveNewEmailResult.new_email_error ? saveNewEmailResult.new_email_error : '',
        changeEmailPasswordError: saveNewEmailResult.password_error ? saveNewEmailResult.password_error : '',
        changingEmail: false
      })
    }
  }
  const forgetPasswordWasChanged = () => {
    setState({passwordChanged: false})
  }
  const clearChangePasswordError = () => {
    setState({changePasswordError: ''})
  }
  const forgetEmailWasChanged = () => {
    setState({emailChanged: false})
  }
  const forgetPasswordWasReset = () => {
    setState({
      passwordReset: false,
      loginEmail: '',
      resetPassVerifEmailSentTo: '',
      resetPassCodeVerifiedFor: ''
    })
  }
  const clearResetPassEmailError = () => {
    setState({resetPassEmailError: ''})
  }
  const clearResetPassPasswordError = () => {
    setState({resetPassPasswordError: ''})
  }
  const clearResetPassVerifCodeError = () => {
    setState({resetPassVerifCodeError: ''})
  }
  const verifyEmailAndSendVerifCodeForPassReset = async () => {
    const requestPasswordResetCode = function () {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/request_password_reset_code.php',
          method: 'post',
          withCredentials: false,
          data: {
            email: stateRef.current.loginEmail
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    };

    setState({requestingPasswordResetCode: true})
    const passwordResetCodeRequest = await requestPasswordResetCode();
    setState({requestingPasswordResetCode: false})

    if (stateRef.current.logging) console.log(passwordResetCodeRequest);
    if (passwordResetCodeRequest.user_found) {
      if (passwordResetCodeRequest.verif_code_email_sent) {
        setState({resetPassVerifEmailSentTo: stateRef.current.loginEmail})
      } else {
        setState({resetPassEmailError: "Email not sent"})
      }
    } else {
      setState({resetPassEmailError: "Email not registered"})
    }
  }
  const verifyCodeForPasswordReset = async () => {
    const requestPasswordReset = function () {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/verify_password_reset_code.php',
          method: 'post',
          withCredentials: false,
          data: {
            email: stateRef.current.loginEmail,
            verifCode: stateRef.current.resetPassVerifCode
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    };

    setState({verifyingCodeForPassResetAsync: true})
    const passwordResetRequest = await requestPasswordReset();
    setState({verifyingCodeForPassResetAsync: false})

    if (stateRef.current.logging) console.log(passwordResetRequest);
    if (passwordResetRequest.verif_code_correct) {
      setState({
        resetPassCodeVerifiedFor: stateRef.current.loginEmail,
        resetPassVerifCodeError: ''
      })
      if (resetPassCodeVerifiedTimeoutID.current) clearTimeout(resetPassCodeVerifiedTimeoutID.current);
      resetPassCodeVerifiedTimeoutID.current = setTimeout(() => {
        resetPassCodeVerifiedTimeoutID.current = 0;
        setState({resetPassVerifCode: '', resetPassCodeVerifiedFor: ''})
      }, 300000)
      // }, 3000)
    } else {
      setState({resetPassVerifCodeError: "Code incorrect"})
    }
  }
  const resetPasswordAndLogin = async (newPass) => {
    const resetPassword = function () {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/reset_password.php',
          method: 'post',
          withCredentials: false,
          data: {
            email: stateRef.current.resetPassCodeVerifiedFor,
            verifCode: stateRef.current.resetPassVerifCode,
            newPass
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    };


    setState({resettingPassword: true})
    const passwordResetRequest = await resetPassword();
    setState({resettingPassword: false})

    if (stateRef.current.logging) console.log(passwordResetRequest);
    if (passwordResetRequest.password_reset) {
      setState({passwordReset: true, loginPass: newPass}, loginWithEmailPass)
    } else {
      setState({passwordResetError: "Password not changed"})
    }
  }
  const deleteAccount = async (password) => {
    const get_custom_token = function () {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/create_custom_token.php',
          method: 'post',
          withCredentials: false,
          data: {
            email: stateRef.current.loggedInUser,
            pass: password
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    };
    const delete_email_account = () => {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/delete_account.php',
          method: 'post',
          withCredentials: false,
          data: {
            emailHash: stateRef.current.loggedInUser,
            pass: password
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    }
    setState({deletingAccount: true})

    //delete user's pages and uid from custom users table
    if (stateRef.current.userPages.length === 0) await getUserPages();
    const batch = writeBatch(db);
    stateRef.current.userPages.filter(page => page.id !== 'draft').forEach(page => {
      batch.delete(doc(db, 'pages', page.id))
    })
    batch.delete(doc(db, 'users', stateRef.current.loggedInUser))

    //re-login so we could delete the uid in firebase (have to be recently logged in order to delete a uid)
    const auth = getAuth();
    const user = auth.currentUser;
    let userDeleted = false;
    if (stateRef.current.loginProvider === 'email and password') {
      await signOut(auth);
      const token = await get_custom_token();
      if (stateRef.current.logging) console.log(token);
      if (token.token) {
        await signInWithCustomToken(auth, token.token).then(async () => {
          await batch.commit();
          await deleteUser(user).then(async () => {
            const accountDeletion = await delete_email_account();
            if (stateRef.current.logging) console.log(accountDeletion);
            userDeleted = true;
          }).catch(err => {
            console.error('Was unable to delete user')
            console.error(err)
          });
        }).catch(err => {
          console.error('Was unable to sign into firebase')
          console.error(err);
        });
      }
    } else {
      const provider =
        stateRef.current.loginProvider === 'Facebook' ? new FacebookAuthProvider() :
          stateRef.current.loginProvider === 'Twitter' ? new TwitterAuthProvider() :
            stateRef.current.loginProvider === 'Google' ? new GoogleAuthProvider() :
              stateRef.current.loginProvider === 'GitHub' ? new GithubAuthProvider() : '';
      await reauthenticateWithPopup(user, provider).then(async () => {
        await batch.commit();
        await deleteUser(user).then(async () => {
          userDeleted = true;
        }).catch(err => {
          console.error('Was unable to delete user')
          console.error(err)
        });
      }).catch(err => {
        console.error('Was unable to reauthenticate')
        console.error(err)
      })
    }

    if (userDeleted) {
      if (window.location.pathname.match(/\/user\/pages/)) {
        propsRef.current.navigate('/', {replace: true});
      } else {
        stateRef.current.userPages.forEach(page => {
          const regex = new RegExp("/" + page.id);
          if (regex.test(window.location.pathname)) {
            propsRef.current.navigate('/', {replace: true});
          }
        })
      }
      logOut();
      setState({accountDeleted: true, socialUserRegistered: false})
    }
    setState({deletingAccount: false})
  }
  const deleteNewAccount = async () => {
    const delete_email_account = () => {
      return new Promise(function (resolve, reject) {
        axios({
          url: import.meta.env.VITE_AUTH_HOST + '/delete_new_account.php',
          method: 'post',
          withCredentials: false,
          data: {
            email: stateRef.current.newUserEmail
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }).then(function (response) {
          resolve(response.data);
        }).catch(function (error) {
          console.error(error);
          reject(error);
        });
      })
    }
    setState({registeringUser: true})
    const accountDeletion = await delete_email_account();
    if (stateRef.current.logging) console.log(accountDeletion);
    setState({registeringUser: false})
  }
  const deverifyNewAccount = async () => {
    setState({newUserVerified: false})
  }
  //</editor-fold>

  //<editor-fold desc="Cryptos">

  const listenToPageData = () => {
    if (listenToPageDataSnapshot.current === null) {
      setState({cryptosLoading: true})
      if (stateRef.current.logging) console.log('starting to listen to page ' + propsRef.current.params.pageSlug)
      const page = doc(db, `pages/${propsRef.current.params.pageSlug}`);
      if (stateRef.current.logging) console.log('page doc reference:');
      if (stateRef.current.logging) console.log(page);
      listenToPageDataSnapshot.current = onSnapshot(doc(db, `pages/${propsRef.current.params.pageSlug}`), snapshot => {
        if (stateRef.current.logging) console.log('snapshot received:')
        if (stateRef.current.logging) console.log(snapshot)
        const pageData = snapshot.data();
        let appState = {};
        if (pageData) {
          appState.userPageTitle = pageData.title
          appState.cryptosOwner = pageData.owner
          appState.cryptosLoading = false
          if (pageData.cryptos) {
            const cryptoDocs = pageData.cryptos;
            const cryptos = cryptoDocs.map((crypto) => ({...crypto}))
            appState.cryptos = getCryptosWithRefs(cryptos)
          }
        } else {
          appState.cryptos = [];
          appState.userPageTitle = 'Page not found :(';
        }
        appState.cryptosLoading = false
        setState(appState);
      });

      setState({localCryptosLoaded: false});
    }
  }
  const stopListeningToPageData = () => {
    if (listenToPageDataSnapshot.current !== null) {
      listenToPageDataSnapshot.current();
      listenToPageDataSnapshot.current = null
      if (stateRef.current.logging) console.log('stopped listening');
      setState({cryptosLoading: false})
    }
  }
  const loadLocalCryptos = () => {
    const cryptos = JSON.parse(window.localStorage.getItem('cryptos'));
    if (cryptos) {
      setState({cryptos: getCryptosWithRefs(cryptos)});
    } else {
      setState({cryptos: []});
    }
    setState({localCryptosLoaded: true});
  }
  const getCryptosWithRefs = (cryptos) => {
    if (cryptos.length) {
      return cryptos.map((crypto) => {
        crypto.ref = React.createRef();
        return crypto;
      });
    } else {
      return [];
    }
  }
  const getCryptosWithoutRefs = (cryptos) => {
    return cryptos.map(({id, name, symbol, logo, icon, address}) => {
      return {id, name, symbol, logo, icon, address};
    });
  }
  const saveCryptosToState = (cryptos) => {
    setState({cryptos: getCryptosWithRefs(cryptos)});
  }
  const saveCryptosToLocalStorage = (cryptos) => {
    if (cryptos.length) {
      window.localStorage.setItem("cryptos", JSON.stringify(getCryptosWithoutRefs(cryptos)));
    } else {
      window.localStorage.removeItem('cryptos')
    }
  }
  const addCrypto = async crypto => {
    const cryptos = [...stateRef.current.cryptos];
    let isUnique = true;
    cryptos.forEach((c) => {
      if (c.symbol === crypto.symbol) {
        isUnique = false;
      }
    })
    if (!isUnique) {
      setState({newCryptoNameError: 'The page already has this crypto'});
      return false;
    }
    cryptos.push(crypto);
    saveCryptosToState(cryptos);
    if (
      stateRef.current.loggedInUser !== '' &&
      stateRef.current.loggedInUser === stateRef.current.cryptosOwner &&
      propsRef.current.params.pageSlug !== 'draft'
    ) {
      setState({cryptoBeingAddedAsync: crypto.id}, async () => {
        await updateDoc(doc(db, `pages/${propsRef.current.params.pageSlug}`), {
          cryptos: getCryptosWithoutRefs(cryptos),
          updateEpoch: Date.now()
        });
        setState({cryptoBeingAddedAsync: null});
        if (stateRef.current.logging) console.log(Date.now())
      })
    } else {
      window.localStorage.setItem("cryptos", JSON.stringify(getCryptosWithoutRefs(cryptos)));
    }
  };
  const updateCrypto = async crypto => {
    const cryptos = [...stateRef.current.cryptos],
      newCryptos = [];
    cryptos.forEach((elem) => {
      if (elem.id === crypto.id) {
        elem.address = crypto.address;
      }
      newCryptos.push(elem)
    })
    saveCryptosToState(newCryptos);

    if (stateRef.current.loggedInUser !== '' && propsRef.current.params.pageSlug && propsRef.current.params.pageSlug !== 'draft' && stateRef.current.loggedInUser === stateRef.current.cryptosOwner) {
      await updateDoc(doc(db, `pages/${propsRef.current.params.pageSlug}`), {
        cryptos: getCryptosWithoutRefs(newCryptos),
        updateEpoch: Date.now()
      });
    } else {
      saveCryptosToLocalStorage(cryptos);
    }
  }
  const deleteCrypto = async crypto => {
    const cryptos = [...stateRef.current.cryptos],
      newCryptos = [];
    cryptos.forEach((elem) => {
      if (elem.id !== crypto.id) {
        newCryptos.push(elem)
      }
    })
    saveCryptosToState(newCryptos);

    if (propsRef.current.params.pageSlug !== 'draft' && stateRef.current.loggedInUser !== '' && stateRef.current.loggedInUser === stateRef.current.cryptosOwner) {
      setState({cryptosLoading: true})
      await updateDoc(doc(db, `pages/${propsRef.current.params.pageSlug}`), {
        cryptos: getCryptosWithoutRefs(newCryptos),
        updateEpoch: Date.now()
      });
    } else {
      saveCryptosToLocalStorage(newCryptos);
    }
    propsRef.current.navigate(`/${propsRef.current.params.pageSlug}`, {replace: true});
  }
  const saveCryptos = async (cryptos) => {
    await setState({
      cryptos,
      savingCryptos: true,
      sortingAllowed: false
    });
    if (stateRef.current.loggedInUser !== '' && stateRef.current.loggedInUser === stateRef.current.cryptosOwner && propsRef.current.params.pageSlug !== 'draft') {
      await setState({cryptosLoading: true})
      await updateDoc(doc(db, `pages/${propsRef.current.params.pageSlug}`), {
        cryptos: getCryptosWithoutRefs(cryptos),
        updateEpoch: Date.now()
      });
    } else {
      saveCryptosToLocalStorage(cryptos);
    }
    setState({
      savingCryptos: false,
      sortingAllowed: true
    })
  }
  //</editor-fold>

  const confirmModal = (text, action) => {
    setState({
      confirmModalShown: true,
      confirmModalText: text,
      confirmModalAction: action
    })
  }

    let body;
    if (propsRef.current.body === 'cryptos') {
      body = (
        <Cryptos
          pageSlug={propsRef.current.params.pageSlug}
          pageTitle={stateRef.current.userPageTitle}
          requestedCrypto={propsRef.current.params.cryptoSymbol}
          loggedInUser={stateRef.current.loggedInUser}
          loggedInUserIsOwner={stateRef.current.cryptosOwner !== '' && stateRef.current.loggedInUser !== '' && stateRef.current.cryptosOwner === stateRef.current.loggedInUser}
          theme={stateRef.current.theme}
          cryptos={stateRef.current.cryptos}
          addCrypto={addCrypto}
          updateCrypto={updateCrypto}
          deleteCrypto={deleteCrypto}
          allowPageDataListening={() => setState({
            allowedToBeListeningToPageData: true,
          })}
          disallowPageDataListening={() => setState({
            allowedToBeListeningToPageData: false,
          })}
          loadLocalCryptos={loadLocalCryptos}
          localCryptosLoaded={stateRef.current.localCryptosLoaded}
          navigate={propsRef.current.navigate}
          cryptoBeingAddedAsync={stateRef.current.cryptoBeingAddedAsync}
          newCryptoNameError={stateRef.current.newCryptoNameError}
          clearNewCryptoNameError={() => setState({newCryptoNameError: ''})}
          saveCryptos={saveCryptos}
          savingCryptos={stateRef.current.savingCryptos}
          sortingAllowed={!propsRef.current.params.cryptoSymbol && !stateRef.current.savingCryptos}
          // disallowSorting={() => setState({sortingAllowed: false})}
          // allowSorting={() => setState({sortingAllowed: true})}
          clearNewPageFlds={() => setState({newPageTitle: '', newPageSlug: ''})}
          logging={stateRef.current.logging}
        />
      )
    } else if (propsRef.current.body === 'userPages' && stateRef.current.loggedInUser !== '') {
      body = (
        <UserPages
          theme={stateRef.current.theme}
          loggedInUser={stateRef.current.loggedInUser}
          getUserPages={getUserPages}
          pages={stateRef.current.userPages}
          setPages={(pages) => setState({userPages: pages})}
          navigate={propsRef.current.navigate}
          slugBeingSavedAlreadyExists={stateRef.current.slugBeingSavedAlreadyExists}
          newPageTitle={stateRef.current.newPageTitle}
          newPageSlug={stateRef.current.newPageSlug}
          setNewPageTitle={(e) => setState({newPageTitle: e.currentTarget.value})}
          setNewPageSlug={(e) => setState({
            newPageSlug: e.currentTarget.value.replace(/[^a-zA-Z0-9\-_]/, ''),
            slugBeingSavedAlreadyExists: false
          })}
          clearNewPageFlds={() => {
            setState({newPageTitle: '', newPageSlug: ''})
          }}
          savePage={saveNewEmptyPage}
          deleteUserPage={deleteUserPage}
          pageBeingDeleted={stateRef.current.userPageBeingDeleted}
          deleteDraftPage={deleteDraftPage}
          newUserPageSlugIsValid={newUserPageSlugIsValid}
          confirmModal={confirmModal}
          saveCryptosToLocalStorage={saveCryptosToLocalStorage}
          emptyCryptos={() => setState({cryptos: []})}
          savingPage={stateRef.current.savingPage}
        />
      )
    } else if (propsRef.current.body === 'home') {
      body = <Home
        theme={stateRef.current.theme}
        navigate={propsRef.current.navigate}
      />
    } else if (propsRef.current.body === 'privacy') {
      body = <Privacy theme={stateRef.current.theme}/>
    } else if (propsRef.current.body === 'about') {
      body = <About theme={stateRef.current.theme}/>;
    }

    return (
      <ThemeProvider
        breakpoints={['xxl', 'xl', 'lg', 'md', 'sm', 'xs', 'xxs', 'xxxs', 'xxxxs']}
        minBreakpoint="xxxxs"
      >
        <div className={`${stateRef.current.theme}-theme d-flex flex-column h-100`}>
          <main className={`flex-shrink-0`}>
            <Header
              theme={stateRef.current.theme}
              body={propsRef.current.body}
              setTheme={setTheme}
              pageSlug={propsRef.current.params.pageSlug}
              userPageTitle={stateRef.current.userPageTitle}
              loggedInUser={stateRef.current.loggedInUser}
              loggedInUserIsOwner={stateRef.current.cryptosOwner !== '' && stateRef.current.loggedInUser !== '' && stateRef.current.cryptosOwner === stateRef.current.loggedInUser}
              loggedIn={stateRef.current.loggedInUser !== ''}
              loginProvider={stateRef.current.loginProvider}
              openLoginForm={openLoginForm}
              openRegForm={openRegForm}
              logOut={logOut}
              navigate={propsRef.current.navigate}
              params={propsRef.current.params}
              openChangePasswordModal={() => setState({changePasswordModalShown: true})}
              openChangeEmailModal={() => setState({changeEmailModalShown: true})}
              openDeleteAccountModal={() => setState({deleteAccountModalShown: true})}
              setSavePageIntent={(val) => setState({savePageIntent: val})}
              openSavePageModal={() => setState({savePageModalOpened: true})}
              loadLocalCryptos={loadLocalCryptos}
              cryptosLoading={stateRef.current.cryptosLoading}
              userPagesLoading={stateRef.current.userPagesLoading}
            />
            <LoginForm theme={stateRef.current.theme}
                       close={closeLoginForm}
                       opened={stateRef.current.loginFormOpened}
                       authenticateSocialUser={authenticateSocialUser}
                       authenticatingSocialUserAsync={stateRef.current.authenticatingSocialUserAsync}
                       loginWithEmailPass={loginWithEmailPass}
                       loggingInAsync={stateRef.current.loggingInAsync}
                       verifyNewUser={verifyNewUser}
                       loginEmail={stateRef.current.loginEmail}
                       loginPass={stateRef.current.loginPass}
                       setLoginEmail={(email) => setState({loginEmail: email})}
                       setLoginPass={(pass) => setState({loginPass: pass})}
                       setNewUserVerifCode={(code) => setState({newUserVerifCode: code})}
                       newUserEmail={stateRef.current.newUserEmail}
                       newUserPass={stateRef.current.newUserPass}
                       newUserRegistered={stateRef.current.newUserRegistered}
                       newUserVerified={stateRef.current.newUserVerified}
                       loginEmailError={stateRef.current.loginEmailError}
                       setLoginEmailError={(error) => setState({loginEmailError: error})}
                       loginPassError={stateRef.current.loginPassError}
                       setLoginPassError={(error) => setState({loginPassError: error})}
                       showResetPasswordModal={() => {
                         setState({
                           loginFormOpened: false,
                           resetPasswordFormOpened: true
                         })
                       }}
                       loggedIn={stateRef.current.loggedInUser !== ''}
            />
            <RegistrationForm
              theme={stateRef.current.theme}
              loggedIn={stateRef.current.loggedInUser !== ''}
              loginProvider={stateRef.current.loginProvider}
              sendVerifCode={sendNewUserEmailVerifCode}
              registering={stateRef.current.registeringUser}
              logOut={logOut}
              close={closeRegForm}
              openLoginForm={openLoginForm}
              opened={stateRef.current.regFormOpened}
              authenticateSocialUser={authenticateSocialUser}
              authenticatingSocialUserAsync={stateRef.current.authenticatingSocialUserAsync}
              email={stateRef.current.newUserEmail}
              emailError={stateRef.current.newUserEmailError}
              pass={stateRef.current.newUserPass}
              setEmail={(e) => setState({newUserEmail: e.currentTarget.value.trim()})}
              setPass={(e) => setState({newUserPass: e.currentTarget.value})}
              setVerifCode={(e) => setState({newUserVerifCode: e.currentTarget.value.trim()})}
              savePass={saveNewUserPass}
              registered={stateRef.current.newUserRegistered}
              verified={stateRef.current.newUserVerified}
              verifCode={stateRef.current.newUserVerifCode}
              verifError={stateRef.current.newUserVerifError}
              passwordSet={stateRef.current.newUserPasswordSet}
              setVerifError={(error) => setState({newUserVerifError: error})}
              verify={verifyNewUser}
              setEmailError={(error) => setState({newUserEmailError: error})}
              cancelVerif={cancelNewUserVerif}
              cancelReg={cancelUserReg}
              verifyEmail={verifyNewUser}
              setRegistered={(bool) => setState({newUserRegistered: bool})}
              setVerified={(bool) => setState({newUserVerified: bool})}
              setLoginEmail={(email) => setState({loginEmail: email})}
              offeredToLogin={stateRef.current.regUserOfferedToLogin}
              deverify={deverifyNewAccount}
              socialUserRegistered={stateRef.current.socialUserRegistered}
              forgetSocialUserRegistered={() => setState({socialUserRegistered: false})}
            />
            <ConfirmModal shown={stateRef.current.confirmModalShown} text={stateRef.current.confirmModalText}
                          action={stateRef.current.confirmModalAction} theme={stateRef.current.theme} close={() => {
              setState({confirmModalShown: false});
            }}/>
            <ChangePasswordModal
              theme={stateRef.current.theme}
              shown={stateRef.current.changePasswordModalShown}
              loggedIn={stateRef.current.loggedInUser !== ''}
              loginProvider={stateRef.current.loginProvider}
              close={() => {
                setState({changePasswordModalShown: false})
              }}
              save={saveNewPassword}
              error={stateRef.current.changePasswordError}
              clearError={clearChangePasswordError}
              changing={stateRef.current.passwordChanging}
              changed={stateRef.current.passwordChanged}
              forgetPasswordWasChanged={forgetPasswordWasChanged}
            />
            <ChangeEmailModal
              theme={stateRef.current.theme}
              shown={stateRef.current.changeEmailModalShown}
              loggedIn={stateRef.current.loggedInUser !== ''}
              loginProvider={stateRef.current.loginProvider}
              close={() => {
                setState({changeEmailModalShown: false})
              }}
              saveNewEmail={saveNewEmail}
              error={stateRef.current.changeEmailError}
              clearError={() => setState({changeEmailError: ''})}
              currEmailError={stateRef.current.changeEmailCurrEmailError}
              clearCurrEmailError={() => setState({changeEmailCurrEmailError: ''})}
              newEmailError={stateRef.current.changeEmailNewEmailError}
              clearNewEmailError={() => setState({changeEmailNewEmailError: ''})}
              passwordError={stateRef.current.changeEmailPasswordError}
              clearPasswordError={() => setState({changeEmailPasswordError: ''})}
              emailChanged={stateRef.current.emailChanged}
              forgetEmailWasChanged={forgetEmailWasChanged}
              changingEmail={stateRef.current.changingEmail}
            />
            <ResetPasswordModal theme={stateRef.current.theme}
                                shown={stateRef.current.resetPasswordFormOpened}
                                email={stateRef.current.loginEmail}
                                setEmail={(email) => setState({loginEmail: email})}
                                emailError={stateRef.current.resetPassEmailError}
                                passwordReset={stateRef.current.passwordReset}
                                forgetPasswordWasReset={forgetPasswordWasReset}
                                clearPasswordError={clearResetPassPasswordError}
                                clearEmailError={clearResetPassEmailError}
                                close={() => {
                                  setState({resetPasswordFormOpened: false})
                                  if (stateRef.current.resetPassCodeVerifiedFor !== '') {
                                    setState({
                                      resetPassCodeVerifiedFor: '',
                                      resetPassVerifCode: ''
                                    })
                                  }
                                }}
                                verifCodeError={stateRef.current.resetPassVerifCodeError}
                                clearVerifCodeError={clearResetPassVerifCodeError}
                                verifEmailSentTo={stateRef.current.resetPassVerifEmailSentTo}
                                codeVerifiedFor={stateRef.current.resetPassCodeVerifiedFor}
                                verifyEmailAndSendVerifCode={verifyEmailAndSendVerifCodeForPassReset}
                                verifyCode={verifyCodeForPasswordReset}
                                resetPasswordAndLogin={resetPasswordAndLogin}
                                verifCode={stateRef.current.resetPassVerifCode}
                                setVerifCode={(code) => setState({resetPassVerifCode: code})}
                                requestingCode={stateRef.current.requestingPasswordResetCode}
                                verifyingCode={stateRef.current.verifyingCodeForPassResetAsync}
                                requestingPassword={stateRef.current.resettingPassword}
            />
            <DeleteAccountModal
              confirmModal={confirmModal}
              deleteAccount={deleteAccount}
              theme={stateRef.current.theme}
              shown={stateRef.current.deleteAccountModalShown}
              close={() => setState({
                deleteAccountModalShown: false,
                accountDeleted: false
              })}
              deletingAccount={stateRef.current.deletingAccount}
              loggedInUser={stateRef.current.loggedInUser}
              deleted={stateRef.current.accountDeleted}
              loginProvider={stateRef.current.loginProvider}
            />
            <SavePageModal
              theme={stateRef.current.theme}
              opened={stateRef.current.savePageModalOpened}
              close={() => setState({savePageModalOpened: false, savePageIntent: false})}
              saving={stateRef.current.savingPage}
              save={saveOpenedDraftPage}
              setTitle={(e) => setState({newPageTitle: e.currentTarget.value})}
              setSlug={(e) => setState({
                newPageSlug: e.currentTarget.value.replace(/[^a-zA-Z0-9\-_]/, ''),
                slugBeingSavedAlreadyExists: false
              })}
              title={stateRef.current.newPageTitle}
              slug={stateRef.current.newPageSlug}
              slugAlreadyExists={stateRef.current.slugBeingSavedAlreadyExists}
            />
            {body}
          </main>
          <Footer theme={stateRef.current.theme} navigate={propsRef.current.navigate}/>
        </div>
      </ThemeProvider>
    )
}

export default App;
