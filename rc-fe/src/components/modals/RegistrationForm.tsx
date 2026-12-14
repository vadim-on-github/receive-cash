import Modal from "react-bootstrap/Modal";
import {Alert, Button, Col, Form, Row} from "react-bootstrap";
import {AuthButton} from "../AuthButton";
import {TickIcon} from "../icons/TickIcon";
import {
  authenticateSocialUser,
  setLoginEmail,
  setNewUserVerifCode,
} from '../../state/auth';
import {openLoginForm} from '../../state/ui';
import {
  cancelUserReg,
  deverifyNewAccount,
  forgetSocialUserRegistered,
  saveNewUserPass,
  sendNewUserEmailVerifCode,
  setRegistrationEmail,
  setRegistrationPass,
  setEmailError,
  setVerifError,
  verifyNewUser,
} from '../../state/registration';
import {closeRegForm} from '../../state/ui';
import {useAppSelector, useLiveThrottleMessage} from "../../state/hooks";
import type {FormEvent, KeyboardEvent} from 'react';

function RegistrationForm() {
    const theme = useAppSelector((state) => state.theme.theme);
    const account = useAppSelector((state) => state.account);
    const opened = useAppSelector((state) => state.ui.regFormOpened);
    const loggedIn = useAppSelector((state) => state.account.loggedInUser !== '');
    const {
      newUserEmail: email, newUserEmailError: emailError, newUserPass: pass,
      newUserRegistered: registered, newUserVerified: verified,
      newUserVerifCode: verifCode, newUserVerifError: verifError,
      newUserPasswordSet: passwordSet, regUserOfferedToLogin: offeredToLogin,
      socialUserRegistered, registeringUser: registering,
      authenticatingSocialUserAsync,
    } = account;
    // throttle 429s: the wait is rebuilt from the absolute retryAt every second
    const throttleUntil = useAppSelector((state) => state.account.throttleUntil);
    const liveEmailError = useLiveThrottleMessage(emailError, throttleUntil);
    const liveVerifError = useLiveThrottleMessage(verifError, throttleUntil);

    const setEmail = (e: FormEvent<HTMLInputElement>) => {
        setRegistrationEmail(e);
        setEmailError('');
    }
    const setVerifCode = (e: FormEvent<HTMLInputElement>) => {
        setNewUserVerifCode(e.currentTarget.value);
        setVerifError('');
    }

    const setPassword = (e: FormEvent<HTMLInputElement>) => {
        setRegistrationPass(e);
        // the password step's server errors arrive in the same slot as the
        // code step's (newUserVerifError) - retype clears the stale text (F-04)
        setVerifError('');
    }

    const emailKeyboardEntry = (e: KeyboardEvent<HTMLInputElement>) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (email !== '') {
                sendNewUserEmailVerifCode()
            }
        }
    };

    const verifCodeKeyboardEntry = (e: KeyboardEvent<HTMLInputElement>) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (verifCode !== '') {
                verifyNewUser()
            }
        }
    };

    const passwordKeyboardEntry = (e: KeyboardEvent<HTMLInputElement>) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter keycode
            if (pass !== '') {
                saveNewUserPass()
            }
        }
    };

    return (
        <Modal
            show={opened}
            dialogClassName={
                `${theme}-theme reg-form ` +
                (registering ? 'registeringUser' : '') +
                (offeredToLogin ? ' offeredToLogin ' : '') +
                (socialUserRegistered ? ' socialUserRegistered ' : '') +
                (registered && verified && passwordSet ? ' accountCreated ' : '') +
                // password step: the verified email + green tick render inline in a
                // label - the dialog needs to grow to keep them on one line
                (registered && verified && !passwordSet && !offeredToLogin ? ' passwordStep ' : '')
            }
            onHide={() => closeRegForm()}
            size={loggedIn || offeredToLogin || socialUserRegistered || (registered && verified && passwordSet) ? 'sm' : 'lg'}
            onExited={() => {
                if (verified) {
                    deverifyNewAccount();
                }
                if (offeredToLogin || loggedIn) {
                    cancelUserReg();
                }
                forgetSocialUserRegistered();
            }}
        >
            <Modal.Header closeButton>
                <Modal.Title>
                    New account
                </Modal.Title>
            </Modal.Header>

            <Modal.Body>
                {socialUserRegistered || passwordSet ? (
                    <Alert
                        className={'mb-0'}
                        variant={'success'}
                    >
                        Account created and you're now logged in
                    </Alert>
                ) : (
                    <>
                        {!(registered && verified && passwordSet) && !offeredToLogin ?
                            <p className={'mb-4'}>
                                Would you like to use your email & password as a login method or one of the
                                third-party identity providers for faster login?
                            </p>
                            : ''}
                        <Row className={'method-columns'}>
                            <Col className={'email-pass-method'}>
                                {!registered && !verified && !passwordSet ? (
                                    <>
                                        <Form.Control
                                            type='email'
                                            placeholder='Email address'
                                            disabled={registering || authenticatingSocialUserAsync !== null}
                                            value={email}
                                            onInput={setEmail}
                                            onKeyUp={emailKeyboardEntry}
                                        />

                                        {emailError !== '' ? (
                                            <Form.Text
                                                className={'text-danger text-start text-input-error d-block'}>
                                                {liveEmailError}
                                            </Form.Text>
                                        ) : ''}

                                        <div className="d-flex mt-3 align-items-center">
                                            <Button
                                                disabled={registering || email === ''}
                                                type='button'
                                                variant={'success'}
                                                onClick={sendNewUserEmailVerifCode}
                                            >Send verification code</Button>
                                            <div
                                                className={"loading-flasher " + (registering ? 'visible' : '')}></div>
                                        </div>
                                    </>
                                ) : ''}

                                {registered && !verified && !passwordSet && !offeredToLogin ? (
                                    <>
                                        <Form.Group className="mb-3" controlId="verifCode">
                                            <Form.Label>{email}</Form.Label>
                                            <Form.Control
                                                placeholder='Verification code'
                                                type='text'
                                                autoFocus
                                                disabled={registering}
                                                onInput={setVerifCode}
                                                onKeyUp={verifCodeKeyboardEntry}
                                            />
                                            {verifError !== '' ? (
                                                <Form.Text
                                                    className={'text-danger text-start text-input-error d-block'}>
                                                    {liveVerifError}
                                                </Form.Text>
                                            ) : ''}
                                        </Form.Group>
                                        <div className="d-flex mt-3 align-items-center">
                                            <div>
                                                <Button
                                                    type='button'
                                                    disabled={registering || verifCode === ''}
                                                    variant={'success'}
                                                    onClick={verifyNewUser}
                                                >
                                                    Verify the email
                                                </Button>
                                                <Button
                                                    type='button'
                                                    className={'ms-3'}
                                                    variant={'outline-secondary'}
                                                    onClick={cancelUserReg}
                                                >
                                                    Cancel
                                                </Button>
                                            </div>
                                            <div
                                                className={"loading-flasher " + (registering ? 'visible' : '')}></div>
                                        </div>
                                    </>
                                ) : ''}

                                {registered && verified && !passwordSet ? (
                                    <>
                                        <Form.Group className="mb-3" controlId="password">
                                            <Form.Label>
                                                {email}
                                                <TickIcon width={12} height={12} color={'green'}
                                                          className={'d-inline-block ms-2'}/>
                                            </Form.Label>
                                            <Form.Control
                                                type='password'
                                                placeholder='Password'
                                                autoFocus
                                                disabled={registering}
                                                onInput={setPassword}
                                                onKeyUp={passwordKeyboardEntry}
                                            />
                                            {verifError !== '' ? (
                                                <Form.Text
                                                    className={'text-danger text-start text-input-error d-block'}>
                                                    {liveVerifError}
                                                </Form.Text>
                                            ) : ''}
                                        </Form.Group>

                                        <div className="d-flex mt-3 align-items-center">
                                            <div>
                                                <Button
                                                    type='button'
                                                    variant={'success'}
                                                    onClick={saveNewUserPass}
                                                    disabled={pass === ''}
                                                >
                                                    Create account
                                                </Button>
                                                <Button
                                                    type='button'
                                                    className={'ms-3'}
                                                    variant={'outline-secondary'}
                                                    onClick={cancelUserReg}
                                                >
                                                    Cancel
                                                </Button>
                                            </div>
                                            <div
                                                className={"loading-flasher " + (registering ? 'visible' : '')}></div>
                                        </div>
                                    </>
                                ) : ''}

                                {offeredToLogin ? (
                                    <p className={'mb-0'}>
                                        {email} is already registered & verified. Would you like to
                                        log in with it?
                                    </p>
                                ) : (
                                    <Form.Text className={'text-start d-block mt-3'}>
                                        This is a more secure type of account. We only store encrypted versions of
                                        your email address and password
                                    </Form.Text>
                                )}
                            </Col>
                            {!passwordSet && !offeredToLogin ?
                                <Col className={'account-provider-method'}>
                                    <div className='d-flex justify-content-center gap-3 '>
                                        {(['Google', 'Facebook', 'Twitter', 'GitHub'] as const).map(provider => {
                                            return (
                                                <AuthButton
                                                    provider={provider}
                                                    key={provider}
                                                    type={'register'}
                                                    disabled={registering || registered}
                                                    authenticateSocialUser={authenticateSocialUser}
                                                    authenticatingSocialUserAsync={authenticatingSocialUserAsync}
                                                />
                                            )
                                        })}
                                    </div>
                                </Col>
                                : ''}
                        </Row>
                    </>
                )}
            </Modal.Body>
            {(registered && verified && passwordSet && !offeredToLogin) || socialUserRegistered ? (
                <Modal.Footer className={'justify-content-center'}>
                    <Button
                        type='button'
                        variant={'primary'}
                        onClick={() => closeRegForm()}
                        autoFocus
                    >Cool!</Button>
                </Modal.Footer>
            ) : offeredToLogin ? (
                <Modal.Footer className={'justify-content-center'}>
                    <Button
                        type='button'
                        variant={'success'}
                        autoFocus
                        onClick={() => {
                            // keep the draft-save intent: it is consumed by
                            // loginWithEmailPass, which opens the SavePage
                            // modal after the login succeeds (F-03)
                            closeRegForm(true);
                            setLoginEmail(email);
                            openLoginForm();
                        }}
                    >Yes, log in</Button>
                    <Button
                        type='button'
                        className={'ms-3'}
                        variant={'outline-secondary'}
                        onClick={cancelUserReg}
                    >No</Button>
                    <div className={"loading-flasher " + (registering ? 'visible' : '')}></div>
                </Modal.Footer>
            ) : ''}
        </Modal>
    );
}

export default RegistrationForm;
