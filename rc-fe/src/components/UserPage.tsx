import {Button, Card, Col, Dropdown, Form, InputGroup, ListGroup, Row} from "react-bootstrap";
import {useNavigate} from "react-router-dom";
import {DeleteIcon} from "./icons/DeleteIcon";
import {CrossIcon} from "./icons/CrossIcon";
import {TickIcon} from "./icons/TickIcon";
import {PencilIcon} from "./icons/PencilIcon";
import {CryptoIcon} from "./icons/CryptoIcon";
import ShareDropdownItem from "./ShareDropdownItem";
import CopyToClipboard from "react-copy-to-clipboard";
import {CopyIcon} from "./icons/CopyIcon";
import {useRef, useState} from "react";
import {deleteUserPage, deleteDraftPage} from '../state/pages';
import {confirmModal} from '../state/ui';
import {useAppSelector} from "../state/hooks";
import type {KeyboardEvent} from 'react';
import type {SavePageFields, PageLinkError, UserPage} from '../types';

// react-copy-to-clipboard forwards all extra props onto its child element (see
// the cloneElement in its render), but its type definitions only declare
// text/onCopy/options - extend them so the keyboard handler can be passed
const CopyToClipboardWithKeyboardAccess = CopyToClipboard as unknown as React.ComponentType<
    React.ComponentProps<typeof CopyToClipboard> & React.HTMLAttributes<HTMLElement>
>;

/** saves an edited page; resolves to false when the new slug is already taken */
export type SavePageFn = (id: string, origFlds: UserPage, flds: SavePageFields) => Promise<boolean>;

export interface UserPageProps {
    page: UserPage;
    creationDate: string;
    creationTime: string;
    updateDate: string;
    updateTime: string;
    save: SavePageFn;
    saving: boolean;
    pageLinkError: PageLinkError;
    clearPageLinkError: (slug: string) => void;
}

