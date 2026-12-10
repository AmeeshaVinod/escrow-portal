import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import api from '../api';
import { createContract } from '../features/contractsSlice';
import { rupeesToPaise } from '../utils/money';

export default function NewContract() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [vendors, setVendors] = useState([]);
  const [title, setTitle] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [subVendorId, setSubVendorId] = useState('');
  const [subPercent, setSubPercent] = useState('');
  const [milestones, setMilestones] = useState([{ title: '', amount: '' }]);
  const [error, setError] = useState('');

  useEffect(() => { api.get('/users/vendors').then((r) => setVendors(r.data.vendors)); }, []);

  const setMs = (i, k) => (e) => setMilestones(milestones.map((m, j) => (j === i ? { ...m, [k]: e.target.value } : m)));

  const submit = (e) => {
    e.preventDefault();
    setError('');
    const body = {
      title,
      vendorId,
      milestones: milestones.map((m) => ({ title: m.title, amount: rupeesToPaise(m.amount) })),
    };
    if (subVendorId) { body.subVendorId = subVendorId; body.subVendorPercent = Number(subPercent); }
    dispatch(createContract(body)).unwrap()
      .then((c) => navigate(`/contracts/${c._id}`))
      .catch((msg) => setError(msg));
  };

  return (
    <form className="card" onSubmit={submit}>
      <h2>New contract</h2>
      <input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <label>Vendor</label>
      <select value={vendorId} onChange={(e) => setVendorId(e.target.value)}>
        <option value="">Select vendor</option>
        {vendors.map((v) => <option key={v._id} value={v._id}>{v.name}</option>)}
      </select>
      <label>Sub-vendor (optional)</label>
      <select value={subVendorId} onChange={(e) => setSubVendorId(e.target.value)}>
        <option value="">None</option>
        {vendors.filter((v) => v._id !== vendorId).map((v) => <option key={v._id} value={v._id}>{v.name}</option>)}
      </select>
      {subVendorId && <input type="number" placeholder="Sub-vendor % (1-40)" value={subPercent} onChange={(e) => setSubPercent(e.target.value)} />}
      <h3>Milestones (1 to 3)</h3>
      {milestones.map((m, i) => (
        <div key={i} className="row">
          <input placeholder="Milestone title" value={m.title} onChange={setMs(i, 'title')} />
          <input type="number" placeholder="Amount in ₹" value={m.amount} onChange={setMs(i, 'amount')} />
        </div>
      ))}
      {milestones.length < 3 && (
        <button type="button" onClick={() => setMilestones([...milestones, { title: '', amount: '' }])}>+ Add milestone</button>
      )}
      {error && <div className="error">{error}</div>}
      <div><button>Create contract</button></div>
    </form>
  );
}