import {Alert, Button, Form, Modal} from "react-bootstrap";
import {useState} from "react";
import {
  clearResetPassEmailError,
  clearResetPassVerifCodeError,
  closeResetPasswordModal,
  forgetPasswordWasReset,
  resetPasswordAndLogin,
  setResetPassVerifCode,
  verifyCodeForPasswordReset,
  verifyEmailAndSendVerifCodeForPassReset,
} from '../../state/accountSecurity';
import {setLoginEmail} from '../../state/auth';
import {useAppSelector, useLiveThrottleMessage} from "../../state/hooks";
import type {FormEvent, KeyboardEvent} from 'react';

export function ResetPasswordModal() {
    const theme = useAppSelector((state) => state.theme.theme);
    const shown = useAppSelector((state) => state.ui.resetPasswordFormOpened);
    const {
      loginEmail: email, passwordReset, resetPassEmailError: emailError,
      resetPassVerifCode: verifCode, resetPassVerifCodeError: verifCodeError,
      resetPassVerifEmailSentTo: verifEmailSentTo,
      resetPassCodeVerifiedFor: codeVerifiedFor,
      requestingPasswordResetCode: requestingCode,
      verifyingCodeForPassResetAsync: verifyingCode,
      resettingPassword: requestingPassword,
      passwordResetError,
    } = useAppSelector((state) => state.account);
    // throttle 429s: the wait is rebuilt from the absolute retryAt every second
    const throttleUntil = useAppSelector((state) => state.account.throttleUntil);
    const liveEmailError = useLiveThrottleMessage(emailError, throttleUntil);
    const liveVerifCodeError = useLiveThrottleMessage(verifCodeError, throttleUntil);
    const livePasswordResetError = useLiveThrottleMessage(passwordResetError, throttleUntil);
    const [newPassword, setNewPassword] = useState('');

    const resetFlds = () => {
        setNewPassword('')
    }

    const emailKeyboardEntry = (e: KeyboardEvent<HTMLInputElement>) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (email !== '' && !requestingCode) {
                verifyEmailAndSendVerifCodeForPassReset();
            }
        }
    };

    const verifCodeKeyboardEntry = (e: KeyboardEvent<HTMLInputElement>) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (verifCode !== '' && !verifyingCode) {
                verifyCodeForPasswordReset()
            }
        }
    };

    const passwordKeyboardEntry = (e: KeyboardEvent<HTMLInputElement>) => {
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
                            onInput={(e: FormEvent<HTMLInputElement>) => {
                                clearResetPassEmailError();
                                setLoginEmail(e.currentTarget.value.trim());
                            }}
                            onKeyUp={emailKeyboardEntry}
                        />
                        {emailError !== '' ? (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {liveEmailError}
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
                                        onInput={(e: FormEvent<HTMLInputElement>) => {
                                            setResetPassVerifCode(e.currentTarget.value.trim())
                                            clearResetPassVerifCodeError();
                                        }}
                                        onKeyUp={verifCodeKeyboardEntry}
                                    />
                                    <Form.Text className={'d-block text-start'}>
                                        If the address is registered, a code has been sent to it.
                                    </Form.Text>
                                    {verifCodeError !== '' ? (
                                        <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                            {liveVerifCodeError}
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
                                    onInput={(e: FormEvent<HTMLInputElement>) => setNewPassword(e.currentTarget.value)}
                                    onKeyUp={passwordKeyboardEntry}
                                />
                                {passwordResetError !== '' ? (
                                    <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                        {livePasswordResetError}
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
