import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api, { errMsg } from '../api';

const savedUser = (() => {
  try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
})();

const authThunk = (name, url) =>
  createAsyncThunk(`auth/${name}`, async (body, { rejectWithValue }) => {
    try { return (await api.post(url, body)).data; } catch (e) { return rejectWithValue(errMsg(e)); }
  });

export const login = authThunk('login', '/auth/login');
export const register = authThunk('register', '/auth/register');

const slice = createSlice({
  name: 'auth',
  initialState: { user: savedUser, token: localStorage.getItem('token'), status: 'idle', error: null },
  reducers: {
    logout(state) {
      state.user = null;
      state.token = null;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    },
  },
  extraReducers: (b) => {
    for (const t of [login, register]) {
      b.addCase(t.pending, (s) => { s.status = 'loading'; s.error = null; })
        .addCase(t.fulfilled, (s, { payload }) => {
          s.status = 'idle';
          s.user = payload.user;
          s.token = payload.token;
          localStorage.setItem('token', payload.token);
          localStorage.setItem('user', JSON.stringify(payload.user));
        })
        .addCase(t.rejected, (s, a) => { s.status = 'idle'; s.error = a.payload; });
    }
  },
});

export const { logout } = slice.actions;
export default slice.reducer;