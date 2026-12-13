import {Alert, Button, Form, Modal} from "react-bootstrap";
import axios from "axios";
import {useState} from "react";
import {deleteAccount} from '../../state/auth';
import {closeDeleteAccountModal, confirmModal} from '../../state/ui';
import {useAppSelector} from "../../state/hooks";
import type {ConfirmPasswordResponse} from '../../types';
import type {FormEvent, KeyboardEvent} from 'react';

export function DeleteAccountModal() {
    const theme = useAppSelector((state) => state.theme.theme);
    const shown = useAppSelector((state) => state.ui.deleteAccountModalShown);
    const {loggedInUser, loginProvider, deletingAccount, accountDeleted: deleted, deleteAccountError: deleteError} =
        useAppSelector((state) => state.account);
    const [password, setPassword] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [confirmingPassword, setConfirmingPassword] = useState(false);

    const confirmPassword = async () => {
        let passwordCorrect: boolean | undefined;
        await setConfirmingPassword(true)
        await axios<ConfirmPasswordResponse>({
            url: import.meta.env.VITE_AUTH_HOST + '/confirm_password.php',
            method: 'post',
            withCredentials: false,
            data: {
                email: loggedInUser,
                pass: password,
            },
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            }
        }).then(function (response) {
            passwordCorrect = response.data.pass_correct;
        }).catch(function (error) {
            console.error(error);
        });
        setConfirmingPassword(false)
        return passwordCorrect;
    }

    const formIsValid = () => {
        return !deletingAccount && (loginProvider === 'email and password' ? password !== '' : true);
    }

    const deleteEmailPassAccount = () => {
        confirmPassword().then(passwordCorrect => {
            if (passwordCorrect) {
                confirmModal(
                    "Are you sure you want to delete your account?",
                    () => deleteAccount(password)
                )
            } else {
                setPasswordError('wrong password')
            }
        })
    }

    const deleteSocialAccount = () => {
        confirmModal(
            "Are you sure you want to delete your account?",
            () => deleteAccount()
        )
    }

    const passwordEntryHandler = (e: KeyboardEvent<HTMLInputElement>) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (formIsValid()) {
                deleteEmailPassAccount()
            }
        }
    }

    return (
        <Modal dialogClassName={`${theme}-theme delete-account-form`}
               show={shown}
               onHide={() => {
                   setPassword('')
                   closeDeleteAccountModal()
               }}
               size={'sm'}
        >
            <Modal.Header closeButton>
                <Modal.Title>Account deletion</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {deleted ? (
                    <Alert variant={"success"} className={'mb-0'}>
                        Account deleted
                    </Alert>
                ) : loginProvider === 'email and password' ? (
                    <>
                        <Form.Control
                            type="password"
                            placeholder={'Password'}
                            autoFocus
                            onKeyUp={passwordEntryHandler}
                            onInput={(e: FormEvent<HTMLInputElement>) => {
                                setPassword(e.currentTarget.value)
                                setPasswordError('')
                            }}
                        />
                        {passwordError === '' ? '' : (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {passwordError}
                            </Form.Text>
                        )}
                    </>
                ) : (
                    <>
                        <p>
                            Your account's login method is {loginProvider}
                        </p>
                        <p className={'mb-0'}>
                            In order to delete your account, you'll be asked to re-authenticate
                            with {loginProvider}
                        </p>
                    </>
                )}
                {deleteError !== '' ? (
                    <Alert variant={"danger"} className={'mb-0 mt-3'}>{deleteError}</Alert>
                ) : ''}
            </Modal.Body>
            <Modal.Footer className={'justify-content-center'}>
                {deleted ? (
                    <Button
                        variant="primary"
                        onClick={closeDeleteAccountModal}
                        autoFocus
                    >
                        Alright
                    </Button>
                ) : (
                    <>
                        <div className={
                            "loading-flasher " + (deletingAccount || confirmingPassword ? 'visible' : '')
                        }/>
                        <Button
                            variant="success"
                            disabled={!formIsValid()}
                            onClick={() => {
                                if (loginProvider === 'email and password') {
                                    deleteEmailPassAccount();
                                } else {
                                    deleteSocialAccount()
                                }
                            }}
                        >
                            Delete account
                        </Button>
                    </>
                )}
            </Modal.Footer>
        </Modal>
    )
}
