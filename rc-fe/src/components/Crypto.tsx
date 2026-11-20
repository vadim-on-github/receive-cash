import {Button, Card, Form, Modal} from "react-bootstrap";
import {QRCodeSVG} from 'qrcode.react';
import {useNavigate, useParams} from "react-router-dom";
import {DeleteIcon} from "./icons/DeleteIcon";
import ShareButton from "./ShareButton";
import CopyToClipboard from "react-copy-to-clipboard";
import {TickIcon} from "./icons/TickIcon";
import {CopyIcon} from "./icons/CopyIcon";
import {useEffect, useRef, useState} from "react";
import {updateCrypto, deleteCrypto} from '../state/cryptos';
import {useAppSelector} from "../state/hooks";

export interface CryptoProps {
    id: string;
    name: string;
    symbol: string;
    address: string;
    logo?: string;
    icon?: string;
    /** whether the card sits inside a draggable wrapper (draft/owner view) */
    sortable?: boolean;
}

function Crypto(props: CryptoProps) {
    const {pageSlug, cryptoSymbol: requestedCrypto} = useParams();
    const navigate = useNavigate();
    const theme = useAppSelector((state) => state.theme.theme);
    const cryptosOwner = useAppSelector((state) => state.page.cryptosOwner);
    const loggedInUser = useAppSelector((state) => state.account.loggedInUser);
    const cryptoBeingAddedAsync = useAppSelector((state) => state.page.cryptoBeingAddedAsync);
    const loggedInUserIsOwner = cryptosOwner !== '' && loggedInUser !== '' && cryptosOwner === loggedInUser;
    const updating = cryptoBeingAddedAsync === props.id;

    //the address lives in a ref as well, so that the debounced save always reads the latest value
    const addressRef = useRef('');
    const cancelSaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const [addressCopied, setAddressCopied] = useState(false);
    const [forceOpened, setForceOpened] = useState(false);
    const [address, setAddress] = useState('') //local state which later gets saved (copied) up the props

    const setAddressValue = (value: string) => {
        addressRef.current = value;
        setAddress(value);
    }

    useEffect(() => {
        setAddressValue(props.address)
    }, []);

    const addressInputEvent = (e: React.FormEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setAddressValue(e.currentTarget.value)
        clearTimeout(cancelSaveTimer.current);
        cancelSaveTimer.current = setTimeout(() => {
            save();
        }, 1000)
    };


    const keyboardEntryHandler = (e: React.KeyboardEvent) => {
        const code = (e.keyCode ? e.keyCode : e.which);

        if (code === 13 || code === 32) { // enter or space
            e.preventDefault()
            open();
        }
    }

    const save = () => {
        updateCrypto({
            id: props.id,
            name: props.name,
            address: addressRef.current,
            logo: props.logo
        });
    }

    const removeCrypto = () => {
        deleteCrypto({
            id: props.id
        });
    }

    // the keyboard handler calls open() without an event - the original then
    // crashed on e.currentTarget.blur() right after navigating; the optional
    // chain keeps that path working
    const open = async (e?: React.MouseEvent<HTMLElement>) => {
        if (pageSlug) {
            navigate(`/${pageSlug}/${props.symbol.toLowerCase()}`)
        } else {
            await setForceOpened(true)
        }
        e?.currentTarget.blur();
    }

    const close = () => {
        if (pageSlug) {
            navigate(`/${pageSlug}`)
        } else {
            setForceOpened(false)
        }
    }

    return (
        <>
            <Card
                className={`crypto p-0` + (props.sortable ? '' : ' btn mb-4 ') + (updating ? 'updating' : '')}
                bg={theme}
                // style={{transform: `scale(${props.scale})`}}
                text={theme === 'light' ? 'dark' : 'white'}
                onClick={open}
                tabIndex={props.sortable ? -1 : 0}
                onKeyDown={props.sortable ? () => {
                } : keyboardEntryHandler}
            >
                <Card.Header className={'text-center '}>
                    <span className='title'>{props.name} <sup>{props.symbol}</sup></span>
                </Card.Header>
                <Card.Body>
                    <div className="logo-wrapper">
                        <Card.Img className='logo' variant="top"
                                  src={`${import.meta.env.VITE_AUTH_HOST}/get_crypto_icon.php?name=${props.name}&symbol=${props.symbol}&default=${encodeURIComponent(props.logo ?? '')}`}
                        />
                    </div>
                </Card.Body>
            </Card>

            <Modal
                show={
                    requestedCrypto ?
                        (requestedCrypto.toLowerCase() === props.symbol.toLowerCase()) :
                        (forceOpened)
                }
                dialogClassName={`crypto ${theme}-theme`}
                onHide={close}
                size={'sm'}
            >
                <Modal.Header closeButton>
                    <img
                        src={`${import.meta.env.VITE_AUTH_HOST}/get_crypto_icon.php?name=${props.name}&symbol=${props.symbol}&default=${encodeURIComponent(props.icon ?? '')}`}
                        alt='' className='me-2 logo'
                    />
                    <span className='title'>{props.name} <sup>{props.symbol}</sup></span>
                </Modal.Header>
                <Modal.Body className='text-center'>
                    <div className="address highlight-icon-on-hover">
                        <CopyToClipboard
                            text={props.address}
                            onCopy={() => {
                                setAddressCopied(true);
                                setTimeout(() => {
                                    setAddressCopied(false)
                                }, 2000);
                            }}
                        >
                            <QRCodeSVG
                                style={{height: "auto", maxWidth: "100%", width: "100%"}}
                                bgColor={theme === 'dark' ? '#212529' : '#f8f9fa'}
                                fgColor={theme === 'dark' ? '#f8f9fa' : '#212529'}
                                className='qr mb-3'
                                value={props.address}
                            />
                        </CopyToClipboard>
                        <div>
                            {loggedInUserIsOwner || !pageSlug || pageSlug === 'draft' ? (
                                <Form.Control as="textarea"
                                              value={address}
                                              placeholder={`Receiving address`}
                                              style={{height: '7rem'}}
                                              onInput={addressInputEvent}
                                ></Form.Control>
                            ) : (

                                <CopyToClipboard
                                    text={props.address}
                                    onCopy={() => {
                                        setAddressCopied(true);
                                        setTimeout(() => {
                                            setAddressCopied(false)
                                        }, 2000);
                                    }}
                                >
                                    <div className={'text'}>
                                        {props.address} {addressCopied ?
                                        <TickIcon color={'green'} className={'dont-highlight-icon-on-hover'}/> :
                                        <CopyIcon/>}
                                    </div>

                                </CopyToClipboard>
                            )}
                        </div>
                    </div>
                </Modal.Body>


                <Modal.Footer>
                    {loggedInUserIsOwner || pageSlug === 'draft' ? (
                        <Button variant='link' size='sm' onClick={removeCrypto} className='d-flex'>
                            <DeleteIcon/>
                        </Button>
                    ) : ''}
                    {
                        (['Facebook', 'Twitter', 'LinkedIn', 'Telegram', 'WhatsApp'] as const).map((network) => {
                            return <ShareButton
                                key={network}
                                network={network}
                                text={props.address}
                                disabled={pageSlug === 'draft'}
                                link={`${import.meta.env.VITE_SITE_URL}/${pageSlug}/${props.symbol}`}
                            />
                        })

                    }
                </Modal.Footer>

            </Modal>
        </>
    );
}

export default Crypto;
