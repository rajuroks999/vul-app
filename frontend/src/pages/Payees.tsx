import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiRequest } from '../lib/api';
import { formatAccountNumber } from '../lib/format';
import type { Payee } from '../types';
import { Alert, EmptyState, LoadingBlock, Modal, PageHeader } from '../components/UI';
import { IconBuilding, IconCheck, IconGlobe, IconPlus, IconUsers, IconX } from '../components/Icons';

interface WebhookResult {
  url: string;
  status?: number;
  contentType?: string | null;
  bodySnippet?: string;
  error?: string;
  detail?: string;
}

export default function Payees() {
  const [payees, setPayees] = useState<Payee[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [routingNumber, setRoutingNumber] = useState('');
  const [type, setType] = useState<'external' | 'internal'>('external');
  const [email, setEmail] = useState('');

  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookLoading, setWebhookLoading] = useState(false);
  const [webhookResult, setWebhookResult] = useState<WebhookResult | null>(null);
  const [webhookError, setWebhookError] = useState<string | null>(null);

  const loadPayees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ payees: Payee[] }>('/payees');
      setPayees(res.payees);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayees();
  }, [loadPayees]);

  const resetForm = () => {
    setName('');
    setBankName('');
    setAccountNumber('');
    setRoutingNumber('');
    setType('external');
    setEmail('');
    setError(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest('/payees', {
        method: 'POST',
        body: { name, bankName, accountNumber, routingNumber, type, email },
      });
      setSuccess(`Payee "${name}" added successfully.`);
      setModalOpen(false);
      resetForm();
      await loadPayees();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add payee');
    } finally {
      setSubmitting(false);
    }
  };

  const removePayee = async (id: number) => {
    try {
      await apiRequest(`/payees/${id}`, { method: 'DELETE' });
      await loadPayees();
    } catch (err) {
      setSuccess(null);
      setError(err instanceof Error ? err.message : 'Unable to remove payee');
    }
  };

  const verifyWebhook = async (e: FormEvent) => {
    e.preventDefault();
    setWebhookError(null);
    setWebhookResult(null);
    setWebhookLoading(true);
    try {
      const res = await apiRequest<WebhookResult>('/payees/verify-webhook', {
        method: 'POST',
        body: { url: webhookUrl },
      });
      setWebhookResult(res);
    } catch (err) {
      setWebhookError(err instanceof Error ? err.message : 'Webhook verification failed');
    } finally {
      setWebhookLoading(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Payees & Beneficiaries"
        subtitle="Manage saved recipients for wire transfers and verify external bank webhook endpoints."
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
            <IconPlus className="h-4 w-4" /> Add payee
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
      {error && !modalOpen && (
        <div className="mb-4">
          <Alert variant="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {loading ? (
            <div className="card">
              <LoadingBlock label="Loading payees…" />
            </div>
          ) : payees.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<IconUsers className="h-5 w-5" />}
                title="No payees saved"
                description="Add a beneficiary to send wire transfers."
                action={
                  <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
                    <IconPlus className="h-4 w-4" /> Add payee
                  </button>
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {payees.map((payee) => (
                <div key={payee.id} className="card p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-50 text-navy-700">
                        {payee.type === 'internal' ? (
                          <IconUsers className="h-5 w-5" />
                        ) : (
                          <IconBuilding className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{payee.name}</p>
                        <p className="text-xs text-slate-500">{payee.bank_name}</p>
                      </div>
                    </div>
                    <span
                      className={`badge ${
                        payee.type === 'internal'
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                          : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                      }`}
                    >
                      {payee.type}
                    </span>
                  </div>
                  <dl className="mt-4 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Account</dt>
                      <dd className="font-mono text-slate-700">{formatAccountNumber(payee.account_number)}</dd>
                    </div>
                    {payee.routing_number && (
                      <div className="flex justify-between">
                        <dt className="text-slate-400">Routing</dt>
                        <dd className="font-mono text-slate-700">{payee.routing_number}</dd>
                      </div>
                    )}
                    {payee.email && (
                      <div className="flex justify-between">
                        <dt className="text-slate-400">Email</dt>
                        <dd className="text-slate-700">{payee.email}</dd>
                      </div>
                    )}
                  </dl>
                  <button
                    type="button"
                    onClick={() => void removePayee(payee.id)}
                    className="mt-4 flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                  >
                    <IconX className="h-3.5 w-3.5" /> Remove payee
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card h-fit p-5">
          <div className="mb-1 flex items-center gap-2">
            <IconGlobe className="h-4 w-4 text-navy-600" />
            <h2 className="card-title">Verify external bank webhook</h2>
          </div>
          <p className="mb-4 text-xs text-slate-500">
            Confirm that a beneficiary bank&apos;s webhook endpoint is reachable before enabling instant settlement.
          </p>
          <form onSubmit={verifyWebhook} className="space-y-3">
            <div>
              <label className="label">Webhook URL</label>
              <input
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                className="input"
                placeholder="https://bank.example.com/webhook"
                required
              />
            </div>
            <button type="submit" disabled={webhookLoading} className="btn-primary w-full">
              {webhookLoading ? 'Verifying…' : 'Verify endpoint'}
            </button>
          </form>

          {webhookError && (
            <div className="mt-4">
              <Alert variant="error">{webhookError}</Alert>
            </div>
          )}

          {webhookResult && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <IconCheck className="h-4 w-4 text-emerald-600" />
                HTTP {webhookResult.status ?? '—'}
                {webhookResult.contentType && (
                  <span className="font-normal text-slate-400">· {webhookResult.contentType}</span>
                )}
              </div>
              {webhookResult.bodySnippet && (
                <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded bg-white p-2 font-mono text-[11px] text-slate-600">
                  {webhookResult.bodySnippet}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          resetForm();
        }}
        title="Add payee"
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
            <button type="submit" form="payee-form" disabled={submitting} className="btn-primary">
              {submitting ? 'Saving…' : 'Save payee'}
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
        <form id="payee-form" onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Payee name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Acme Supplies LLC" />
          </div>
          <div>
            <label className="label">Bank name</label>
            <input required value={bankName} onChange={(e) => setBankName(e.target.value)} className="input" placeholder="First National Bank" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Account number</label>
              <input
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="input"
                placeholder="1234567890"
              />
            </div>
            <div>
              <label className="label">Routing number</label>
              <input value={routingNumber} onChange={(e) => setRoutingNumber(e.target.value)} className="input" placeholder="021000021" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Type</label>
              <select value={type} onChange={(e) => setType(e.target.value as 'external' | 'internal')} className="input">
                <option value="external">External</option>
                <option value="internal">Internal (ApexTrust)</option>
              </select>
            </div>
            <div>
              <label className="label">Email (optional)</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" placeholder="billing@payee.com" />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
