import {Col} from "react-bootstrap";
import Crypto from "./Crypto";
import {useEffect} from "react";
import {usePage} from '../context';

export function CloudUnsortableCryptos() {
    const {cryptos, logging, allowPageDataListening, disallowPageDataListening} = usePage();

    useEffect(() => {
        if (logging) console.log('mounting cloud unsortable cryptos')
        allowPageDataListening();
        return () => {
            if (logging) console.log('unmounting cloud unsortable cryptos')
            disallowPageDataListening();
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
