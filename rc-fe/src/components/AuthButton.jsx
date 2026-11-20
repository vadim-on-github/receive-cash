import {Button} from "react-bootstrap";
import {SocialIcon} from "./icons/SocialIcon";

export function AuthButton(props) {
    const loginWithAuthProvider = () => {
        props.authenticateSocialUser({
            provider: props.provider,
            type: props.type
        });
    }

    return (
        <Button
            className={
                'authProvider social-button ' +
                (props.provider === props.authenticatingSocialUserAsync ? 'authenticating' : "")
            }
            disabled={props.disabled || props.authenticatingSocialUserAsync !== null}
            variant={'primary'}
            onClick={loginWithAuthProvider}
        >
            <SocialIcon network={props.provider}/>
        </Button>
    );
}
