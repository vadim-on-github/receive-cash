import {Form, InputGroup} from "react-bootstrap";

export function NewPageFlds(props) {
    return <>
        <Form.Control
            type="text"
            placeholder={"Page Title"}
            onInput={props.setTitle}
            value={props.title}
            onKeyUp={props.handleFldKeyboardEntry}
            autoFocus={props.autoFocusOnTitle}
        />
        <InputGroup className="mt-3">
            <InputGroup.Text id="url_addon">
                {import.meta.env.VITE_SITE_URL}/
            </InputGroup.Text>
            <Form.Control
                placeholder="page-name"
                onInput={props.setSlug}
                aria-describedby="url_addon"
                value={props.slug}
                onKeyUp={props.handleFldKeyboardEntry}
            />
        </InputGroup>
        <Form.Text
            className={`${props.slugAlreadyExists ? 'd-block' : 'hidden'} text-danger text-start text-input-error`}>
            Page with this link already exists
        </Form.Text>
    </>;
}
