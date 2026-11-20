import {Col, Container, Row} from "react-bootstrap";
import * as PropTypes from "prop-types";
import {UserPage} from "./UserPage";
import {db} from '../firebase-config';
import {deleteDoc, doc, setDoc, updateDoc} from 'firebase/firestore';
import {NewUserPageForm} from "./NewUserPageForm";
import BrowserTabTitle from "./BrowserTabTitle";
import {useEffect, useRef, useState} from "react";

UserPage.propTypes = {
    bg: PropTypes.any,
    page: PropTypes.any,
    callbackfn: PropTypes.func,
    creationDate: PropTypes.string,
    creationTime: PropTypes.string,
    updateDate: PropTypes.string,
    updateTime: PropTypes.string
};

function UserPages(props) {
    const [pageLinkError, setPageLinkError] = useState({
        slug: '',
        text: ''
    });
    const [pageIdBeingSaved, setPageIdBeingSaved] = useState(null);

    // mirror the props so async flows read the latest values (same as class `this.props`)
    const propsRef = useRef(props);
    propsRef.current = props;

    useEffect(() => {
        props.getUserPages()
        props.emptyCryptos();
    }, []);

    const savePage = async (id, origFlds, flds) => {
        const newSlugIsValid = await props.newUserPageSlugIsValid(flds.newSlug);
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

        propsRef.current.pages.forEach((page) => {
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
        propsRef.current.setPages(newPages)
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
                    {props.pages.map(page => {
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
                                    theme={props.theme}
                                    page={page}
                                    creationDate={creationDate}
                                    creationTime={creationTime}
                                    updateDate={updateDate}
                                    updateTime={updateTime}
                                    navigate={props.navigate}
                                    save={savePage}
                                    saving={pageIdBeingSaved === page.id || props.pageBeingDeleted === page.id}
                                    delete={props.deleteUserPage}
                                    deleteDraftPage={props.deleteDraftPage}
                                    pageLinkError={pageLinkError}
                                    clearPageLinkError={clearPageLinkError}
                                    confirmModal={props.confirmModal}
                                    saveCryptosToLocalStorage={props.saveCryptosToLocalStorage}
                                />
                            </Col>
                        )
                    })}
                    <Col xs={12} sm={6} lg={4}>
                        <NewUserPageForm
                            theme={props.theme}
                            slugAlreadyExists={props.slugBeingSavedAlreadyExists}
                            title={props.newPageTitle}
                            slug={props.newPageSlug}
                            setTitle={props.setNewPageTitle}
                            setSlug={props.setNewPageSlug}
                            save={props.savePage}
                            saving={props.savingPage}
                            loggedInUser={props.loggedInUser}
                            clearFlds={props.clearNewPageFlds}
                        />
                    </Col>
                </Row>
            </Container>
        </>
    );
}

export default UserPages;
