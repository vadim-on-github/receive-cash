import Modal from "react-bootstrap/Modal";
import {Button, Col, Form, Row} from "react-bootstrap";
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
import {formatWaitSeconds} from '../../state/utils';
import {useAppSelector} from "../../state/hooks";
import {useEffect, useState} from "react";
import type {FormEvent, KeyboardEvent} from 'react';

function LoginForm() {
    const theme = useAppSelector((state) => state.theme.theme);
    const opened = useAppSelector((state) => state.ui.loginFormOpened);
    const {
      loginEmail, loginPass, loginEmailError, loginPassError, loggingInAsync,
      loginLockoutUntil, authenticatingSocialUserAsync,
    } = useAppSelector((state) => state.account);
    const loggedIn = useAppSelector((state) => state.account.loggedInUser !== '');

    // live lockout countdown: ticks every second, computed from the absolute
    // retryAt timestamp so a skewed device clock cannot make it drift
    const [, forceTick] = useState(0);
    useEffect(() => {
        if (!loginLockoutUntil) {
            return;
        }
        const interval = setInterval(() => forceTick((n) => n + 1), 1000);
        return () => clearInterval(interval);
    }, [loginLockoutUntil]);
    const lockoutSecondsLeft = loginLockoutUntil
      ? Math.max(0, Math.ceil((Date.parse(loginLockoutUntil) - Date.now()) / 1000))
      : 0;
    const lockoutMessage = loginLockoutUntil
      ? lockoutSecondsLeft > 0
        ? `Too many login attempts. Please try again in ${formatWaitSeconds(lockoutSecondsLeft)}`
        : 'You can try again now'
      : '';

    const handleLoginEmailInput = (e: FormEvent<HTMLInputElement>) => {
        setLoginEmail(e.currentTarget.value.trim());
        setLoginEmailError('');
    }
    const handleLoginPassInput = (e: FormEvent<HTMLInputElement>) => {
        setLoginPass(e.currentTarget.value);
        setLoginPassError('');
    }
    const enterKeyHandler = (e: KeyboardEvent<HTMLInputElement>) => {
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
                            {loginLockoutUntil ? lockoutMessage : loginPassError}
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
                            {(['Google', 'Facebook', 'Twitter', 'GitHub'] as const).map(provider => {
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
