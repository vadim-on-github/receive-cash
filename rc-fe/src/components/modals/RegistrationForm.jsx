import {Alert, Button, Col, Form, Modal, Row} from "react-bootstrap";
import {AuthButton} from "../AuthButton";
import {TickIcon} from "../icons/TickIcon";

function RegistrationForm(props) {
    const onExitedCallback = () => {
    }

    const setEmail = (e) => {
        props.setEmail(e);
        props.setEmailError('');
    }
    const setVerifCode = (e) => {
        props.setVerifCode(e);
        props.setVerifError('');
    }

    const emailKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (props.email !== '') {
                props.sendVerifCode()
            }
        }
    };

    const verifCodeKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (props.verifCode !== '') {
                props.verify()
            }
        }
    };

    const passwordKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter keycode
            if (props.pass !== '') {
                props.savePass()
            }
        }
    };

    return (
        <Modal
            show={props.opened}
            dialogClassName={
                `${props.theme}-theme reg-form ` +
                (props.registering ? 'registeringUser' : '') +
                (props.offeredToLogin ? ' offeredToLogin ' : '') +
                (props.socialUserRegistered ? ' socialUserRegistered ' : '') +
                (props.registered && props.verified && props.passwordSet ? ' accountCreated ' : '')
            }
            onHide={props.close}
            size={props.loggedIn || props.offeredToLogin || props.socialUserRegistered || (props.registered && props.verified && props.passwordSet) ? 'sm' : 'lg'}
            onExited={() => {
                onExitedCallback();
                if (props.verified) {
                    props.deverify();
                }
                if (props.offeredToLogin || props.loggedIn) {
                    props.cancelReg();
                }
                props.forgetSocialUserRegistered();
            }}
        >
            <Modal.Header closeButton>
                <Modal.Title>
                    New account
                </Modal.Title>
            </Modal.Header>

            <Modal.Body>
                {props.socialUserRegistered || props.passwordSet ? (
                    <Alert
                        className={'mb-0'}
                        variant={'success'}
                    >
                        Account created and you're now logged in
                    </Alert>
                ) : (
                    <>
                        {!(props.registered && props.verified && props.passwordSet) && !props.offeredToLogin ?
                            <p className={'mb-4'}>
                                Would you like to use your email & password as a login method or one of the
                                third-party identity providers for faster login?
                            </p>
                            : ''}
                        <Row className={'method-columns'}>
                            <Col className={'email-pass-method'}>
                                {!props.registered && !props.verified && !props.passwordSet ? (
                                    <>
                                        <Form.Control
                                            type='email'
                                            placeholder='Email address'
                                            disabled={props.registering || props.authenticatingSocialUserAsync !== null}
                                            value={props.email}
                                            onInput={setEmail}
                                            onKeyUp={emailKeyboardEntry}
                                        />

                                        {props.emailError !== '' ? (
                                            <Form.Text
                                                className={'text-danger text-start text-input-error d-block'}>
                                                {props.emailError}
                                            </Form.Text>
                                        ) : ''}

                                        <div className="d-flex mt-3 align-items-center">
                                            <Button
                                                disabled={props.registering || props.email === ''}
                                                type='button'
                                                variant={'success'}
                                                onClick={props.sendVerifCode}
                                            >Send verification code</Button>
                                            <div
                                                className={"loading-flasher " + (props.registering ? 'visible' : '')}></div>
                                        </div>
                                    </>
                                ) : ''}

                                {props.registered && !props.verified && !props.passwordSet ? (
                                    <>
                                        <Form.Group className="mb-3" controlId="verifCode">
                                            <Form.Label>{props.email}</Form.Label>
                                            <Form.Control
                                                placeholder='Verification code'
                                                type='text'
                                                autoFocus
                                                disabled={props.registering}
                                                onInput={setVerifCode}
                                                onKeyUp={verifCodeKeyboardEntry}
                                            />
                                            {props.verifError !== '' ? (
                                                <Form.Text
                                                    className={'text-danger text-start text-input-error d-block'}>
                                                    {props.verifError}
                                                </Form.Text>
                                            ) : ''}
                                        </Form.Group>
                                        <div className="d-flex mt-3 align-items-center">
                                            <div>
                                                <Button
                                                    type='button'
                                                    disabled={props.registering || props.verifCode === ''}
                                                    variant={'success'}
                                                    onClick={props.verify}
                                                >
                                                    Verify the email
                                                </Button>
                                                <Button
                                                    type='button'
                                                    className={'ms-3'}
                                                    variant={'outline-secondary'}
                                                    onClick={props.cancelReg}
                                                >
                                                    Cancel
                                                </Button>
                                            </div>
                                            <div
                                                className={"loading-flasher " + (props.registering ? 'visible' : '')}></div>
                                        </div>
                                    </>
                                ) : ''}

                                {props.registered && props.verified && !props.passwordSet ? (
                                    <>
                                        <Form.Group className="mb-3" controlId="password">
                                            <Form.Label>
                                                {props.email}
                                                <TickIcon width={12} height={12} color={'green'}
                                                          className={'d-inline-block ms-2'}/>
                                            </Form.Label>
                                            <Form.Control
                                                type='password'
                                                placeholder='Password'
                                                autoFocus
                                                disabled={props.registering}
                                                onInput={props.setPass}
                                                onKeyUp={passwordKeyboardEntry}
                                            />
                                        </Form.Group>

                                        <div className="d-flex mt-3 align-items-center">
                                            <div>
                                                <Button
                                                    type='button'
                                                    variant={'success'}
                                                    onClick={props.savePass}
                                                    disabled={props.pass === ''}
                                                >
                                                    Create account
                                                </Button>
                                                <Button
                                                    type='button'
                                                    className={'ms-3'}
                                                    variant={'outline-secondary'}
                                                    onClick={props.cancelReg}
                                                >
                                                    Cancel
                                                </Button>
                                            </div>
                                            <div
                                                className={"loading-flasher " + (props.registering ? 'visible' : '')}></div>
                                        </div>
                                    </>
                                ) : ''}

                                {props.offeredToLogin ? (
                                    <p className={'mb-0'}>
                                        {props.email} is already registered & verified. Would you like to
                                        log in with it?
                                    </p>
                                ) : (
                                    <Form.Text className={'text-start d-block mt-3'}>
                                        This is a more secure type of account. We only store encrypted versions of
                                        your email address and password
                                    </Form.Text>
                                )}
                            </Col>
                            {!props.passwordSet ?
                                <Col className={'account-provider-method'}>
                                    <div className='d-flex justify-content-center gap-3 '>
                                        {['Google', 'Facebook', 'Twitter', 'GitHub'].map(provider => {
                                            return (
                                                <AuthButton
                                                    provider={provider}
                                                    key={provider}
                                                    type={'register'}
                                                    disabled={props.registering || props.registered}
                                                    cancelReg={props.cancelReg}
                                                    authenticateSocialUser={props.authenticateSocialUser}
                                                    authenticatingSocialUserAsync={props.authenticatingSocialUserAsync}
                                                    authProvider={props.authProvider}
                                                    logOut={props.logOut}
                                                    theme={props.theme}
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
            {(props.registered && props.verified && props.passwordSet && !props.offeredToLogin) || props.socialUserRegistered ? (
                <Modal.Footer className={'justify-content-center'}>
                    <Button
                        type='button'
                        variant={'primary'}
                        onClick={props.close}
                        autoFocus
                    >Cool!</Button>
                </Modal.Footer>
            ) : props.offeredToLogin ? (
                <Modal.Footer className={'justify-content-center'}>
                    <Button
                        type='button'
                        variant={'success'}
                        autoFocus
                        onClick={() => {
                            props.close();
                            props.setLoginEmail(props.email);
                            props.openLoginForm();
                        }}
                    >Yes, log in</Button>
                    <Button
                        type='button'
                        className={'ms-3'}
                        variant={'outline-secondary'}
                        onClick={props.cancelReg}
                    >No</Button>
                    <div className={"loading-flasher " + (props.registering ? 'visible' : '')}></div>
                </Modal.Footer>
            ) : ''}
        </Modal>
    );
}

export default RegistrationForm;
