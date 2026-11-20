import {Col} from "react-bootstrap";
import SortableCrypto from "./SortableCrypto";
import {useEffect} from "react";
import {usePage} from '../context';

export function CloudSortableCryptos({draggedCrypto}) {
    const {cryptos, logging, allowPageDataListening, disallowPageDataListening} = usePage();

    useEffect(() => {
        if (logging) console.log('mounting cloud sortable cryptos')
        allowPageDataListening();
        return () => {
            if (logging) console.log('unmounting cloud sortable cryptos')
            disallowPageDataListening();
        };
    }, []);

    return cryptos.map((crypto) =>
        <Col xxxxs={6} md={4} lg={3}
             key={crypto.id}
        >
            <SortableCrypto
                id={crypto.id}
                address={crypto.address}
                icon={crypto.icon}
                logo={crypto.logo}
                name={crypto.name}
                symbol={crypto.symbol}
                draggedCrypto={draggedCrypto}
            />
        </Col>
    )
}
