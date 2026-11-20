import {Col} from "react-bootstrap";
import {useEffect} from "react";
import {useParams} from "react-router-dom";
import Crypto from "./Crypto";
import {LOGGING} from '../state/store';
import {loadLocalCryptos} from '../state/cryptos';
import {allowPageDataListening, disallowPageDataListening} from '../state/cryptos';
import {useAppSelector} from "../state/hooks";

export function UnsortableCryptos() {
    // the draft page reads its cryptos from localStorage, every other page
    // listens to Firestore live updates
    const {pageSlug} = useParams();
    const isDraft = pageSlug === 'draft';
    const cryptos = useAppSelector((state) => state.page.cryptos);

    useEffect(() => {
        if (isDraft) {
            if (LOGGING) console.log('mounting local unsortable cryptos');
            loadLocalCryptos();
            return () => {
                if (LOGGING) console.log('unmounting local unsortable cryptos');
            };
        }
        if (LOGGING) console.log('mounting cloud unsortable cryptos');
        allowPageDataListening();
        return () => {
            if (LOGGING) console.log('unmounting cloud unsortable cryptos');
            disallowPageDataListening();
        };
    }, [isDraft]);

    return cryptos.map(crypto => {
        return (
            <Col xxxxs={6} md={4} lg={3}
                 key={crypto.id}>
                <Crypto
                    name={crypto.name}
                    symbol={crypto.symbol}
                    address={crypto.address}
                    logo={crypto.logo}
                    icon={crypto.icon}
                    id={crypto.id}
                />
            </Col>
        );
    });
}
