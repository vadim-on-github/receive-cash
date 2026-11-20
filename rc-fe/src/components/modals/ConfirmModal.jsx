import {Button, Modal} from "react-bootstrap";
import {useTheme} from '../../context';

export function ConfirmModal(props) {
    const {theme} = useTheme();
    return (
        <Modal dialogClassName={`${theme}-theme`} size={'sm'} show={props.shown}
               onHide={props.close}>
            <Modal.Header closeButton>
                <Modal.Title>Confirmation</Modal.Title>
            </Modal.Header>
            <Modal.Body>{props.text}</Modal.Body>
            <Modal.Footer>
                <Button variant="outline-secondary" onClick={props.close}>
                    No
                </Button>
                <Button variant="danger" onClick={() => {
                    props.action();
                    props.close();
                }}>
                    Yes
                </Button>
            </Modal.Footer>
        </Modal>
    );
}
