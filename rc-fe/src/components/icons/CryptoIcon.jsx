import {OverlayTrigger, Tooltip} from "react-bootstrap";

export function CryptoIcon(props) {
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
