import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchWallet } from '../features/walletSlice';
import { fetchContracts } from '../features/contractsSlice';
import { formatPaise } from '../utils/money';

export default function Dashboard() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const contracts = useSelector((s) => s.contracts.list);

  useEffect(() => {
    dispatch(fetchWallet());
    dispatch(fetchContracts());
  }, [dispatch]);

  return (
    <>
      <div className="row">
        <h2>Contracts</h2>
        {user.role === 'CLIENT' && <Link to="/contracts/new"><button>+ New contract</button></Link>}
      </div>
      {contracts.length === 0 && <p>No contracts yet.</p>}
      {contracts.map((c) => (
        <Link key={c._id} to={`/contracts/${c._id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="card">
            <div className="row">
              <b>{c.title}</b>
              <span>{formatPaise(c.milestones.reduce((a, m) => a + m.amount, 0))}</span>
            </div>
            <div>
              {c.milestones.map((m) => (
                <span key={m._id} className={`badge ${m.status}`} style={{ marginRight: 6 }}>{m.title}: {m.status}</span>
              ))}
            </div>
          </div>
        </Link>
      ))}
    </>
  );
}