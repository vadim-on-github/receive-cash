import {Col, Container, Row} from "react-bootstrap";
import * as PropTypes from "prop-types";
import {UserPage} from "./UserPage";
import {db} from '../firebase-config';
import {deleteDoc, doc, setDoc, updateDoc} from 'firebase/firestore';
import {NewUserPageForm} from "./NewUserPageForm";
import BrowserTabTitle from "./BrowserTabTitle";
import {useEffect, useState} from "react";
import {useSelector} from "react-redux";
import {store, userPagesActions} from '../state/store';
import {
  getUserPages,
  newUserPageSlugIsValid,
} from '../state/pages';
import {emptyCryptos } from '../state/pages';

const {dispatch} = store;

UserPage.propTypes = {
    bg: PropTypes.any,
    page: PropTypes.any,
    callbackfn: PropTypes.func,
    creationDate: PropTypes.string,
    creationTime: PropTypes.string,
    updateDate: PropTypes.string,
    updateTime: PropTypes.string
};

function UserPages() {
    const theme = useSelector((state) => state.theme.theme);
    const userPages = useSelector((state) => state.userPages.userPages);
    const userPageBeingDeleted = useSelector((state) => state.userPages.userPageBeingDeleted);
    const [pageLinkError, setPageLinkError] = useState({
        slug: '',
        text: ''
    });
    const [pageIdBeingSaved, setPageIdBeingSaved] = useState(null);

    useEffect(() => {
        getUserPages();
        emptyCryptos();
    }, []);

    const savePage = async (id, origFlds, flds) => {
        const newSlugIsValid = await newUserPageSlugIsValid(flds.newSlug);
        if (!newSlugIsValid) {
            await setPageLinkError({
                slug: id,
                text: 'Page with this link already exists',
                pageIdBeingSaved: null
            })
            return false;
        }
        await setPageIdBeingSaved(id)

        const origFldsWithoutId = {...origFlds};
        delete origFldsWithoutId.id;
        if (flds.newSlug) {
            await setDoc(doc(db, `pages/${flds.newSlug}`), {
                ...origFldsWithoutId,
                title: flds.title,
                updateEpoch: Date.now()
            })
            await deleteDoc(doc(db, `pages/${id}`));
        } else {
            await updateDoc(doc(db, `pages/${id}`), {title: flds.title, updateEpoch: Date.now()});
        }

        const newPages = [];

        store.getState().userPages.userPages.forEach((page) => {
            if (id === page.id) {
                if (flds.newSlug) {
                    newPages.push({
                        ...origFlds,
                        id: flds.newSlug,
                        title: flds.title,
                        updateEpoch: Date.now()
                    })
                } else {
                    newPages.push({
                        ...origFlds,
                        title: flds.title,
                        updateEpoch: Date.now()
                    })
                }
            } else {
                newPages.push(page);
            }
        })
        dispatch(userPagesActions.userPagesSet(newPages))
        setPageIdBeingSaved(null)

        return true;
    }

    const clearPageLinkError = (slug) => {
        if (pageLinkError.slug === slug) {
            setPageLinkError({slug: '', text: ''});
        }
    }

    return (
        <>
            <BrowserTabTitle subtitle={'Your pages'}/>
            <Container className={'user-pages'}>
                <Row>
                    {userPages.map(page => {
                        const locale = "en-CA";
                        const dateOptions = {year: 'numeric', month: 'long', day: 'numeric'};
                        const timeOptions = {hour: 'numeric', minute: '2-digit'}
                        const creationEpoch = new Date(page.creationEpoch);
                        const creationDate = creationEpoch.toLocaleDateString(locale, dateOptions);
                        const creationTime = creationEpoch.toLocaleTimeString(locale, timeOptions);
                        const updateEpoch = new Date(page.updateEpoch);
                        const updateDate = updateEpoch.toLocaleDateString(locale, dateOptions);
                        const updateTime = updateEpoch.toLocaleTimeString(locale, timeOptions);
                        return (
                            <Col key={page.id} xs={12} sm={6} lg={4}>
                                <UserPage
                                    page={page}
                                    creationDate={creationDate}
                                    creationTime={creationTime}
                                    updateDate={updateDate}
                                    updateTime={updateTime}
                                    save={savePage}
                                    saving={pageIdBeingSaved === page.id || userPageBeingDeleted === page.id}
                                    pageLinkError={pageLinkError}
                                    clearPageLinkError={clearPageLinkError}
                                />
                            </Col>
                        )
                    })}
                    <Col xs={12} sm={6} lg={4}>
                        <NewUserPageForm/>
                    </Col>
                </Row>
            </Container>
        </>
    );
}

export default UserPages;
