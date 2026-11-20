import {Alert, Button, Form, Modal} from "react-bootstrap";
import {useState} from "react";
import {useTheme} from '../../context';

export function ResetPasswordModal(props) {
    const {theme} = useTheme();
    const [newPassword, setNewPassword] = useState('');

    const resetFlds = () => {
        setNewPassword('')
    }

    const emailKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (props.email !== '' && !props.requestingCode) {
                props.verifyEmailAndSendVerifCode();
            }
        }
    };

    const verifCodeKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (props.verifCode !== '' && !props.verifyingCode) {
                props.verifyCode()
            }
        }
    };

    const passwordKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter keycode
            if (newPassword !== '' && !props.requestingPassword) {
                props.resetPasswordAndLogin(newPassword)
            }
        }
    };

    return (
        <Modal
            dialogClassName={`${theme}-theme reset-pass-form`}
            show={props.shown}
            onHide={() => {
                if (props.passwordReset) {
                    resetFlds();
                    props.forgetPasswordWasReset();
                }
                props.close()
            }}
            size={'sm'}
        >
            <Modal.Header closeButton>
                <Modal.Title>Reset password</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {props.passwordReset ? (
                    <Alert variant={"success"} className={'mb-0'}>
                        Your password has been changed and you are now logged in
                    </Alert>
                ) : (
                    <>
                        <Form.Control
                            type="text"
                            className={
                                props.codeVerifiedFor !== '' &&
                                props.email === props.codeVerifiedFor ?
                                    'is-valid' :
                                    ''
                            }
                            placeholder={'Email address'}
                            value={props.email}
                            autoFocus
                            onInput={(e) => {
                                props.clearEmailError();
                                props.setEmail(e.currentTarget.value.trim());
                            }}
                            onKeyUp={emailKeyboardEntry}
                        />
                        {props.emailError !== '' ? (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {props.emailError}
                            </Form.Text>
                        ) : ''}

                        {
                            props.verifEmailSentTo !== '' &&
                            props.email === props.verifEmailSentTo &&
                            props.email !== props.codeVerifiedFor ? (
                                <>
                                    <Form.Control
                                        type="text"
                                        className={'mt-3'}
                                        placeholder={'Verification code'}
                                        value={props.verifCode}
                                        autoFocus
                                        onInput={(e) => {
                                            props.setVerifCode(e.currentTarget.value.trim())
                                            props.clearVerifCodeError();
                                        }}
                                        onKeyUp={verifCodeKeyboardEntry}
                                    />
                                    {props.verifCodeError !== '' ? (
                                        <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                            {props.verifCodeError}
                                        </Form.Text>
                                    ) : ''}
                                </>
                            ) : ('')}

                        {props.codeVerifiedFor !== '' && props.email === props.codeVerifiedFor ? (
                            <>
                                <Form.Control
                                    type="password"
                                    className={'mt-3'}
                                    placeholder={'New password'}
                                    autoFocus
                                    value={newPassword}
                                    onInput={(e) => setNewPassword(e.currentTarget.value)}
                                    onKeyUp={passwordKeyboardEntry}
                                />
                                {props.passwordResetError !== '' ? (
                                    <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                        {props.passwordResetError}
                                    </Form.Text>
                                ) : ''}
                            </>
                        ) : ''}
                    </>
                )}
            </Modal.Body>
            <Modal.Footer className={'justify-content-center'}>
                <div
                    className={"loading-flasher " + (props.verifyingCode || props.requestingCode || props.requestingPassword ? 'visible' : '')}></div>
                {
                    props.passwordReset ? (
                        <Button variant="primary" autoFocus onClick={() => {
                            resetFlds();
                            props.forgetPasswordWasReset();
                            props.close()
                        }}>
                            Okay
                        </Button>
                    ) : props.codeVerifiedFor !== '' && props.email === props.codeVerifiedFor ? (
                        <Button
                            variant="success"
                            disabled={newPassword === '' || props.requestingPassword}
                            onClick={() => {
                                props.resetPasswordAndLogin(newPassword)
                            }}
                        >
                            Change password
                        </Button>
                    ) : (
                        props.verifEmailSentTo !== '' &&
                        props.email === props.verifEmailSentTo &&
                        props.email !== props.codeVerifiedFor ? (
                            <Button
                                variant="success"
                                disabled={props.verifCode === '' || props.verifyingCode}
                                onClick={props.verifyCode}
                            >
                                Verify
                            </Button>
                        ) : (
                            <Button
                                variant="success"
                                disabled={props.email === '' || props.requestingCode}
                                onClick={props.verifyEmailAndSendVerifCode}
                            >
                                Send verification code
                            </Button>
                        )
                    )
                }


            </Modal.Footer>
        </Modal>
    );
}
