import {useParams} from "react-router-dom";
import {useAppSelector} from "../state/hooks";
import SortableCryptos from './SortableCryptos';
import {UnsortableCryptos} from "./UnsortableCryptos";
import BrowserTabTitle from "./BrowserTabTitle";
import AddCryptoForm from "./AddCryptoForm";
import {Col, Container, Row} from "react-bootstrap";
import {clearNewPageFlds} from '../state/pages';
import {useEffect} from "react";

function Cryptos() {
    const {pageSlug} = useParams();
    const userPageTitle = useAppSelector((state) => state.page.userPageTitle);
    const cryptosOwner = useAppSelector((state) => state.page.cryptosOwner);
    const loggedInUser = useAppSelector((state) => state.account.loggedInUser);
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
