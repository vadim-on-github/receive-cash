import {Button, Card, Form} from "react-bootstrap";
import {NewPageFlds} from "./NewPageFlds";
import {useEffect} from "react";
import {useSelector} from "react-redux";
import {clearNewPageFlds, saveNewEmptyPage} from '../state/pages';

export function NewUserPageForm() {
    const theme = useSelector((state) => state.theme.theme);
    const {newPageTitle: title, newPageSlug: slug, savingPage: saving, slugBeingSavedAlreadyExists} =
        useSelector((state) => state.userPages);

    useEffect(() => {
        clearNewPageFlds();
    }, []);

    const handleFldKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (title.trim() !== '' && slug !== '') {
                saveNewEmptyPage()
            }
        }
    }

    return (
        <Card bg={theme} text={theme === "light" ? "dark" : "white"} className='mb-4'>
            <Card.Header as='h5' className={"text-center"}>
                New cryptos page
            </Card.Header>
            <Card.Body>
                <NewPageFlds
                    handleFldKeyboardEntry={handleFldKeyboardEntry}
                />
                <div className='text-center mt-3'>
                    <Button
                        variant="success"
                        type='button'
                        disabled={title.trim() === '' || slug === '' || saving}
                        onClick={saveNewEmptyPage}
                        className={saving ? 'loading' : ''}
                    >Create</Button>
                </div>
            </Card.Body>
        </Card>
    );
}
