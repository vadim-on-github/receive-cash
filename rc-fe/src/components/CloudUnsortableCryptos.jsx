import {Col} from "react-bootstrap";
import Crypto from "./Crypto";
import {useEffect} from "react";

export function CloudUnsortableCryptos(props) {
    useEffect(() => {
        if (props.logging) console.log('mounting cloud unsortable cryptos')
        props.allowPageDataListening();
        return () => {
            if (props.logging) console.log('unmounting cloud unsortable cryptos')
            props.disallowPageDataListening();
        };
    }, []);

    return props.cryptos.map(crypto => {
        return (
            <Col xxxxs={6} md={4} lg={3}
                 key={crypto.id}>
                <Crypto
                    name={crypto.name}
                    symbol={crypto.symbol}
                    address={crypto.address}
                    logo={crypto.logo}
                    icon={crypto.icon}
                    theme={props.theme}
                    // ref={crypto.ref}
                    id={crypto.id}
                    pageSlug={props.pageSlug}
                    allCryptos={props.cryptos}
                    updateCrypto={props.updateCrypto}
                    deleteCrypto={props.deleteCrypto}
                    loggedInUserIsOwner={props.loggedInUserIsOwner}
                    requestedCrypto={props.requestedCrypto}
                    navigate={props.navigate}
                    updating={props.cryptoBeingAddedAsync === crypto.id}
                />
            </Col>
        )
    });
}
