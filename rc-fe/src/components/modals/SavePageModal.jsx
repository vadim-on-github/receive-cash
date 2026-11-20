import {Button, Modal} from "react-bootstrap";
import {NewPageFlds} from "../NewPageFlds";
import {useTheme} from '../../context';

function SavePageModal(props) {
    const {theme} = useTheme();
    const handleFldKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (props.title.trim() !== '' && props.slug !== '') {
                props.save()
            }
        }
    }

    return (
        <Modal show={props.opened}
               dialogClassName={`${theme}-theme save-page-form ` + (
                   props.saving ? 'creating-page' : ''
               )}
               onHide={props.close}
        >
            <Modal.Header closeButton>
                <Modal.Title>
                    Saving your page
                </Modal.Title>
            </Modal.Header>
            <Modal.Body className='text-center'>
                <NewPageFlds
                    title={props.title}
                    slug={props.slug}
                    setTitle={props.setTitle}
                    setSlug={props.setSlug}
                    handleFldKeyboardEntry={handleFldKeyboardEntry}
                    slugAlreadyExists={props.slugAlreadyExists}
                    autoFocusOnTitle={true}
                />
            </Modal.Body>
            <Modal.Footer className={'justify-content-center'}>
                <Button
                    type='button'
                    variant='success'
                    disabled={!window.localStorage.getItem('cryptos') || props.title === '' || props.slug === '' || props.saving}
                    onClick={props.save}
                    className={props.saving ? 'loading' : ''}
                >
                    Save
                </Button>
            </Modal.Footer>
        </Modal>
    )
}

export default SavePageModal;
