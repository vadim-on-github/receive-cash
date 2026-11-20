import {Col} from "react-bootstrap";
import Crypto from "./Crypto";
import {useEffect} from "react";
import {usePage} from '../context';

export function LocalUnsortableCryptos() {
    const {cryptos, logging, loadLocalCryptos} = usePage();

    useEffect(() => {
        if (logging) console.log('mounting local unsortable cryptos')
        loadLocalCryptos();
        return () => {
            if (logging) console.log('unmounting local unsortable cryptos')
        };
    }, []);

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
        )
    });
}
