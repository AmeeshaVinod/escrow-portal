import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchContract, fundMilestone, releaseMilestone, refundMilestone,
  openRelease, closeRelease, clearMutationError, selectSplitPreview,
} from '../features/contractsSlice';
import { formatPaise } from '../utils/money';

export default function ContractDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const { active, mutating, mutationError } = useSelector((s) => s.contracts);
  const split = useSelector(selectSplitPreview);

  useEffect(() => {
    dispatch(clearMutationError());
    dispatch(fetchContract(id));
  }, [id, dispatch]);

  if (!active) return <p>Loading...</p>;

  const isClient = user.role === 'CLIENT';
  const isPrimaryVendor = active.vendor._id === user.id;
  const arg = (m) => ({ milestoneId: m._id, amount: m.amount, role: user.role });

  return (
    <>
      <h2>{active.title}</h2>
      <p>
        Client: {active.client.name} · Vendor: {active.vendor.name}
        {active.subVendor && ` · Sub-vendor: ${active.subVendor.name} (${active.subVendorPercent}%)`}
      </p>
      {mutationError && <div className="error">Action failed and was rolled back: {mutationError}</div>}

      {active.milestones.map((m) => (
        <div className="card" key={m._id}>
          <div className="row">
            <div><b>{m.title}</b> · {formatPaise(m.amount)}</div>
            <span className={`badge ${m.status}`}>{m.status}</span>
          </div>
          <div style={{ marginTop: 10 }}>
            {isClient && m.status === 'PENDING' && (
              <button disabled={mutating[m._id]} onClick={() => dispatch(fundMilestone(arg(m)))}>Fund</button>
            )}
            {isClient && m.status === 'FUNDED' && (
              <button disabled={mutating[m._id]} onClick={() => dispatch(openRelease(m._id))}>Release…</button>
            )}
            {m.status === 'FUNDED' && (isClient || isPrimaryVendor) && (
              <button disabled={mutating[m._id]} onClick={() => dispatch(refundMilestone(arg(m)))}>Refund</button>
            )}
          </div>

          {split && split.milestone._id === m._id && m.status === 'FUNDED' && (
            <div className="card preview" style={{ marginTop: 10 }}>
              <b>Split preview</b>
              <div className="row"><span>Platform fee (2.5%)</span><span>{formatPaise(split.fee)}</span></div>
              {split.subPercent && (
                <div className="row"><span>Sub-vendor ({split.subPercent}% of net)</span><span>{formatPaise(split.sub)}</span></div>
              )}
              <div className="row"><span>Primary vendor (net)</span><span>{formatPaise(split.primary)}</span></div>
              <div className="row"><b>Total</b><b>{formatPaise(split.fee + split.sub + split.primary)}</b></div>
              <div style={{ marginTop: 8 }}>
                <button onClick={() => dispatch(releaseMilestone(arg(m)))}>Confirm release</button>
                <button onClick={() => dispatch(closeRelease())}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </>
  );
}