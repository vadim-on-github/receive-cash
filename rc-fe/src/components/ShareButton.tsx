import {SocialIcon} from "./icons/SocialIcon";
import {Button} from "react-bootstrap";
import type {SocialNetwork} from "../types";

export interface ShareLinkConfig {
    network: SocialNetwork;
    link?: string;
    text?: string;
}

export function getShareLink(config: ShareLinkConfig): string | undefined {
    // config.link = config.link.replace('/', '%2F');
    if (config.network === 'Facebook') {
        return encodeURI(`https://www.facebook.com/sharer/sharer.php?${config.link ? `u=${config.link}&` : ''}${config.text ? `t=${config.text}` : ''}`);
    } else if (config.network === 'Twitter') {
        return encodeURI(`https://twitter.com/intent/tweet?${config.link ? `url=${config.link}&` : ''}${config.text ? `text=${config.text}` : ''}`);
    } else if (config.network === 'LinkedIn') {
        return encodeURI(`https://www.linkedin.com/shareArticle?${config.link ? `url=${config.link}&` : ''}${config.text ? `summary=${config.text}` : ''}`);
    } else if (config.network === 'Telegram') {
        return encodeURI(`https://t.me/share/url?${config.link ? `url=${config.link}&` : ''}${config.text ? `text=${config.text}` : ''}`)
    } else if (config.network === 'WhatsApp') {
        return encodeURI(`https://api.whatsapp.com/send?text=${config.text ? `${config.text}` : ''} ${config.link ? `${config.link}` : ''}`)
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
            className={'social-button'}
            disabled={props.disabled}
        >
            <SocialIcon network={props.network}/>
        </Button>
    );
}

export default ShareButton;
