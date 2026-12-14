import {SocialIcon} from "./icons/SocialIcon";
import {Dropdown} from "react-bootstrap";
import {getShareLink, type ShareLinkConfig} from "./ShareButton";
import type {SocialNetwork} from "../types";

export interface ShareDropdownItemProps {
    network: SocialNetwork;
    link?: string;
    text?: string;
}

function ShareDropdownItem(props: ShareDropdownItemProps) {
    const config: ShareLinkConfig = {network: props.network};
    if (props.link) {
        config.link = props.link;
    }
    if (props.text) {
        config.text = props.text;
    }
    return (
        <Dropdown.Item href={getShareLink(config)} className={'social-dropdown-item'} target={'_blank'} rel={'noopener noreferrer'}>
            <SocialIcon network={props.network} className={'me-2'}/> {props.network}
        </Dropdown.Item>
    );
}

export default ShareDropdownItem;
