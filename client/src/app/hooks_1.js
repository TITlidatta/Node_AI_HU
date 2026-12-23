/**
 * @layer state
 * @module hooks (typed hooks)
 * @spec 4.3 Typed selectors and typed hooks — components use these instead of raw useDispatch/useSelector
 */
import { useDispatch, useSelector } from 'react-redux';

/** @type {() => import('./store').AppDispatch} */
export const useAppDispatch = useDispatch;

/** @type {import('react-redux').TypedUseSelectorHook<import('./store').RootState>} */
export const useAppSelector = useSelector;
