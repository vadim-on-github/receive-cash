import {useSelector, type TypedUseSelectorHook} from 'react-redux';
import type {RootState} from './store';

/** pre-typed useSelector for the app's store */
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
