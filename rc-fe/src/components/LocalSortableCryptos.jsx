import {Col} from "react-bootstrap";
import SortableCrypto from "./SortableCrypto";
import {useEffect} from "react";
import {usePage} from '../context';

export function LocalSortableCryptos({draggedCrypto}) {
    const {cryptos, logging, loadLocalCryptos} = usePage();

    useEffect(() => {
        if (logging) console.log('mounting local sortable cryptos')
        loadLocalCryptos();
        return () => {
            if (logging) console.log('unmounting local sortable cryptos')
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
