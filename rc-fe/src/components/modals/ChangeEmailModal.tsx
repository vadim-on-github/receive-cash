import {Alert, Button, Form, Modal} from "react-bootstrap";
import {useState} from "react";
import {
  clearChangeEmailCurrEmailError,
  clearChangeEmailError,
  clearChangeEmailNewEmailError,
  clearChangeEmailPasswordError,
  confirmNewEmail,
  forgetEmailWasChanged,
  saveNewEmail,
} from '../../state/accountSecurity';
import {closeChangeEmailModal} from '../../state/ui';
import {useAppSelector, useLiveThrottleMessage} from "../../state/hooks";
import type {FormEvent, KeyboardEvent} from 'react';

export function ChangeEmailModal() {
    const theme = useAppSelector((state) => state.theme.theme);
    const shown = useAppSelector((state) => state.ui.changeEmailModalShown);
    const {
      changingEmail, emailChanged, changeEmailError: error,
      changeEmailCurrEmailError: currEmailError,
      changeEmailNewEmailError: newEmailError,
      changeEmailPasswordError: passwordError,
      emailChangeCodeSent: codeSent,
    } = useAppSelector((state) => state.account);
    const [currentEmail, setCurrentEmail] = useState('');
    const [newEmail, setNewEmail] = useState('');
    const [newEmailRepeated, setNewEmailRepeated] = useState('');
    const [newEmailRepeatedError, setNewEmailRepeatedError] = useState('');
    const [password, setPassword] = useState('');
    const [verifCode, setVerifCode] = useState('');
    // throttle 429s: the wait is rebuilt from the absolute retryAt every second
    const throttleUntil = useAppSelector((state) => state.account.throttleUntil);
    const liveError = useLiveThrottleMessage(error, throttleUntil);

    const saveNewEmailFlds = () => {
        //check if new emails match
        if (newEmail !== newEmailRepeated) {
            setNewEmailRepeatedError('Emails do not match')
            return
        }

        //have the code emailed to the new address (phase 1)
        saveNewEmail(currentEmail, newEmail, password);
    }

    const confirmNewEmailFlds = () => {
        //verify the code emailed to the new address (phase 2)
        confirmNewEmail(currentEmail, verifCode);
    }

    const resetFlds = () => {
        setCurrentEmail('');
        setNewEmail('');
        setNewEmailRepeated('');
        setNewEmailRepeatedError('');
        setPassword('');
        setVerifCode('');
    }

    const enterKeyHandler = (e: KeyboardEvent<HTMLInputElement>) => {
        const code = (e.keyCode ? e.keyCode : e.which);

        if (code === 13) { //Enter keycode
            if (codeSent) {
                if (verifCode !== '' && !changingEmail) {
                    confirmNewEmailFlds()
                }
            } else if (formIsFilled()) {
                saveNewEmailFlds()
            }
        }
    }

    const formIsFilled = () => {
        return !(
            currentEmail === '' ||
            newEmail === '' ||
            newEmailRepeated === '' ||
            password === '' ||
            changingEmail
        )
    }

    return (
        <Modal
            dialogClassName={`change-email-modal ${theme}-theme`}
            show={shown}
            onHide={() => {
                if (!changingEmail) {
                    resetFlds();
                    forgetEmailWasChanged();
                    clearChangeEmailError();
                    clearChangeEmailCurrEmailError();
                    clearChangeEmailNewEmailError();
                    clearChangeEmailPasswordError();
                    closeChangeEmailModal()
                }
            }}
            size={'sm'}
        >
            <Modal.Header closeButton>
                <Modal.Title>Change email</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {!emailChanged && !codeSent ? (
                    <>
                        <Form.Control
                            placeholder={'Current email'}
                            onInput={(e: FormEvent<HTMLInputElement>) => {
                                clearChangeEmailCurrEmailError();
                                setCurrentEmail(e.currentTarget.value)
                            }}
                            onKeyUp={enterKeyHandler}
                            autoFocus
                        />
                        {currEmailError !== '' ? (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {currEmailError}
                            </Form.Text>
                        ) : ''}

                        <Form.Control
                            className={'mt-3'}
                            placeholder={'New email'}
                            onInput={(e: FormEvent<HTMLInputElement>) => {
                                clearChangeEmailNewEmailError();
                                setNewEmail(e.currentTarget.value)
                                setNewEmailRepeatedError('')
                            }}
                            onKeyUp={enterKeyHandler}
                        />
                        {newEmailError !== '' ? (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {newEmailError}
                            </Form.Text>
                        ) : ''}

                        <Form.Control
                            className={'mt-3'}
                            placeholder={'New email repeated'}
                            onInput={(e: FormEvent<HTMLInputElement>) => {
                                clearChangeEmailNewEmailError();
                                setNewEmailRepeated(e.currentTarget.value)
                                setNewEmailRepeatedError('')
                            }}
                            onKeyUp={enterKeyHandler}
                        />
                        {newEmailRepeatedError !== '' ? (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {newEmailRepeatedError}
                            </Form.Text>
                        ) : ''}

                        <Form.Control
                            className={'mt-3'}
                            placeholder={'Password'}
                            type={'password'}
                            onInput={(e: FormEvent<HTMLInputElement>) => {
                                clearChangeEmailPasswordError();
                                setPassword(e.currentTarget.value)
                            }}
                            onKeyUp={enterKeyHandler}
                        />
                        {passwordError ? (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {passwordError}
                            </Form.Text>
                        ) : ''}
                    </>
                ) : ''}

                {!emailChanged && codeSent ? (
                    <>
                        <p className={'mb-3'}>
                            A confirmation code has been sent to <strong>{newEmail}</strong>.
                            Enter it to prove the new address is yours.
                        </p>
                        <Form.Control
                            placeholder={'Confirmation code'}
                            onInput={(e: FormEvent<HTMLInputElement>) => {
                                clearChangeEmailError();
                                setVerifCode(e.currentTarget.value)
                            }}
                            onKeyUp={enterKeyHandler}
                            autoFocus
                        />
                    </>
                ) : ''}

                {error !== '' ? (
                    <Alert variant={"danger"} className={'mb-0 mt-4'}>{liveError}</Alert>
                ) : ''}
                {emailChanged ? (
                    <Alert variant={"success"} className={'mb-0'}>Your email has been changed</Alert>
                ) : ''}
            </Modal.Body>
            <Modal.Footer className={'justify-content-center'}>
                {emailChanged ? (
                    <Button variant="primary" autoFocus onClick={() => {
                        resetFlds();
                        forgetEmailWasChanged();
                        closeChangeEmailModal()
                    }}>
                        Great!
                    </Button>
                ) : codeSent ? (
                    <Button
                        variant="success"
                        onClick={confirmNewEmailFlds}
                        disabled={verifCode === '' || changingEmail}
                        className={changingEmail ? 'loading' : ''}
                    >
                        Confirm
                    </Button>
                ) : (
                    <Button
                        variant="success"
                        onClick={saveNewEmailFlds}
                        disabled={!formIsFilled()}
                        className={changingEmail ? 'loading' : ''}
                    >
                        Change
                    </Button>
                )}

            </Modal.Footer>
        </Modal>
    );
}
