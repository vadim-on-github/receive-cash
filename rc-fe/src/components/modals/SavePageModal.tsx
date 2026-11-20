import {Button, Modal} from "react-bootstrap";
import {NewPageFlds} from "../NewPageFlds";
import {closeSavePageModal} from '../../state/ui';
import {saveOpenedDraftPage} from '../../state/pages';
import {useAppSelector} from "../../state/hooks";
import type {KeyboardEvent} from 'react';

function SavePageModal() {
    const theme = useAppSelector((state) => state.theme.theme);
    const opened = useAppSelector((state) => state.ui.savePageModalOpened);
    const saving = useAppSelector((state) => state.userPages.savingPage);
    const {newPageTitle: title, newPageSlug: slug} =
        useAppSelector((state) => state.userPages);

    const handleFldKeyboardEntry = (e: KeyboardEvent<HTMLInputElement>) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (title.trim() !== '' && slug !== '') {
                saveOpenedDraftPage()
            }
        }
    }

    return (
        <Modal show={opened}
               dialogClassName={`${theme}-theme save-page-form ` + (
                   saving ? 'creating-page' : ''
               )}
               onHide={closeSavePageModal}
        >
            <Modal.Header closeButton>
                <Modal.Title>
                    Saving your page
                </Modal.Title>
            </Modal.Header>
            <Modal.Body className='text-center'>
                <NewPageFlds
                    handleFldKeyboardEntry={handleFldKeyboardEntry}
                    autoFocusOnTitle={true}
                />
            </Modal.Body>
            <Modal.Footer className={'justify-content-center'}>
                <Button
                    type='button'
                    variant='success'
                    disabled={!window.localStorage.getItem('cryptos') || title === '' || slug === '' || saving}
                    onClick={saveOpenedDraftPage}
                    className={saving ? 'loading' : ''}
                >
                    Save
                </Button>
            </Modal.Footer>
        </Modal>
    )
}

export default SavePageModal;
