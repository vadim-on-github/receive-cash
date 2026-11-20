import {Button, ButtonGroup, Container, Navbar} from "react-bootstrap";
import {MainMenu} from "./MainMenu";
import {LightSwitch} from "./LightSwitch";
import {FloppyIcon} from "./icons/FloppyIcon";
import {NavLink} from "react-router-dom";

function Header(props) {
  const prettifyBreadcrumbs = (crumbs) => {
    const slash = <span className='text-muted'> / </span>
    return crumbs.split(' / ').map((part, i, splitTitle) => {
      return <span key={i}>{part} {i < splitTitle.length - 1 ? slash : ''}</span>
    })
  }
  const localCryptos = window.localStorage.getItem('cryptos');

  let pageTitle;

  if (props.pageSlug === 'draft') {
    pageTitle = 'Draft page';
  } else if (props.body === 'cryptos') {
    pageTitle = props.userPageTitle
  } else if (props.body === 'userPages') {
    pageTitle = prettifyBreadcrumbs(import.meta.env.VITE_SITE_NAME + ' / Your pages')
  } else {
    pageTitle = <NavLink to="/">{import.meta.env.VITE_SITE_NAME}</NavLink>;
  }
  return (
    <Navbar bg={props.theme} variant={props.theme} className='main-header mb-4'>
      <Container>
        <Navbar.Brand className={'d-flex align-items-center'}>
          <div className={'text-wrap'}>{pageTitle}</div>
          <div className={
            'loading-flasher' +
            (props.cryptosLoading || props.userPagesLoading ? ' visible' : '')
          }/>
        </Navbar.Brand>
        <div className="d-flex text-end align-items-center">
          {props.body === 'cryptos' ? props.pageSlug === 'draft' ? localCryptos ?
            <div className={'note text-muted text-wrap flex-shrink-1 me-2'}>
              Draft cached in browser
            </div>
            : '' : props.loggedIn && props.loggedInUserIsOwner ?
            <span className={'note text-muted text-nowrap flex-shrink-1 me-2'}>
                                Auto-save ON
                            </span> : '' : ''
          }
          <ButtonGroup>
            {props.body === 'cryptos' && props.pageSlug === 'draft' && localCryptos ?
              <Button
                variant={'link'}
                className={`save-page d-flex align-items-center justify-content-center`}
                onClick={() => {
                  if (props.loggedIn) {
                    props.openSavePageModal();
                  } else {
                    props.openRegForm();
                    props.setSavePageIntent(true);
                  }
                }}
              >
                <FloppyIcon/>
              </Button>
              : ''}
            <LightSwitch
              onClick={() => props.setTheme(props.theme === 'dark' ? 'light' : 'dark')}
            />
            <MainMenu
              variant={props.theme}
              open={props.openRegForm}
              loggedIn={props.loggedIn}
              params={props.params}
              navigate={props.navigate}
              navigateToMyPages={() => props.navigate(`/user/pages`)}
              loadLocalCryptos={props.loadLocalCryptos}
              logOut={props.logOut}
              openLoginForm={props.openLoginForm}
              loginProvider={props.loginProvider}
              openChangePasswordModal={props.openChangePasswordModal}
              openChangeEmailModal={props.openChangeEmailModal}
              openDeleteAccountModal={props.openDeleteAccountModal}
              createPage={props.createPage}
              stopListeningToPageData={props.stopListeningToPageData}
              body={props.body}
            />
          </ButtonGroup>
        </div>
      </Container>
    </Navbar>
  );
}

export default Header;
