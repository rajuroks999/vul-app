import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { formatCurrency, formatDateTime } from '../../lib/format';
import type { Transfer } from '../../types';
import { Alert, LoadingBlock, PageHeader, StatusBadge } from '../../components/UI';
import { IconCheck, IconX } from '../../components/Icons';

export default function AdminTransfers() {
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ transfers: Transfer[] }>('/admin/transfers');
      setTransfers(res.transfers);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: number, action: 'approve' | 'reject') => {
    setBusyId(id);
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/admin/transfers/${id}/${action}`, { method: 'POST' });
      setMessage(`Transfer #${id} ${action === 'approve' ? 'approved' : 'rejected'}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  const visible = filter === 'all' ? transfers : transfers.filter((t) => t.status === filter);

  if (loading) return <LoadingBlock label="Loading wire queue…" />;

  return (
    <div>
      <PageHeader title="Wire Approvals" subtitle="Review and approve or reject pending wire transfer requests." />

      {message && (
        <div className="mb-4">
          <Alert variant="success" onClose={() => setMessage(null)}>
            {message}
          </Alert>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <Alert variant="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-1">
        {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold capitalize transition ${
              filter === f ? 'bg-navy-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="table-th">Reference</th>
                <th className="table-th">Customer</th>
                <th className="table-th">From → To</th>
                <th className="table-th">Type</th>
                <th className="table-th">Status</th>
                <th className="table-th text-right">Amount</th>
                <th className="table-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((tr) => (
                <tr key={tr.id} className="hover:bg-slate-50">
                  <td className="table-td">
                    <p className="font-mono text-xs text-slate-700">{tr.reference}</p>
                    <p className="text-[11px] text-slate-400">{formatDateTime(tr.created_at)}</p>
                  </td>
                  <td className="table-td">
                    <p className="text-sm font-medium text-slate-800">{tr.owner_name}</p>
                    <p className="text-xs text-slate-400">{tr.owner_email}</p>
                  </td>
                  <td className="table-td text-xs text-slate-600">
                    <p>{tr.from_account_name}</p>
                    <p className="text-slate-400">→ {tr.to_name || tr.payee_name}</p>
                  </td>
                  <td className="table-td text-xs capitalize text-slate-500">{tr.type}</td>
                  <td className="table-td">
                    <StatusBadge status={tr.status} />
                  </td>
                  <td className="table-td text-right font-semibold">
                    {formatCurrency(Number(tr.amount), tr.currency)}
                  </td>
                  <td className="table-td">
                    {tr.status === 'pending' ? (
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyId === tr.id}
                          onClick={() => void act(tr.id, 'approve')}
                          className="btn-sm inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          <IconCheck className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === tr.id}
                          onClick={() => void act(tr.id, 'reject')}
                          className="btn-sm inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                        >
                          <IconX className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="block text-right text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
