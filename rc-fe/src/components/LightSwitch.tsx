import {LampIcon} from "./icons/LampIcon";
import {Button} from "react-bootstrap";

export interface LightSwitchProps {
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
}

export function LightSwitch(props: LightSwitchProps) {
    return <Button className="theme-switcher" variant={'link'}
                   onClick={props.onClick}>
        <LampIcon/>
    </Button>;
}
