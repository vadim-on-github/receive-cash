import React, {useState} from 'react';
import {
    closestCenter,
    DndContext,
    DragOverlay,
    KeyboardSensor,
    MouseSensor,
    TouchSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates} from '@dnd-kit/sortable';
import Crypto from './Crypto';
import * as PropTypes from "prop-types";
import {LocalSortableCryptos} from "./LocalSortableCryptos";
import {CloudSortableCryptos} from "./CloudSortableCryptos";
import {Alert, Container} from "react-bootstrap";
import {usePage} from '../context';

export default function SortableCryptos() {
    const {
        cryptos, sortingAllowed, logging, saveCryptos, pageSlug,
    } = usePage();
    const [activeCrypto, setActiveCrypto] = useState(null);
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
                {pageSlug === 'draft' ? (
                    <LocalSortableCryptos
                        draggedCrypto={activeCrypto}
                    />
                ) : (
                    <CloudSortableCryptos
                        draggedCrypto={activeCrypto}
                    />
                )}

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

    async function handleDragStart(event) {
        if (logging) console.log(sortingAllowed)
        if (!sortingAllowed) {
            return
        }
        const {active} = event;
        await setActiveCrypto(cryptos.filter(c => c.id === active.id)[0])
    }

    async function handleDragEnd(event) {
        if (logging) console.log(sortingAllowed)
        if (!sortingAllowed) {
            return
        }
        const {active, over} = event;
        if (active.id !== over.id) {
            const newCryptos = (oldCryptos) => {
                const oldIndex = oldCryptos.map(e => e.id).indexOf(active.id);
                const newIndex = oldCryptos.map(e => e.id).indexOf(over.id);
                return arrayMove(oldCryptos, oldIndex, newIndex);
            }
            saveCryptos(newCryptos(cryptos));
        }

        setActiveCrypto(null);
    }

    async function handleDragCancel(event) {
        setActiveCrypto(null);
    }
}
