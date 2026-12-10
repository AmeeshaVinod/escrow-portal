import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import { formatPaise } from '../utils/money';

const TYPES = ['ESCROW_LOCK', 'VENDOR_PAYOUT', 'SUB_VENDOR_PAYOUT', 'PLATFORM_FEE', 'ESCROW_REFUND', 'DEPOSIT'];

export default function Ledger() {
  const [data, setData] = useState({ items: [], page: 1, totalPages: 1, total: 0 });
  const [f, setF] = useState({ type: '', from: '', to: '', contractId: '' });
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = { page, limit: 10 };
    Object.entries(f).forEach(([k, v]) => { if (v) params[k] = v; });
    api.get('/ledger', { params }).then((r) => { setData(r.data); setError(''); }).catch((e) => setError(errMsg(e)));
  }, [f, page]);

  const set = (k) => (e) => { setPage(1); setF({ ...f, [k]: e.target.value }); };

  return (
    <>
      <h2>Ledger</h2>
      <div className="row">
        <select value={f.type} onChange={set('type')}>
          <option value="">All types</option>
          {TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
        <input type="date" value={f.from} onChange={set('from')} />
        <input type="date" value={f.to} onChange={set('to')} />
        <input placeholder="Contract ID" value={f.contractId} onChange={set('contractId')} />
      </div>
      {error && <div className="error">{error}</div>}
      <table>
        <thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Contract</th></tr></thead>
        <tbody>
          {data.items.map((t) => (
            <tr key={t._id}>
              <td>{new Date(t.createdAt).toLocaleString()}</td>
              <td>{t.type}</td>
              <td>{formatPaise(t.amount)}</td>
              <td>{t.contract ? t.contract.slice(-6) : '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
        Page {data.page} of {data.totalPages || 1} ({data.total} entries)
        <button disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} style={{ marginLeft: 6 }}>Next</button>
      </p>
    </>
  );
}