import { Routes, Route, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from './features/authSlice';
import { formatPaise } from './utils/money';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import NewContract from './pages/NewContract';
import ContractDetail from './pages/ContractDetail';
import Ledger from './pages/Ledger';

export default function App() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const wallet = useSelector((s) => s.wallet);

  if (!user) return <Login />;

  return (
    <>
      <nav className="nav">
        <Link to="/">Dashboard</Link>
        <Link to="/ledger">Ledger</Link>
        <span className="spacer" />
        <span>Available: <b>{formatPaise(wallet.availableBalance)}</b></span>
        <span>Locked: <b>{formatPaise(wallet.lockedBalance)}</b></span>
        <span>{user.name} ({user.role})</span>
        <button onClick={() => dispatch(logout())}>Logout</button>
      </nav>
      <main className="page">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/contracts/new" element={<NewContract />} />
          <Route path="/contracts/:id" element={<ContractDetail />} />
          <Route path="/ledger" element={<Ledger />} />
        </Routes>
      </main>
    </>
  );
}