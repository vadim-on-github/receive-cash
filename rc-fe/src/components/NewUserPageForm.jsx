import {Button, Card, Form} from "react-bootstrap";
import {NewPageFlds} from "./NewPageFlds";
import {useEffect} from "react";
import {useTheme} from '../context';

export function NewUserPageForm(props) {
    const {theme} = useTheme();

    useEffect(() => {
        props.clearFlds();
    }, []);

    const handleFldKeyboardEntry = (e) => {
        const code = (e.keyCode ? e.keyCode : e.which);
        if (code === 13) { //Enter
            if (props.title.trim() !== '' && props.slug !== '') {
                props.save()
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
                    title={props.title}
                    slug={props.slug}
                    setTitle={props.setTitle}
                    setSlug={props.setSlug}
                    handleFldKeyboardEntry={handleFldKeyboardEntry}
                    slugAlreadyExists={props.slugAlreadyExists}
                />
                <div className='text-center mt-3'>
                    <Button
                        variant="success"
                        type='button'
                        disabled={props.title.trim() === '' || props.slug === '' || props.saving}
                        onClick={props.save}
                        className={props.saving ? 'loading' : ''}
                    >Create</Button>
                </div>
            </Card.Body>
        </Card>
    );
}
