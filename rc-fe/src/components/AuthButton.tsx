import {Button} from "react-bootstrap";
import {SocialIcon} from "./icons/SocialIcon";
import type {AuthOptions} from '../state/auth';
import type {SocialProvider, AuthMethod} from '../types';

export interface AuthButtonProps {
    provider: SocialProvider;
    type: AuthMethod;
    authenticateSocialUser: (options: AuthOptions) => void;
    authenticatingSocialUserAsync?: string | null;
    disabled?: boolean;
}

export function AuthButton(props: AuthButtonProps) {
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
