import {useEffect, useState} from 'react';
import {
    closestCenter,
    DndContext,
    DragOverlay,
    KeyboardSensor,
    MouseSensor,
    TouchSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
    type DragStartEvent,
} from '@dnd-kit/core';
import {arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates} from '@dnd-kit/sortable';
import {Alert, Col, Container} from "react-bootstrap";
import {useParams} from "react-router-dom";
import Crypto from './Crypto';
import SortableCrypto from './SortableCrypto';
import {LOGGING} from '../state/store';
import {loadLocalCryptos, saveCryptos} from '../state/cryptos';
import {allowPageDataListening, disallowPageDataListening} from '../state/cryptos';
import {useAppSelector} from "../state/hooks";
import type {Crypto as CryptoData} from '../types';

export default function SortableCryptos() {
    // the draft page reads its cryptos from localStorage, every other page
    // listens to Firestore live updates
    const {pageSlug} = useParams();
    const isDraft = pageSlug === 'draft';
    const cryptos = useAppSelector((state) => state.page.cryptos);
    const savingCryptos = useAppSelector((state) => state.page.savingCryptos);
    const requestedCrypto = useAppSelector((state) => state.route.requestedCrypto);
    const sortingAllowed = !requestedCrypto && !savingCryptos;
    const [activeCrypto, setActiveCrypto] = useState<CryptoData | null>(null);
    const sensors = useSensors(
        useSensor(MouseSensor, {
            // Require the mouse to move by 5 pixels before activating
            activationConstraint: {
                distance: 5,
            },
        }),
        useSensor(TouchSensor, {
            // Press delay of 250ms, with tolerance of 5px of movement
            activationConstraint: {
                delay: 250,
                tolerance: 5,
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
            keyboardCodes: {
                start: ['KeyM'],
                cancel: ['Escape'],
                end: ['KeyM'],
            }
        })
    );

    useEffect(() => {
        if (isDraft) {
            if (LOGGING) console.log('mounting local sortable cryptos');
            loadLocalCryptos();
            return () => {
                if (LOGGING) console.log('unmounting local sortable cryptos');
            };
        }
        if (LOGGING) console.log('mounting cloud sortable cryptos');
        allowPageDataListening();
        return () => {
            if (LOGGING) console.log('unmounting cloud sortable cryptos');
            disallowPageDataListening();
        };
    }, [isDraft]);

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
        >
            <SortableContext
                items={cryptos}
                strategy={rectSortingStrategy}
            >
                <Container>
                    <Alert variant={'primary'} tabIndex={0} className={'sorting-with-keyboard-hint'}
                           onMouseDown={e => e.preventDefault()}>
                        To move a crypto, press M key on the keyboard to start moving it, use arrow keys to move it
                        around, then press M again to stop moving it and save the new order
                    </Alert>
                </Container>
                {cryptos.map((crypto) => (
                    <Col xxxxs={6} md={4} lg={3} key={crypto.id}>
                        <SortableCrypto
                            id={crypto.id}
                            address={crypto.address}
                            icon={crypto.icon}
                            logo={crypto.logo}
                            name={crypto.name}
                            symbol={crypto.symbol}
                            draggedCrypto={activeCrypto}
                        />
                    </Col>
                ))}
            </SortableContext>
            <DragOverlay style={{boxSizing: "content-box", padding: 0}}>
                {activeCrypto !== null ? <Crypto
                    id={activeCrypto.id}
                    address={activeCrypto.address}
                    icon={activeCrypto.icon}
                    logo={activeCrypto.logo}
                    name={activeCrypto.name}
                    symbol={activeCrypto.symbol}
                /> : null}
            </DragOverlay>
        </DndContext>
    );

    async function handleDragStart(event: DragStartEvent) {
        if (LOGGING) console.log(sortingAllowed);
        if (!sortingAllowed) {
            return;
        }
        const {active} = event;
        await setActiveCrypto(cryptos.filter(c => c.id === active.id)[0] ?? null);
    }

    async function handleDragEnd(event: DragEndEvent) {
        if (LOGGING) console.log(sortingAllowed);
        if (!sortingAllowed) {
            return;
        }
        const {active, over} = event;
        if (over && active.id !== over.id) {
            const newCryptos = (oldCryptos: CryptoData[]) => {
                const oldIndex = oldCryptos.map(e => e.id).indexOf(String(active.id));
                const newIndex = oldCryptos.map(e => e.id).indexOf(String(over.id));
                return arrayMove(oldCryptos, oldIndex, newIndex);
            };
            saveCryptos(newCryptos(cryptos));
        }

        setActiveCrypto(null);
    }

    async function handleDragCancel() {
        setActiveCrypto(null);
    }
}
