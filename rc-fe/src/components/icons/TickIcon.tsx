export interface TickIconProps {
    width?: number;
    height?: number;
    color?: string;
    className?: string;
}

export function TickIcon(props: TickIconProps) {
    // width/height default to undefined: the original produced "undefinedpx",
    // an invalid CSS value the browser ignores so the stylesheet sizes the svg
    return <svg xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 512 512"
                style={{
                    width: props.width! + 'px',
                    height: props.height! + 'px'
                }}
                className={props.className}
    >
        <path fill={props.color === 'green' ? '#198754' : ''}
              d="M470.6 105.4c12.5 12.5 12.5 32.8 0 45.3l-256 256c-12.5 12.5-32.8 12.5-45.3 0l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0L192 338.7 425.4 105.4c12.5-12.5 32.8-12.5 45.3 0z"/>
    </svg>;
}
