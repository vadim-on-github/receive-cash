import {Button, Modal} from "react-bootstrap";
import {useSelector} from "react-redux";
import {closeConfirmModal, runConfirmAction} from '../../state/ui';

export function ConfirmModal() {
    const theme = useSelector((state) => state.theme.theme);
    const shown = useSelector((state) => state.ui.confirmModalShown);
    const text = useSelector((state) => state.ui.confirmModalText);

    return (
        <Modal dialogClassName={`${theme}-theme`} size={'sm'} show={shown}
               onHide={closeConfirmModal}>
            <Modal.Header closeButton>
                <Modal.Title>Confirmation</Modal.Title>
            </Modal.Header>
            <Modal.Body>{text}</Modal.Body>
            <Modal.Footer>
                <Button variant="outline-secondary" onClick={closeConfirmModal}>
                    No
                </Button>
                <Button variant="danger" onClick={() => {
                    runConfirmAction();
                    closeConfirmModal();
                }}>
                    Yes
                </Button>
            </Modal.Footer>
        </Modal>
    );
}
