import {Alert, Button, Form, Modal} from "react-bootstrap";
import {useEffect, useRef, useState} from "react";
import {useSelector} from "react-redux";
import {
  clearChangePasswordError,
  forgetPasswordWasChanged,
  saveNewPassword,
} from '../../state/accountSecurity';
import {closeChangePasswordModal} from '../../state/ui';

export function ChangePasswordModal() {
    const theme = useSelector((state) => state.theme.theme);
    const shown = useSelector((state) => state.ui.changePasswordModalShown);
    const {passwordChanged: changed, changePasswordError: error, passwordChanging: changing} =
        useSelector((state) => state.account);
    const okBtnRef = useRef(null);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [newPasswordRepeated, setNewPasswordRepeated] = useState('');
    const [newPasswordRepeatedError, setNewPasswordRepeatedError] = useState('');

    useEffect(() => {
        if (changed) {
            okBtnRef.current.focus();
        }
    });

    const save = () => {
        //check if new passwords match
        if (newPassword === newPasswordRepeated) {
            setNewPasswordRepeatedError('')
        } else {
            setNewPasswordRepeatedError('Passwords do not match');
            return
        }

        //save the password
        saveNewPassword(currentPassword, newPassword);
    }

    const resetFlds = () => {
        setCurrentPassword('');
        setNewPassword('');
        setNewPasswordRepeated('');
        setNewPasswordRepeatedError('');
    }

    const formIsFilled = () => {
        return !(
            currentPassword === '' ||
            newPassword === '' ||
            newPasswordRepeated === ''
        )
    }

    const fldKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter keycode
            if (formIsFilled()) {
                save();
            }
        }
    };

    return (
        <Modal
            dialogClassName={`${theme}-theme`}
            show={shown}
            onHide={() => {
                resetFlds();
                forgetPasswordWasChanged();
                clearChangePasswordError();
                setNewPasswordRepeatedError('');
                closeChangePasswordModal()
            }}
            size={'sm'}
        >
            <Modal.Header closeButton>
                <Modal.Title>Change password</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {!changed ? (
                    <>
                        <Form.Control
                            type="password"
                            placeholder={'Current password'}
                            autoFocus
                            onInput={(e) => {
                                clearChangePasswordError();
                                setCurrentPassword(e.currentTarget.value)
                            }}
                            onKeyUp={fldKeyboardEntry}
                        />
                        {error === 'Current password incorrect' ? (
                            <>
                                <Form.Text className={`d-block text-danger text-start text-input-error`}>
                                    {error}
                                </Form.Text>
                            </>
                        ) : ''}

                        <Form.Control
                            type="password"
                            className={'mt-3'}
                            placeholder={'New password'}
                            onInput={(e) => {
                                setNewPassword(e.currentTarget.value)
                                setNewPasswordRepeatedError('')
                            }}
                            onKeyUp={fldKeyboardEntry}
                        />

                        <Form.Control
                            type="password"
                            className={'mt-3'}
                            placeholder={'New password repeated'}
                            onInput={(e) => {
                                setNewPasswordRepeated(e.currentTarget.value)
                                setNewPasswordRepeatedError('')
                            }}
                            onKeyUp={fldKeyboardEntry}
                        />
                        {newPasswordRepeatedError !== '' ? (
                            <Form.Text
                                className={`d-block text-danger text-start text-input-error`}>
                                {newPasswordRepeatedError}
                            </Form.Text>
                        ) : ''}
                    </>
                ) : ''}

                {error !== '' && error !== 'Current password incorrect' ? (
                    <Alert variant={"danger"} className={'mb-0 mt-4'}>{error}</Alert>
                ) : ''}
                {changed ? (
                    <Alert variant={"success"} className={'mb-0'}>Your password has been changed</Alert>
                ) : ''}
            </Modal.Body>
            <Modal.Footer className={'justify-content-center'}>
                {changed ? (
                    <Button
                        variant="primary"
                        autoFocus
                        ref={okBtnRef}
                        onClick={() => {
                            resetFlds();
                            forgetPasswordWasChanged();
                            clearChangePasswordError();
                            closeChangePasswordModal()
                        }}
                    >
                        Okay
                    </Button>
                ) : (
                    <>
                        <Button
                            variant="success"
                            className={changing ? 'loading' : ''}
                            disabled={!formIsFilled() || changing}
                            onClick={save}
                        >
                            Change
                        </Button>
                    </>
                )}

            </Modal.Footer>
        </Modal>
    );
}
