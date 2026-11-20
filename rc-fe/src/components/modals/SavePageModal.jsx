import {Button, Modal} from "react-bootstrap";
import {useSelector} from "react-redux";
import {NewPageFlds} from "../NewPageFlds";
import {closeSavePageModal} from '../../state/ui';
import {saveOpenedDraftPage} from '../../state/pages';

function SavePageModal() {
    const theme = useSelector((state) => state.theme.theme);
    const opened = useSelector((state) => state.ui.savePageModalOpened);
    const saving = useSelector((state) => state.userPages.savingPage);
    const {newPageTitle: title, newPageSlug: slug, slugBeingSavedAlreadyExists} =
        useSelector((state) => state.userPages);

    const handleFldKeyboardEntry = (e) => {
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
