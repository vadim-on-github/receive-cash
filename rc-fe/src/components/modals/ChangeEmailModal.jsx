import {Alert, Button, Form, Modal} from "react-bootstrap";
import {useState} from "react";
import {useTheme} from '../../context';

export function ChangeEmailModal(props) {
    const {theme} = useTheme();
    const [currentEmail, setCurrentEmail] = useState('');
    const [newEmail, setNewEmail] = useState('');
    const [newEmailRepeated, setNewEmailRepeated] = useState('');
    const [newEmailRepeatedError, setNewEmailRepeatedError] = useState('');
    const [password, setPassword] = useState('');

    const saveNewEmail = () => {
        //check if new emails match
        if (newEmail !== newEmailRepeated) {
            setNewEmailRepeatedError('Emails do not match')
            return
        }

        //save the email
        props.saveNewEmail(currentEmail, newEmail, password);
    }

    const resetFlds = () => {
        setCurrentEmail('');
        setNewEmail('');
        setNewEmailRepeated('');
        setNewEmailRepeatedError('');
        setPassword('');
    }

    const enterKeyHandler = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);

        if (code === 13) { //Enter keycode
            if (formIsFilled()) {
                saveNewEmail()
            }
        }
    }

    const formIsFilled = () => {
        return !(
            currentEmail === '' ||
            newEmail === '' ||
            newEmailRepeated === '' ||
            password === '' ||
            props.changingEmail
        )
    }

    return (
        <Modal
            dialogClassName={`change-email-modal ${theme}-theme`}
            show={props.shown}
            onHide={() => {
                if (!props.changingEmail) {
                    resetFlds();
                    props.forgetEmailWasChanged();
                    props.clearError();
                    props.clearCurrEmailError();
                    props.clearNewEmailError();
                    props.clearPasswordError();
                    props.close()
                }
            }}
            size={'sm'}
        >
            <Modal.Header closeButton>
                <Modal.Title>Change email</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {!props.emailChanged ? (
                    <>
                        <Form.Control
                            placeholder={'Current email'}
                            onInput={(e) => {
                                props.clearCurrEmailError();
                                setCurrentEmail(e.currentTarget.value)
                            }}
                            onKeyUp={enterKeyHandler}
                            autoFocus
                        />
                        {props.currEmailError !== '' ? (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {props.currEmailError}
                            </Form.Text>
                        ) : ''}

                        <Form.Control
                            className={'mt-3'}
                            placeholder={'New email'}
                            onInput={(e) => {
                                props.clearNewEmailError();
                                setNewEmail(e.currentTarget.value)
                                setNewEmailRepeatedError('')
                            }}
                            onKeyUp={enterKeyHandler}
                        />
                        {props.newEmailError !== '' ? (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {props.newEmailError}
                            </Form.Text>
                        ) : ''}

                        <Form.Control
                            className={'mt-3'}
                            placeholder={'New email repeated'}
                            onInput={(e) => {
                                props.clearNewEmailError();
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
                            onInput={(e) => {
                                props.clearPasswordError();
                                setPassword(e.currentTarget.value)
                            }}
                            onKeyUp={enterKeyHandler}
                        />
                        {props.passwordError ? (
                            <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                {props.passwordError}
                            </Form.Text>
                        ) : ''}
                    </>
                ) : ''}

                {props.error !== '' ? (
                    <Alert variant={"danger"} className={'mb-0 mt-4'}>{props.changeEmailError}</Alert>
                ) : ''}
                {props.emailChanged ? (
                    <Alert variant={"success"} className={'mb-0'}>Your email has been changed</Alert>
                ) : ''}
            </Modal.Body>
            <Modal.Footer className={'justify-content-center'}>
                {props.emailChanged ? (
                    <Button variant="primary" autoFocus onClick={() => {
                        resetFlds();
                        props.forgetEmailWasChanged();
                        props.close()
                    }}>
                        Great!
                    </Button>
                ) : (
                    <Button
                        variant="success"
                        onClick={saveNewEmail}
                        disabled={!formIsFilled()}
                        className={props.changingEmail ? 'loading' : ''}
                    >
                        Change
                    </Button>
                )}

            </Modal.Footer>
        </Modal>
    );
}
