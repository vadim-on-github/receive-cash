import Jumbotron from "./Jumbotron";
import {Button} from "react-bootstrap";
import {useNavigate} from "react-router-dom";
import {useAppSelector} from "../state/hooks";
import type {JumbotronProps} from '../types';

function Home() {
    const theme = useAppSelector((state) => state.theme.theme);
    const navigate = useNavigate();
    const contProps: Pick<JumbotronProps, 'img' | 'imgForNarrowerVP' | 'imgForNarrowestVP'> = {}

    contProps.img = {
        src: `img/intro1-${theme}.webp`,
    }
    contProps.imgForNarrowerVP = {
        src: `img/intro-${theme}.webp`,
    }
    contProps.imgForNarrowestVP = {
        src: `img/intro2-${theme}.webp`,
        alt: "One crypto's address with QR code floats above other cryptos' logos",
        hwPercent: 81
    }

    return (
        <>
            <Jumbotron
                theme={theme}
                title={
                    <>
                        <span className={'text-nowrap'}>Easily view & share</span>
                        <span> </span>
                        <span className={'text-nowrap'}>crypto addresses</span>
                    </>
                }
                description={
                    `The goal is to eliminate economic barriers and increase the adoption of cryptocurrency by easing
                         and accelerating the sending and receiving of money in person and remotely`
                }
                {...contProps}
                id={'main-intro'}
                actions={
                    <Button
                        size={'lg'}
                        variant={'primary'}
                        type={'button'}
                        onClick={() => {
                            navigate('/draft')
                        }}
                    >
                        Create a page of cryptos
                    </Button>
                }
            >
            </Jumbotron>
            <Jumbotron
                theme={theme}
                title={"Live updates"}
                id={'live-updates-info'}
                description={
                    `Anytime a page owner adds, removes, or changes cryptocurrency addresses, live updates are sent to
                        wherever the page is being viewed`
                }
            >
            </Jumbotron>
        </>
    )
}

export default Home;
