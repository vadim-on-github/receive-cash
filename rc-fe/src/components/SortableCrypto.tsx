import {useSortable} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {useNavigate, useParams} from "react-router-dom";
import Crypto, {type CryptoProps} from "./Crypto";
import {useAppSelector} from "../state/hooks";
import type {CSSProperties, KeyboardEvent} from 'react';

export interface SortableCryptoProps extends CryptoProps {
    /** the crypto currently dragged, if any */
    draggedCrypto: CryptoProps | null;
}

export default function SortableCrypto(props: SortableCryptoProps) {
    const {pageSlug, cryptoSymbol} = useParams();
    const navigate = useNavigate();
    const savingCryptos = useAppSelector((state) => state.page.savingCryptos);
    const sortingAllowed = !cryptoSymbol && !savingCryptos;
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
    } = useSortable({
        id: props.id,
        disabled: !sortingAllowed
    });

    const style: CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    const open = () => {
        navigate(`/${pageSlug}/${props.symbol.toLowerCase()}`)
    }


    const keyboardEntryHandler = (e: KeyboardEvent<HTMLButtonElement>) => {
        if (props.draggedCrypto === null) {
            const code = (e.keyCode ? e.keyCode : e.which);

            if (code === 13 || code === 32) { // enter or space
                e.preventDefault()
                open();
            }
        }
    }

    /*  const theCont = useRef();
    useEffect(() => {
        theCont.current.childNodes[0].addEventListener('keydown', keyboardEntryHandler)
    }, []);*/

    return (
        <button
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            className={
                'sortable-crypto-card-cont btn w-100 mb-4' +
                (props.draggedCrypto === null ? '' : (props.draggedCrypto.id === props.id ? ' opacity-0 ' : ''))
            }
            onKeyUp={keyboardEntryHandler}
            aria-label={props.name + ' (' + props.symbol + ')'}
        >
            <Crypto
                id={props.id}
                address={props.address}
                icon={props.icon}
                logo={props.logo}
                name={props.name}
                symbol={props.symbol}
                sortable={true}
            />
        </button>
    );
}
