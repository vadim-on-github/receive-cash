import {Button, ButtonGroup, Container, Navbar} from "react-bootstrap";
import {NavLink, useNavigate, useParams} from "react-router-dom";
import {useSelector} from "react-redux";
import {MainMenu} from "./MainMenu";
import {LightSwitch} from "./LightSwitch";
import {FloppyIcon} from "./icons/FloppyIcon";
import {setTheme} from '../state/theme';
import {
  openRegForm,
  openSavePageModal,
  setSavePageIntent,
} from '../state/ui';

function Header() {
  const theme = useSelector((state) => state.theme.theme);
  const loggedInUser = useSelector((state) => state.account.loggedInUser);
  const body = useSelector((state) => state.route.body);
  const userPageTitle = useSelector((state) => state.page.userPageTitle);
  const cryptosOwner = useSelector((state) => state.page.cryptosOwner);
  const cryptosLoading = useSelector((state) => state.page.cryptosLoading);
  const pageCryptos = useSelector((state) => state.page.cryptos); // re-render trigger: page.cryptos mirrors the localStorage draft
  const userPagesLoading = useSelector((state) => state.userPages.userPagesLoading);
  const {pageSlug} = useParams();
  const navigate = useNavigate();

  const loggedIn = loggedInUser !== '';
  const loggedInUserIsOwner = cryptosOwner !== '' && loggedInUser !== '' && cryptosOwner === loggedInUser;

  const prettifyBreadcrumbs = (crumbs) => {
    const slash = <span className='text-muted'> / </span>
    return crumbs.split(' / ').map((part, i, splitTitle) => {
      return <span key={i}>{part} {i < splitTitle.length - 1 ? slash : ''}</span>
    })
  }
  const localCryptos = pageCryptos.length ? window.localStorage.getItem('cryptos') : null;

  let pageTitle;

  if (pageSlug === 'draft') {
    pageTitle = 'Draft page';
  } else if (body === 'cryptos') {
    pageTitle = userPageTitle
  } else if (body === 'userPages') {
    pageTitle = prettifyBreadcrumbs(import.meta.env.VITE_SITE_NAME + ' / Your pages')
  } else {
    pageTitle = <NavLink to="/">{import.meta.env.VITE_SITE_NAME}</NavLink>;
  }
  return (
    <Navbar bg={theme} variant={theme} className='main-header mb-4'>
      <Container>
        <Navbar.Brand className={'d-flex align-items-center'}>
          <div className={'text-wrap'}>{pageTitle}</div>
          <div className={
            'loading-flasher' +
            (cryptosLoading || userPagesLoading ? ' visible' : '')
          }/>
        </Navbar.Brand>
        <div className="d-flex text-end align-items-center">
          {body === 'cryptos' ? pageSlug === 'draft' ? localCryptos ?
            <div className={'note text-muted text-wrap flex-shrink-1 me-2'}>
              Draft cached in browser
            </div>
            : '' : loggedIn && loggedInUserIsOwner ?
            <span className={'note text-muted text-nowrap flex-shrink-1 me-2'}>
                                Auto-save ON
                            </span> : '' : ''
          }
          <ButtonGroup>
            {body === 'cryptos' && pageSlug === 'draft' && localCryptos ?
              <Button
                variant={'link'}
                className={`save-page d-flex align-items-center justify-content-center`}
                onClick={() => {
                  if (loggedIn) {
                    openSavePageModal();
                  } else {
                    openRegForm();
                    setSavePageIntent(true);
                  }
                }}
              >
                <FloppyIcon/>
              </Button>
              : ''}
            <LightSwitch
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            />
            <MainMenu/>
          </ButtonGroup>
        </div>
      </Container>
    </Navbar>
  );
}

export default Header;
