import {Nav, Navbar} from "react-bootstrap";
import {NavLink, useNavigate} from "react-router-dom";
import {useState} from "react";
import {useAppSelector} from "../state/hooks";

export function Footer() {
  const theme = useAppSelector((state) => state.theme.theme);
  const navigate = useNavigate();
  const [emailShown, setEmailShown] = useState(false);
  return <footer className={`footer mt-auto`}>
    <Navbar bg={theme} variant={theme} data-bs-theme={theme}>
      <div className="container">
        <Navbar.Brand href="/" onClick={(e) => {
          e.preventDefault()
          navigate('/')
        }
        }>
          <span className={'text-muted'}>{import.meta.env.VITE_SITE_NAME} </span>
          <code className={'text-warning'}>beta</code>
        </Navbar.Brand>
        <Nav>
          <NavLink
            to="/about"
            className={'nav-link'}
          >About</NavLink>
          <NavLink
            to="/privacy"
            className={'nav-link'}
          >Privacy</NavLink>
          {emailShown ? (
            <Nav.Link href={"mailto:support[at]receive.cash".replace('[at]', '@')}>
              {"support[at]receive.cash".replace('[at]', '@')}
            </Nav.Link>
          ) : (
            <Nav.Link onClick={e => {
              e.preventDefault()
              setEmailShown(true);
            }} href={'/support'}>Contact</Nav.Link>
          )}
        </Nav>
      </div>
    </Navbar>
  </footer>;
}
