import {Col} from "react-bootstrap";
import SortableCrypto from "./SortableCrypto";
import {useEffect} from "react";

export function CloudSortableCryptos(props) {
    useEffect(() => {
        if (props.logging) console.log('mounting cloud sortable cryptos')
        props.allowPageDataListening();
        return () => {
            if (props.logging) console.log('unmounting cloud sortable cryptos')
            props.disallowPageDataListening();
        };
    }, []);

    return props.cryptos.map((crypto) =>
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
                beingDragged={false}
                scale={1}
                // ref={crypto.ref}
                updating={props.cryptoBeingAddedAsync === crypto.id}
                draggedCrypto={props.draggedCrypto}
                theme={props.theme}
                pageSlug={props.pageSlug}
                allCryptos={props.cryptos}
                updateCrypto={props.updateCrypto}
                deleteCrypto={props.deleteCrypto}
                loggedInUserIsOwner={props.loggedInUserIsOwner}
                requestedCrypto={props.requestedCrypto}
                navigate={props.navigate}
                sortingAllowed={props.sortingAllowed}
            />
        </Col>
    )
}
