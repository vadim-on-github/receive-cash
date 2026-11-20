import {Form, InputGroup} from "react-bootstrap";
import {useSelector} from "react-redux";
import {setNewPageTitle, setNewPageSlug} from '../state/pages';

export function NewPageFlds({handleFldKeyboardEntry, autoFocusOnTitle}) {
    const {newPageTitle: title, newPageSlug: slug, slugBeingSavedAlreadyExists} =
        useSelector((state) => state.userPages);

    return <>
        <Form.Control
            type="text"
            placeholder={"Page Title"}
            onInput={setNewPageTitle}
            value={title}
            onKeyUp={handleFldKeyboardEntry}
            autoFocus={autoFocusOnTitle}
        />
        <InputGroup className="mt-3">
            <InputGroup.Text id="url_addon">
                {import.meta.env.VITE_SITE_URL}/
            </InputGroup.Text>
            <Form.Control
                placeholder="page-name"
                onInput={setNewPageSlug}
                aria-describedby="url_addon"
                value={slug}
                onKeyUp={handleFldKeyboardEntry}
            />
        </InputGroup>
        <Form.Text
            className={`${slugBeingSavedAlreadyExists ? 'd-block' : 'hidden'} text-danger text-start text-input-error`}>
            Page with this link already exists
        </Form.Text>
    </>;
}
