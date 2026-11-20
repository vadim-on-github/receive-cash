import {Col, Container, Row} from "react-bootstrap";
import AddCryptoForm from "./AddCryptoForm";
import {useEffect} from "react";
import PropTypes from 'prop-types';
import SortableCryptos from './SortableCryptos';
import {UnsortableCryptos} from "./UnsortableCryptos";
import BrowserTabTitle from "./BrowserTabTitle";
import {usePage} from '../context';

function Cryptos() {
    const {pageSlug, userPageTitle, loggedInUserIsOwner, clearNewPageFlds} = usePage();

    useEffect(() => {
        clearNewPageFlds();
    }, []);

    return (
        <Container>
            <BrowserTabTitle
                subtitle={pageSlug === 'draft' ? 'New cryptos page' : userPageTitle}/>
            <Row className={'cryptos-page'}>
                {pageSlug === 'draft' || loggedInUserIsOwner ? (
                    <>
                        <SortableCryptos/>
                        <Col xxxxs={12} xxxs={6} md={4} lg={3}>
                            <AddCryptoForm/>
                        </Col>
                    </>
                ) : (
                    <UnsortableCryptos/>
                )}
            </Row>
        </Container>
    );
}

export default Cryptos;
