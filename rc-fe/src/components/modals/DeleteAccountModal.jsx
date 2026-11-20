import {Alert, Button, Form, Modal} from "react-bootstrap";
import axios from "axios";
import {useState} from "react";
import {useTheme, useSession} from '../../context';

export function DeleteAccountModal(props) {
    const {theme} = useTheme();
    const {loggedInUser, loginProvider} = useSession();
    const [password, setPassword] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [confirmingPassword, setConfirmingPassword] = useState(false);

    const confirmPassword = async () => {
        let passwordCorrect;
        await setConfirmingPassword(true)
        await axios({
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
        return !props.deletingAccount & (loginProvider === 'email and password' ? password !== '' : true);
    }

    const deleteEmailPassAccount = () => {
        confirmPassword().then(passwordCorrect => {
            if (passwordCorrect) {
                props.confirmModal(
                    "Are you sure you want to delete your account?",
                    () => props.deleteAccount(password)
                )
            } else {
                setPasswordError('wrong password')
            }
        })
    }

    const deleteSocialAccount = () => {
        props.confirmModal(
            "Are you sure you want to delete your account?",
            () => props.deleteAccount()
        )
    }

    const passwordEntryHandler = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (formIsValid()) {
                deleteEmailPassAccount()
            }
        }
    }

    return (
        <Modal dialogClassName={`${theme}-theme delete-account-form`}
               show={props.shown}
               onHide={() => {
                   setPassword('')
                   props.close()
               }}
               size={'sm'}
        >
            <Modal.Header closeButton>
                <Modal.Title>Account deletion</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {props.deleted ? (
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
                            onInput={(e) => {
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
            </Modal.Body>
            <Modal.Footer className={'justify-content-center'}>
                {props.deleted ? (
                    <Button
                        variant="primary"
                        onClick={props.close}
                        autoFocus
                    >
                        Alright
                    </Button>
                ) : (
                    <>
                        <div className={
                            "loading-flasher " + (props.deletingAccount || confirmingPassword ? 'visible' : '')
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
