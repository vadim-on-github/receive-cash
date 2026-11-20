import {Col, Container, Row} from "react-bootstrap";
import AddCryptoForm from "./AddCryptoForm";
import {useEffect} from "react";
import {useParams} from "react-router-dom";
import {useSelector} from "react-redux";
import SortableCryptos from './SortableCryptos';
import {UnsortableCryptos} from "./UnsortableCryptos";
import BrowserTabTitle from "./BrowserTabTitle";
import {clearNewPageFlds} from '../state/pages';

function Cryptos() {
    const {pageSlug} = useParams();
    const userPageTitle = useSelector((state) => state.page.userPageTitle);
    const cryptosOwner = useSelector((state) => state.page.cryptosOwner);
    const loggedInUser = useSelector((state) => state.account.loggedInUser);
    const loggedInUserIsOwner = cryptosOwner !== '' && loggedInUser !== '' && cryptosOwner === loggedInUser;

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
