import {Alert, Button, Form, Modal} from "react-bootstrap";
import {useState} from "react";
import {useSelector} from "react-redux";
import {
  clearResetPassEmailError,
  clearResetPassVerifCodeError,
  forgetPasswordWasReset,
  resetPasswordAndLogin,
  setResetPassVerifCode,
  verifyCodeForPasswordReset,
  verifyEmailAndSendVerifCodeForPassReset,
} from '../../state/accountSecurity';
import {setLoginEmail} from '../../state/auth';

export function ResetPasswordModal() {
    const theme = useSelector((state) => state.theme.theme);
    const shown = useSelector((state) => state.ui.resetPasswordFormOpened);
    const {
      loginEmail: email, passwordReset, resetPassEmailError: emailError,
      resetPassVerifCode: verifCode, resetPassVerifCodeError: verifCodeError,
      resetPassVerifEmailSentTo: verifEmailSentTo,
      resetPassCodeVerifiedFor: codeVerifiedFor,
      requestingPasswordResetCode: requestingCode,
      verifyingCodeForPassResetAsync: verifyingCode,
      resettingPassword: requestingPassword,
      passwordResetError,
    } = useSelector((state) => state.account);
    const [newPassword, setNewPassword] = useState('');

    const resetFlds = () => {
        setNewPassword('')
    }

    const emailKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (email !== '' && !requestingCode) {
                verifyEmailAndSendVerifCode();
            }
        }
    };

    const verifCodeKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (verifCode !== '' && !verifyingCode) {
                verifyCode()
            }
        }
    };

    const passwordKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter keycode
            if (newPassword !== '' && !requestingPassword) {
                resetPasswordAndLogin(newPassword)
            }
        }
    };

    return (
        <Modal
            dialogClassName={`${theme}-theme reset-pass-form`}
            show={shown}
            onHide={() => {
                if (passwordReset) {
                    resetFlds();
                    forgetPasswordWasReset();
                }
                closeResetPasswordModal()
            }}
            size={'sm'}
        >
            <Modal.Header closeButton>
                <Modal.Title>Reset password</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {passwordReset ? (
                    <Alert variant={"success"} className={'mb-0'}>
                        Your password has been changed and you are now logged in
                    </Alert>
                ) : (
                    <>
                        <Form.Control
                            type="text"
                            className={
                                codeVerifiedFor !== '' &&
                                email === codeVerifiedFor ?
                                    'is-valid' :
                                    ''
                            }
                            placeholder={'Email address'}
                            value={email}
                            autoFocus
                            onInput={(e) => {
                                clearResetPassEmailError();
                                setLoginEmail(e.currentTarget.value.trim());
                            }}
                            onKeyUp={emailKeyboardEntry}
                        />
                        {emailError !== '' ? (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {emailError}
                            </Form.Text>
                        ) : ''}

                        {
                            verifEmailSentTo !== '' &&
                            email === verifEmailSentTo &&
                            email !== codeVerifiedFor ? (
                                <>
                                    <Form.Control
                                        type="text"
                                        className={'mt-3'}
                                        placeholder={'Verification code'}
                                        value={verifCode}
                                        autoFocus
                                        onInput={(e) => {
                                            setResetPassVerifCode(e.currentTarget.value.trim())
                                            clearResetPassVerifCodeError();
                                        }}
                                        onKeyUp={verifCodeKeyboardEntry}
                                    />
                                    {verifCodeError !== '' ? (
                                        <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                            {verifCodeError}
                                        </Form.Text>
                                    ) : ''}
                                </>
                            ) : ('')}

                        {codeVerifiedFor !== '' && email === codeVerifiedFor ? (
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
                                {passwordResetError !== '' ? (
                                    <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                        {passwordResetError}
                                    </Form.Text>
                                ) : ''}
                            </>
                        ) : ''}
                    </>
                )}
            </Modal.Body>
            <Modal.Footer className={'justify-content-center'}>
                <div
                    className={"loading-flasher " + (verifyingCode || requestingCode || requestingPassword ? 'visible' : '')}></div>
                {
                    passwordReset ? (
                        <Button variant="primary" autoFocus onClick={() => {
                            resetFlds();
                            forgetPasswordWasReset();
                            closeResetPasswordModal()
                        }}>
                            Okay
                        </Button>
                    ) : codeVerifiedFor !== '' && email === codeVerifiedFor ? (
                        <Button
                            variant="success"
                            disabled={newPassword === '' || requestingPassword}
                            onClick={() => {
                                resetPasswordAndLogin(newPassword)
                            }}
                        >
                            Change password
                        </Button>
                    ) : (
                        verifEmailSentTo !== '' &&
                        email === verifEmailSentTo &&
                        email !== codeVerifiedFor ? (
                            <Button
                                variant="success"
                                disabled={verifCode === '' || verifyingCode}
                                onClick={verifyCodeForPasswordReset}
                            >
                                Verify
                            </Button>
                        ) : (
                            <Button
                                variant="success"
                                disabled={email === '' || requestingCode}
                                onClick={verifyEmailAndSendVerifCodeForPassReset}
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
