import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api, { errMsg } from '../api';
import { login, register, logout } from './authSlice';
import { fundMilestone, releaseMilestone, refundMilestone } from './contractsSlice';

export const fetchWallet = createAsyncThunk('wallet/fetch', async (_, { rejectWithValue }) => {
  try { return (await api.get('/wallet')).data.wallet; } catch (e) { return rejectWithValue(errMsg(e)); }
});

// How each action moves the CLIENT's money. Vendors' own wallet doesn't change on fund/refund.
const delta = (kind, amount, role) => {
  if (role !== 'CLIENT') return { a: 0, l: 0 };
  if (kind === 'fund') return { a: -amount, l: amount };
  if (kind === 'release') return { a: 0, l: -amount };
  return { a: amount, l: -amount }; // refund
};

const optimistic = (kind) => (s, a) => {
  const d = delta(kind, a.meta.arg.amount, a.meta.arg.role);
  s.availableBalance += d.a;
  s.lockedBalance += d.l;
  s.pending[a.meta.requestId] = d;
};

// Undo exactly this request's change (safe even if other requests are in flight)
const rollback = (s, a) => {
  const d = s.pending[a.meta.requestId];
  if (!d) return;
  s.availableBalance -= d.a;
  s.lockedBalance -= d.l;
  delete s.pending[a.meta.requestId];
};

// Server is the source of truth; re-apply any still-pending optimistic changes on top
const settle = (s, a) => {
  delete s.pending[a.meta.requestId];
  let av = a.payload.wallet.availableBalance;
  let lk = a.payload.wallet.lockedBalance;
  Object.values(s.pending).forEach((d) => { av += d.a; lk += d.l; });
  s.availableBalance = av;
  s.lockedBalance = lk;
};

const slice = createSlice({
  name: 'wallet',
  initialState: { availableBalance: 0, lockedBalance: 0, pending: {} },
  reducers: {},
  extraReducers: (b) => {
    const setFromUser = (s, { payload }) => {
      s.availableBalance = payload.user.availableBalance;
      s.lockedBalance = payload.user.lockedBalance;
    };
    b.addCase(login.fulfilled, setFromUser)
      .addCase(register.fulfilled, setFromUser)
      .addCase(logout, () => slice.getInitialState())
      .addCase(fetchWallet.fulfilled, (s, { payload }) => {
        s.availableBalance = payload.availableBalance;
        s.lockedBalance = payload.lockedBalance;
      });
    for (const [thunk, kind] of [[fundMilestone, 'fund'], [releaseMilestone, 'release'], [refundMilestone, 'refund']]) {
      b.addCase(thunk.pending, optimistic(kind)).addCase(thunk.rejected, rollback).addCase(thunk.fulfilled, settle);
    }
  },
});

export default slice.reducer;