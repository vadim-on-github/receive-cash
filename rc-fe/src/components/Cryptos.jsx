import {Col, Container, Row} from "react-bootstrap";
import AddCryptoForm from "./AddCryptoForm";
import {useEffect} from "react";
import PropTypes from 'prop-types';
import SortableCryptos from './SortableCryptos';
import {UnsortableCryptos} from "./UnsortableCryptos";
import BrowserTabTitle from "./BrowserTabTitle";

function Cryptos(props) {
    useEffect(() => {
        props.clearNewPageFlds();
    }, []);

    return (
        <Container>
            <BrowserTabTitle
                subtitle={props.pageSlug === 'draft' ? 'New cryptos page' : props.pageTitle}/>
            <Row className={'cryptos-page'}>
                {props.pageSlug === 'draft' || props.loggedInUserIsOwner ? (
                    <>
                        <SortableCryptos {...props}/>
                        <Col xxxxs={12} xxxs={6} md={4} lg={3}>
                            <AddCryptoForm
                                addCrypto={props.addCrypto}
                                theme={props.theme}
                                newCryptoNameError={props.newCryptoNameError}
                                clearNewCryptoNameError={props.clearNewCryptoNameError}
                                logging={props.logging}
                            />
                        </Col>
                    </>
                ) : (
                    <UnsortableCryptos {...props} />
                )}
            </Row>
        </Container>
    );
}

export default Cryptos;
