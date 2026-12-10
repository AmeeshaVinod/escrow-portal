import { configureStore } from '@reduxjs/toolkit';
import auth from './features/authSlice';
import wallet from './features/walletSlice';
import contracts from './features/contractsSlice';

export const store = configureStore({ reducer: { auth, wallet, contracts } });