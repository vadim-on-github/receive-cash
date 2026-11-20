import Modal from "react-bootstrap/Modal";
import {Button, Col, Row} from "react-bootstrap";
import {useState} from "react";
import ShareButton from "../ShareButton";
import CopyToClipboard from 'react-copy-to-clipboard';
import {useAppSelector} from "../../state/hooks";

export interface UserPageSharingModalProps {
    opened?: boolean;
    pageSlug?: string;
    pageTitle?: string;
    closeSharingModal?: () => void;
}

function UserPageSharingModal(props: UserPageSharingModalProps) {
    const theme = useAppSelector((state) => state.theme.theme);
    const [linkCopied, setLinkCopied] = useState(false);

    return (
        <Modal show={props.opened} dialogClassName={`${theme}-theme`}
               onHide={props.closeSharingModal}>
            <Modal.Header closeButton>
                <Modal.Title>Share your page</Modal.Title>
            </Modal.Header>
            <Modal.Body className='text-center'>
                <Row className='justify-content-center'>
                    {(['Facebook', 'Twitter', 'LinkedIn', 'Telegram', 'WhatsApp'] as const).map(provider => {
                        return (
                            <Col xxxxs={2} key={provider}>
                                <ShareButton network={provider}
                                             link={import.meta.env.VITE_SITE_URL + '/' + props.pageSlug}
                                             text={props.pageTitle}/>
                            </Col>
                        )
                    })}
                </Row>

                <div className="d-grid gap-2 mt-4">
                    <CopyToClipboard text={import.meta.env.VITE_SITE_URL + '/' + props.pageSlug}
                                     onCopy={() => {
                                         setLinkCopied(true);
                                         setTimeout(() => {
                                             setLinkCopied(false)
                                         }, 2000);
                                     }}
                    >
                        <Button
                            variant={linkCopied ? 'success' : 'secondary'}>{linkCopied ? 'Copied!' : 'Copy link'}</Button>
                    </CopyToClipboard>
                </div>
            </Modal.Body>
        </Modal>
    );
}

export default UserPageSharingModal;
