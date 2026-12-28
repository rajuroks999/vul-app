import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiRequest } from '../lib/api';
import { formatCurrency, formatDateTime } from '../lib/format';
import type { Account, Payee, Transfer } from '../types';
import { Alert, EmptyState, LoadingBlock, Modal, PageHeader, StatusBadge } from '../components/UI';
import { IconPlus, IconTransfer } from '../components/Icons';

export default function Transfers() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [payees, setPayees] = useState<Payee[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [fromAccountId, setFromAccountId] = useState('');
  const [transferType, setTransferType] = useState<'internal' | 'external'>('external');
  const [toPayeeId, setToPayeeId] = useState('');
  const [toAccountNumber, setToAccountNumber] = useState('');
  const [toName, setToName] = useState('');
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, payeeRes, trRes] = await Promise.all([
        apiRequest<{ accounts: Account[] }>('/accounts'),
        apiRequest<{ payees: Payee[] }>('/payees'),
        apiRequest<{ transfers: Transfer[] }>('/transfers'),
      ]);
      setAccounts(accRes.accounts);
      setPayees(payeeRes.payees);
      setTransfers(trRes.transfers);
      if (accRes.accounts.length > 0 && !fromAccountId) {
        setFromAccountId(String(accRes.accounts[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [fromAccountId]);

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedAccount = useMemo(
    () => accounts.find((a) => String(a.id) === fromAccountId),
    [accounts, fromAccountId]
  );

  const filteredPayees = useMemo(
    () => payees.filter((p) => p.type === transferType),
    [payees, transferType]
  );

  const resetForm = () => {
    setToPayeeId('');
    setToAccountNumber('');
    setToName('');
    setAmount('');
    setMemo('');
    setError(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ transfer: Transfer; newBalance: number }>('/transfers', {
        method: 'POST',
        body: {
          fromAccountId: Number(fromAccountId),
          toPayeeId: toPayeeId ? Number(toPayeeId) : null,
          toAccountNumber: toAccountNumber || null,
          toName: toName || null,
          amount: Number(amount),
          type: transferType,
          memo: memo || null,
        },
      });
      setSuccess(
        `Transfer ${res.transfer.reference} submitted for ${formatCurrency(Number(res.transfer.amount), res.transfer.currency)}.`
      );
      setModalOpen(false);
      resetForm();
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer failed');
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = transfers.filter((t) => t.status === 'pending').length;

  return (
    <div>
      <PageHeader
        title="Wire Transfers"
        subtitle="Originate internal transfers between ApexTrust accounts or external wires to registered payees."
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
            <IconPlus className="h-4 w-4" /> New wire transfer
          </button>
        }
      />

      {success && (
        <div className="mb-4">
          <Alert variant="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total transfers</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{transfers.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pending approval</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{pendingCount}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total volume</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {formatCurrency(transfers.reduce((s, t) => s + Number(t.amount), 0))}
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Transfer history</h2>
        </div>
        {loading ? (
          <LoadingBlock label="Loading transfers…" />
        ) : transfers.length === 0 ? (
          <EmptyState
            icon={<IconTransfer className="h-5 w-5" />}
            title="No transfers yet"
            description="Originate your first wire transfer to get started."
            action={
              <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
                <IconPlus className="h-4 w-4" /> New wire transfer
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Reference</th>
                  <th className="table-th">Date</th>
                  <th className="table-th">From</th>
                  <th className="table-th">To</th>
                  <th className="table-th">Type</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transfers.map((tr) => (
                  <tr key={tr.id} className="hover:bg-slate-50">
                    <td className="table-td font-mono text-xs text-slate-600">{tr.reference}</td>
                    <td className="table-td whitespace-nowrap text-xs text-slate-500">{formatDateTime(tr.created_at)}</td>
                    <td className="table-td text-xs text-slate-600">{tr.from_account_name}</td>
                    <td className="table-td">
                      <p className="text-sm font-medium text-slate-800">{tr.to_name || tr.payee_name || 'External payee'}</p>
                      {tr.payee_bank && <p className="text-xs text-slate-400">{tr.payee_bank}</p>}
                    </td>
                    <td className="table-td text-xs capitalize text-slate-500">{tr.type}</td>
                    <td className="table-td">
                      <StatusBadge status={tr.status} />
                    </td>
                    <td className="table-td text-right font-semibold">
                      {formatCurrency(Number(tr.amount), tr.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          resetForm();
        }}
        title="New wire transfer"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                resetForm();
              }}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" form="transfer-form" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting…' : 'Submit transfer'}
            </button>
          </>
        }
      >
        {error && (
          <div className="mb-4">
            <Alert variant="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          </div>
        )}
        <form id="transfer-form" onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">From account</label>
            <select
              value={fromAccountId}
              onChange={(e) => setFromAccountId(e.target.value)}
              className="input"
              required
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {formatCurrency(Number(a.balance), a.currency)}
                </option>
              ))}
            </select>
            {selectedAccount && (
              <p className="mt-1.5 text-xs text-slate-500">
                Available balance: {formatCurrency(Number(selectedAccount.balance), selectedAccount.currency)}
              </p>
            )}
          </div>

          <div>
            <label className="label">Transfer type</label>
            <div className="grid grid-cols-2 gap-2">
              {(['external', 'internal'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTransferType(t);
                    setToPayeeId('');
                  }}
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold capitalize transition ${
                    transferType === t
                      ? 'border-navy-600 bg-navy-50 text-navy-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t === 'external' ? 'External wire' : 'Internal transfer'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Payee</label>
            <select value={toPayeeId} onChange={(e) => setToPayeeId(e.target.value)} className="input">
              <option value="">Select a payee…</option>
              {filteredPayees.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.bank_name}
                </option>
              ))}
            </select>
          </div>

          {!toPayeeId && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Recipient name</label>
                <input value={toName} onChange={(e) => setToName(e.target.value)} className="input" placeholder="Recipient" />
              </div>
              <div>
                <label className="label">Account number</label>
                <input
                  value={toAccountNumber}
                  onChange={(e) => setToAccountNumber(e.target.value)}
                  className="input"
                  placeholder="Destination account"
                />
              </div>
            </div>
          )}

          <div>
            <label className="label">Amount ({selectedAccount?.currency || 'USD'})</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input"
              placeholder="0.00"
            />
          </div>

          <div>
            <label className="label">Memo (optional)</label>
            <input value={memo} onChange={(e) => setMemo(e.target.value)} className="input" placeholder="Invoice #, purpose…" />
          </div>
        </form>
      </Modal>
    </div>
  );
}
