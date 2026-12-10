import { createSlice, createAsyncThunk, createSelector } from '@reduxjs/toolkit';
import api, { errMsg } from '../api';
import { logout } from './authSlice';
import { calculateSplit } from '../utils/money';

const get = (name, url) =>
  createAsyncThunk(`contracts/${name}`, async (arg, { rejectWithValue }) => {
    try { return (await api.get(typeof url === 'function' ? url(arg) : url)).data; }
    catch (e) { return rejectWithValue(errMsg(e)); }
  });

export const fetchContracts = get('fetchAll', '/contracts');
export const fetchContract = get('fetchOne', (id) => `/contracts/${id}`);

export const createContract = createAsyncThunk('contracts/create', async (body, { rejectWithValue }) => {
  try { return (await api.post('/contracts', body)).data.contract; } catch (e) { return rejectWithValue(errMsg(e)); }
});

// fund / release / refund. arg = { milestoneId, amount, role }
const mutation = (kind) =>
  createAsyncThunk(`contracts/${kind}`, async ({ milestoneId }, { rejectWithValue }) => {
    try { return (await api.post(`/milestones/${milestoneId}/${kind}`)).data; }
    catch (e) { return rejectWithValue(errMsg(e)); }
  });

export const fundMilestone = mutation('fund');
export const releaseMilestone = mutation('release');
export const refundMilestone = mutation('refund');

// find the same milestone in the list AND in the active contract
const findMilestones = (state, id) => {
  const out = [];
  const all = [...(state.active ? [state.active] : []), ...state.list];
  for (const c of all) {
    const m = c.milestones.find((x) => x._id === id);
    if (m) out.push(m);
  }
  return out;
};

const slice = createSlice({
  name: 'contracts',
  initialState: {
    list: [], active: null, status: 'idle', error: null,
    mutating: {},          // milestoneId -> true while request in flight
    snapshots: {},         // requestId -> { milestoneId, status } for rollback
    mutationError: null,
    releaseTargetId: null, // milestone the client is previewing a release for
  },
  reducers: {
    openRelease(state, { payload }) { state.releaseTargetId = payload; },
    closeRelease(state) { state.releaseTargetId = null; },
    clearMutationError(state) { state.mutationError = null; },
  },
  extraReducers: (b) => {
    b.addCase(logout, () => slice.getInitialState())
      .addCase(fetchContracts.fulfilled, (s, { payload }) => { s.list = payload.contracts; })
      .addCase(fetchContract.pending, (s, a) => { if (s.active?._id !== a.meta.arg) s.active = null; s.releaseTargetId = null; })
      .addCase(fetchContract.fulfilled, (s, { payload }) => { s.active = payload.contract; })
      .addCase(fetchContract.rejected, (s, a) => { s.error = a.payload; })
      .addCase(createContract.fulfilled, (s, { payload }) => { s.list.unshift(payload); });

    for (const [thunk, next] of [
      [fundMilestone, 'FUNDED'], [releaseMilestone, 'RELEASED'], [refundMilestone, 'REFUNDED'],
    ]) {
      b.addCase(thunk.pending, (s, a) => {
        const { milestoneId } = a.meta.arg;
        const ms = findMilestones(s, milestoneId);
        if (!ms.length) return;
        s.snapshots[a.meta.requestId] = { milestoneId, status: ms[0].status }; // snapshot
        ms.forEach((m) => { m.status = next; });                               // optimistic update
        s.mutating[milestoneId] = true;
        s.mutationError = null;
      })
        .addCase(thunk.fulfilled, (s, a) => {
          const { milestoneId } = a.meta.arg;
          const serverMs = a.payload.contract.milestones.find((m) => m._id === milestoneId);
          findMilestones(s, milestoneId).forEach((m) => { m.status = serverMs.status; });
          delete s.snapshots[a.meta.requestId];
          delete s.mutating[milestoneId];
          s.releaseTargetId = null;
        })
        .addCase(thunk.rejected, (s, a) => {
          const { milestoneId } = a.meta.arg;
          const snap = s.snapshots[a.meta.requestId];
          if (snap) findMilestones(s, milestoneId).forEach((m) => { m.status = snap.status; }); // rollback
          delete s.snapshots[a.meta.requestId];
          delete s.mutating[milestoneId];
          s.mutationError = a.payload || a.error.message;
        });
    }
  },
});

export const { openRelease, closeRelease, clearMutationError } = slice.actions;
export default slice.reducer;

// Memoized: only recomputes when the active contract or the target milestone changes
const selectActive = (s) => s.contracts.active;
const selectTargetId = (s) => s.contracts.releaseTargetId;

export const selectSplitPreview = createSelector([selectActive, selectTargetId], (contract, id) => {
  if (!contract || !id) return null;
  const milestone = contract.milestones.find((m) => m._id === id);
  if (!milestone) return null;
  const split = calculateSplit(milestone.amount, contract.subVendorPercent);
  return { milestone, amount: milestone.amount, subPercent: contract.subVendorPercent, ...split };
});