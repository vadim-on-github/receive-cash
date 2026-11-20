import Modal from "react-bootstrap/Modal";
import {Button, Col, Form, Row} from "react-bootstrap";
import {AuthButton} from "../AuthButton";

function LoginForm(props) {
    const setLoginEmail = (e) => {
        props.setLoginEmail(e.currentTarget.value.trim());
        props.setLoginEmailError('');
    }
    const setLoginPass = (e) => {
        props.setLoginPass(e.currentTarget.value);
        props.setLoginPassError('');
    }
    const setNewUserVerifCode = (e) => {
        props.setNewUserVerifCode(e.currentTarget.value.trim());
    }
    const enterKeyHandler = (e) => {
        if (!(props.loginEmail === '' || props.loginPass === '')) {
            const code = (e.keyCode ? e.keyCode : e.which);
            if (code === 13) { //Enter keycode
                props.loginWithEmailPass()
            }
        }
    };

    return (
        <Modal show={props.opened && !props.loggedIn}
               dialogClassName={`${props.theme}-theme login-form ` + (
                   props.loggingInAsync ? 'loggingInAsync' : ''
               )}
               onHide={props.close}>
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
                            defaultValue={props.loginEmail}
                            onInput={setLoginEmail}
                            onKeyUp={enterKeyHandler}
                        />
                        <Form.Text className={'text-danger text-input-error d-block'}>
                            {props.loginEmailError}
                        </Form.Text>
                        <Form.Control
                            type='password'
                            placeholder='Password'
                            className={'mt-3'}
                            onInput={setLoginPass}
                            onKeyUp={enterKeyHandler}
                            autoFocus={props.loginEmail !== ''}
                        />
                        <Form.Text className={'text-danger text-input-error d-block'}>
                            {props.loginPassError}
                        </Form.Text>
                        <div className={'mt-3 d-flex'}>
                            <Button
                                type='submit'
                                variant='success'
                                onClick={props.loginWithEmailPass}
                                disabled={
                                    props.loginEmail === '' ||
                                    props.loginPass === '' ||
                                    props.loggingInAsync
                                }
                                className={
                                    'me-3 ' +
                                    (props.loggingInAsync ? 'loading' : '')
                                }
                            >
                                Enter
                            </Button>
                            <Button
                                type={'button'}
                                variant={'outline-secondary'}
                                onClick={props.showResetPasswordModal}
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
                                        authenticateSocialUser={props.authenticateSocialUser}
                                        authenticatingSocialUserAsync={props.authenticatingSocialUserAsync}
                                        logOut={props.logOut}
                                        theme={props.theme}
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
