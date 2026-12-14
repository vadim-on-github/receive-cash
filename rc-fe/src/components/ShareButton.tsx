import {SocialIcon} from "./icons/SocialIcon";
import {Button} from "react-bootstrap";
import type {SocialNetwork} from "../types";

export interface ShareLinkConfig {
    network: SocialNetwork;
    link?: string;
    text?: string;
}

export function getShareLink(config: ShareLinkConfig): string | undefined {
    // each value is component-encoded via URLSearchParams, not whole-URL
    // encoded via encodeURI: an "&" in a link or title must stay a value
    // character, never become a new parameter (audit #17)
    const params = new URLSearchParams();
    if (config.network === 'Facebook') {
        if (config.link) params.set('u', config.link);
        if (config.text) params.set('t', config.text);
        return `https://www.facebook.com/sharer/sharer.php?${params}`;
    } else if (config.network === 'Twitter') {
        if (config.link) params.set('url', config.link);
        if (config.text) params.set('text', config.text);
        return `https://twitter.com/intent/tweet?${params}`;
    } else if (config.network === 'LinkedIn') {
        if (config.link) params.set('url', config.link);
        if (config.text) params.set('summary', config.text);
        return `https://www.linkedin.com/shareArticle?${params}`;
    } else if (config.network === 'Telegram') {
        if (config.link) params.set('url', config.link);
        if (config.text) params.set('text', config.text);
        return `https://t.me/share/url?${params}`;
    } else if (config.network === 'WhatsApp') {
        // WhatsApp takes a single combined text
        if (config.text || config.link) {
            params.set('text', [config.text, config.link].filter(Boolean).join(' '));
        }
        return `https://api.whatsapp.com/send?${params}`;
    }
}

export interface ShareButtonProps {
    network: SocialNetwork;
    link?: string;
    text?: string;
    disabled?: boolean;
}

function ShareButton(props: ShareButtonProps) {
    const config: ShareLinkConfig = {network: props.network};
    if (props.link) {
        config.link = props.link;
    }
    if (props.text) {
        config.text = props.text;
    }
    return (
        <Button
            variant='link'
            href={getShareLink(config)}
            target={'_blank'}
            rel={'noopener noreferrer'}
            className={'social-button'}
            disabled={props.disabled}
        >
            <SocialIcon network={props.network}/>
        </Button>
    );
}

export default ShareButton;
