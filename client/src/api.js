import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api' });

api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

export const errMsg = (e) => {
  const d = e.response?.data;
  if (d?.details) return d.details.map((x) => `${x.field}: ${x.message}`).join(', ');
  return d?.message || e.message;
};

export default api;