export function UserPage(props: UserPageProps) {
    const theme = useAppSelector((state) => state.theme.theme);
    const navigate = useNavigate();
    const [editing, setEditing] = useState(false);
    const [linkCopied, setLinkCopied] = useState(false);
    const [newTitle, setNewTitle] = useState(props.page.title ?? '');
    const [newSlug, setNewSlug] = useState(props.page.id);

    const titleEditFld = useRef<HTMLInputElement>(null);
    const slugEditFld = useRef<HTMLInputElement>(null);
    const trashOrCancelEditingBtn = useRef<HTMLButtonElement>(null);

    const formIsValid = () => {
        return !props.saving && newTitle.trim() !== '' && newSlug !== ''
    }

    const save = () => {
        const page = props.page;
        const flds: SavePageFields = {
            title: newTitle,
        }
        if (page.id !== newSlug) {
            flds.newSlug = newSlug;
        }
        if (page.id !== newSlug || page.title !== flds.title) {
            props.save(page.id, page, flds).then((success) => {
                if (success) {
                    setEditing(false);
                }
            }).catch(err => {
                console.error("Page update error:")
                console.error(err)
            });
        } else {
            setEditing(false);
        }
    }

    const startEditing = async () => {
        await setEditing(true);
        titleEditFld.current!.focus()
    }

    const cancelEditing = () => {
        setEditing(false);
        setNewTitle(props.page.title ?? '');
        setNewSlug(props.page.id);
        trashOrCancelEditingBtn.current!.blur()
    }

    const fldKeyboardPress = (e: KeyboardEvent<HTMLInputElement>) => {
        const code = (e.keyCode ? e.keyCode : e.which);

        if (code === 13) { //Enter keycode
            if (formIsValid()) {
                save();
            }
        } else if (code === 27) { //Esc keycode
            cancelEditing();
        }
    }

    const page = props.page;
    const listGroupItemClass = `bg-${theme} text-${theme === "dark" ? "light" : "dark"}`;

    const colPropsDt = {
        xxs: 5,
        xs: 3,
        sm: 12,
        xl: 4,
        xxl: 3,
    }
    const colPropsDd = {
        xxs: 7,
        xs: 9,
        sm: 12,
        xl: 8,
        xxl: 9,
    }
    return (
        <>
            <Card
                bg={theme}
                text={theme === "light" ? "dark" : "white"}
                className={`user-page mb-4` + (props.saving ? ' loading' : '')}
            >
                <Card.Header className={"text-center d-flex justify-content-between align-items-center"}>
                    <Button
                        ref={trashOrCancelEditingBtn}
                        variant='link'
                        size='sm'
                        className='d-flex'
                        disabled={props.saving}
                        onClick={() => {
                            if (editing) {
                                cancelEditing();
                            } else {
                                if (page.draft) {
                                    confirmModal(
                                        "Are you sure you want to delete your draft page?",
                                        deleteDraftPage
                                    )
                                } else {
                                    confirmModal(
                                        "Are you sure you want to delete page titled " + page.title + "?",
                                        () => {
                                            deleteUserPage(page.id, page.owner!)
                                        }
                                    )
                                }
                            }
                        }
                        }
                    >
                        {editing ? <CrossIcon/> : <DeleteIcon/>}
                    </Button>
                    {editing ? (
                        <Form.Control
                            className='user-page-slug-edit-fld ms-2 me-2 text-center'
                            type='text'
                            ref={titleEditFld}
                            placeholder={"Page title"}
                            value={page.draft ? 'Draft' : newTitle}
                            onInput={(e) => setNewTitle(e.currentTarget.value)}
                            disabled={props.saving}
                            onKeyUp={fldKeyboardPress}
                        />
                    ) : (
                        <span className="title">{page.draft ? 'Draft' : page.title}</span>
                    )}
                    <Button
                        variant='link'
                        size='sm'
                        onClick={editing ? save : startEditing}
                        className={'d-flex ' + (page.draft ? 'opacity-0' : '')}
                        disabled={page.draft ? true : editing ? !formIsValid() : false}
                    >
                        {editing ? <TickIcon/> : <PencilIcon/>}
                    </Button>
                </Card.Header>
                <Card.Body>
                    <div className="cryptos">
                        {page.cryptos ? (page.cryptos.length ? page.cryptos.map(crypto => {
                                return (
                                    <CryptoIcon key={crypto.id} src={crypto.icon} name={crypto.name}/>
                                )
                            }) : <span className='text-warning text-center'>No cryptos</span>) :
                            <span className='text-warning text-center'>No cryptos</span>}
                    </div>
                </Card.Body>
                {page.draft ? '' : (
                    <ListGroup className={`list-group-flush`}>
                        <ListGroup.Item className={listGroupItemClass}>
                            <Row className='align-items-center'>
                                <Col {...colPropsDt} className='fw-bold'>
                                    Link:
                                </Col>
                                <Col {...colPropsDd}>
                                    {editing ? (
                                        <>
                                            <InputGroup>
                                                <InputGroup.Text id="url_beginning">
                                                    {import.meta.env.VITE_SITE_URL}/
                                                </InputGroup.Text>
                                                <Form.Control
                                                    ref={slugEditFld}
                                                    id='page_slug'
                                                    disabled={props.saving}
                                                    aria-describedby="url_beginning"
                                                    placeholder='page-name'
                                                    value={newSlug}
                                                    onInput={(e) => {
                                                        props.clearPageLinkError(page.id);
                                                        // page handles are stored all-lowercase (see setNewPageSlug)
                                                        setNewSlug(e.currentTarget.value.toLowerCase().replace(/[^a-z0-9\-_]/g, ''))
                                                    }}
                                                    onKeyUp={fldKeyboardPress}
                                                />
                                            </InputGroup>
                                            <Form.Text
                                                className={'text-danger text-start text-input-error d-block ps-2'}>
                                                {props.pageLinkError.slug === props.page.id ? props.pageLinkError.text : ''}
                                            </Form.Text>
                                        </>
                                    ) : (
                                        <CopyToClipboardWithKeyboardAccess
                                            text={'https://' + import.meta.env.VITE_SITE_URL + '/' + page.id}
                                            onCopy={() => {
                                                setLinkCopied(true);
                                                setTimeout(() => {
                                                    setLinkCopied(false)
                                                }, 2000);
                                            }}
                                            onKeyUp={e => {
                                                const code = (e.keyCode ? e.keyCode : e.which);
                                                if (code === 13 || code === 32) {
                                                    e.currentTarget.click();
                                                }
                                            }}
                                            tabIndex={0}
                                        >
                                            <div
                                                className={'page-link btn d-flex align-items-center gap-2 highlight-icon-on-hover'}
                                                style={{cursor: 'pointer'}}
                                            >
                                                <div>
                                                    <span className="text-muted">
                                                        {import.meta.env.VITE_SITE_URL}/
                                                    </span>
                                                    {page.id}
                                                </div>

                                                {linkCopied ?
                                                    <TickIcon
                                                        className={'tick dont-highlight-icon-on-hover'}
                                                        width={16}
                                                        height={16}
                                                    /> :
                                                    <CopyIcon width={16} height={16}/>}
                                            </div>
                                        </CopyToClipboardWithKeyboardAccess>
                                    )}
                                </Col>
                            </Row>
                        </ListGroup.Item>
                        <ListGroup.Item className={listGroupItemClass}>
                            <Row>
                                <Col {...colPropsDt} className='fw-bold'>
                                    Created:
                                </Col>
                                <Col {...colPropsDd}>
                                    {props.creationDate}
                                    <span className="text-muted"> / </span>
                                    <span className={'text-nowrap'}>{props.creationTime}</span>
                                </Col>
                            </Row>

                        </ListGroup.Item>
                        <ListGroup.Item className={listGroupItemClass}>
                            <Row>
                                <Col {...colPropsDt} className='fw-bold'>
                                    Updated:
                                </Col>
                                <Col {...colPropsDd}>
                                    {props.updateDate}
                                    <span className="text-muted"> / </span>
                                    <span className={'text-nowrap'}>{props.updateTime}</span>
                                </Col>
                            </Row>
                        </ListGroup.Item>
                    </ListGroup>
                )}
                <Card.Body>
                    <Row className='justify-content-center'>
                        <Col xxxxs={6} className='pe-2'>
                            <Button variant='outline-primary' className='w-100' onClick={() => {
                                navigate(`/${page.id}`)
                            }}>Open</Button>
                        </Col>
                        {page.draft ? '' : (
                            <Col xxxxs={6} className='ps-2'>
                                <Dropdown>
                                    <Dropdown.Toggle variant="outline-primary" className='w-100'
                                                     id="dropdown-basic">
                                        Share
                                    </Dropdown.Toggle>

                                    <Dropdown.Menu variant={theme}>
                        {(['Facebook', 'Twitter', 'LinkedIn', 'Telegram', 'WhatsApp'] as const).map(provider => {
                                            return (
                                                <ShareDropdownItem
                                                    key={provider}
                                                    network={provider}
                                                    link={import.meta.env.VITE_SITE_URL + '/' + props.page.id}
                                                    text={props.page.title ?? ''}
                                                />
                                            )
                                        })}
                                    </Dropdown.Menu>
                                </Dropdown>
                            </Col>
                        )}
                    </Row>
                </Card.Body>
            </Card>
        </>
    );
}
