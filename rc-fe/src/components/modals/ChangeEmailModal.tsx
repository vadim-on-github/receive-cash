import {Alert, Button, Form, Modal} from "react-bootstrap";
import {useState} from "react";
import {
  clearChangeEmailCurrEmailError,
  clearChangeEmailError,
  clearChangeEmailNewEmailError,
  clearChangeEmailPasswordError,
  forgetEmailWasChanged,
  saveNewEmail,
} from '../../state/accountSecurity';
import {closeChangeEmailModal} from '../../state/ui';
import {useAppSelector} from "../../state/hooks";
import type {FormEvent, KeyboardEvent} from 'react';

export function ChangeEmailModal() {
    const theme = useAppSelector((state) => state.theme.theme);
    const shown = useAppSelector((state) => state.ui.changeEmailModalShown);
    const {
      changingEmail, emailChanged, changeEmailError: error,
      changeEmailCurrEmailError: currEmailError,
      changeEmailNewEmailError: newEmailError,
      changeEmailPasswordError: passwordError,
    } = useAppSelector((state) => state.account);
    const [currentEmail, setCurrentEmail] = useState('');
    const [newEmail, setNewEmail] = useState('');
    const [newEmailRepeated, setNewEmailRepeated] = useState('');
    const [newEmailRepeatedError, setNewEmailRepeatedError] = useState('');
    const [password, setPassword] = useState('');

    const saveNewEmailFlds = () => {
        //check if new emails match
        if (newEmail !== newEmailRepeated) {
            setNewEmailRepeatedError('Emails do not match')
            return
        }

        //save the email
        saveNewEmail(currentEmail, newEmail, password);
    }

    const resetFlds = () => {
        setCurrentEmail('');
        setNewEmail('');
        setNewEmailRepeated('');
        setNewEmailRepeatedError('');
        setPassword('');
    }

    const enterKeyHandler = (e: KeyboardEvent<HTMLInputElement>) => {
        const code = (e.keyCode ? e.keyCode : e.which);

        if (code === 13) { //Enter keycode
            if (formIsFilled()) {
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
                {!emailChanged ? (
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

                {error !== '' ? (
                    <Alert variant={"danger"} className={'mb-0 mt-4'}>{error}</Alert>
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
