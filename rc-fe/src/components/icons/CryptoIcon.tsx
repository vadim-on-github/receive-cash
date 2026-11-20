import {OverlayTrigger, Tooltip} from "react-bootstrap";

export interface CryptoIconProps {
    src?: string;
    name: string;
}

export function CryptoIcon(props: CryptoIconProps) {
    const tooltipPlacement = 'bottom';
    return (
        <OverlayTrigger
            placement={tooltipPlacement}
            overlay={
                <Tooltip id={`tooltip-${tooltipPlacement}`}>
                    {props.name}
                </Tooltip>
            }
            trigger={['hover', 'focus']}>
            <img src={props.src}
                 alt={props.name}
                 className={'crypto'}
            />
        </OverlayTrigger>
    )
}
