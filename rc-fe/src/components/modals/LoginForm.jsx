import Modal from "react-bootstrap/Modal";
import {Button, Col, Form, Row} from "react-bootstrap";
import {useSelector} from "react-redux";
import {AuthButton} from "../AuthButton";
import {
  authenticateSocialUser,
  loginWithEmailPass,
  setLoginEmail,
  setLoginEmailError,
  setLoginPass,
  setLoginPassError,
} from '../../state/auth';
import {closeLoginForm, showResetPasswordModal} from '../../state/ui';

function LoginForm() {
    const theme = useSelector((state) => state.theme.theme);
    const opened = useSelector((state) => state.ui.loginFormOpened);
    const {
      loginEmail, loginPass, loginEmailError, loginPassError, loggingInAsync,
      authenticatingSocialUserAsync,
    } = useSelector((state) => state.account);
    const loggedIn = useSelector((state) => state.account.loggedInUser !== '');

    const handleLoginEmailInput = (e) => {
        setLoginEmail(e.currentTarget.value.trim());
        setLoginEmailError('');
    }
    const handleLoginPassInput = (e) => {
        setLoginPass(e.currentTarget.value);
        setLoginPassError('');
    }
    const enterKeyHandler = (e) => {
        if (!(loginEmail === '' || loginPass === '')) {
            const code = (e.keyCode ? e.keyCode : e.which);
            if (code === 13) { //Enter keycode
                loginWithEmailPass()
            }
        }
    };

    return (
        <Modal show={opened && !loggedIn}
               dialogClassName={`${theme}-theme login-form ` + (
                   loggingInAsync ? 'loggingInAsync' : ''
               )}
               onHide={closeLoginForm}>
            <Modal.Header closeButton>
                <Modal.Title>Log in with</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <p className={'mb-4'}>
                    Would you like to login with an email & password or one of the third-party identity providers?
                </p>

                <Row className={'method-columns'}>
                    <Col className={'email-pass-method'}>
                        <Form.Control
                            type='email'
                            placeholder='Email'
                            defaultValue={loginEmail}
                            onInput={handleLoginEmailInput}
                            onKeyUp={enterKeyHandler}
                        />
                        <Form.Text className={'text-danger text-input-error d-block'}>
                            {loginEmailError}
                        </Form.Text>
                        <Form.Control
                            type='password'
                            placeholder='Password'
                            className={'mt-3'}
                            onInput={handleLoginPassInput}
                            onKeyUp={enterKeyHandler}
                            autoFocus={loginEmail !== ''}
                        />
                        <Form.Text className={'text-danger text-input-error d-block'}>
                            {loginPassError}
                        </Form.Text>
                        <div className={'mt-3 d-flex'}>
                            <Button
                                type='submit'
                                variant='success'
                                onClick={loginWithEmailPass}
                                disabled={
                                    loginEmail === '' ||
                                    loginPass === '' ||
                                    loggingInAsync
                                }
                                className={
                                    'me-3 ' +
                                    (loggingInAsync ? 'loading' : '')
                                }
                            >
                                Enter
                            </Button>
                            <Button
                                type={'button'}
                                variant={'outline-secondary'}
                                onClick={showResetPasswordModal}
                            >
                                Recover
                            </Button>
                        </div>
                    </Col>
                    <Col className={'account-provider-method'}>
                        <div className='d-flex justify-content-center gap-3 '>
                            {['Google', 'Facebook', 'Twitter', 'GitHub'].map(provider => {
                                return (
                                    <AuthButton
                                        key={provider}
                                        provider={provider}
                                        type={'login'}
                                        authenticateSocialUser={authenticateSocialUser}
                                        authenticatingSocialUserAsync={authenticatingSocialUserAsync}
                                    />
                                )
                            })}
                        </div>

                    </Col>
                </Row>
            </Modal.Body>
            {/*<Modal.Footer className={'justify-content-center'}>

        </Modal.Footer>*/}
        </Modal>
    );
}

export default LoginForm;
