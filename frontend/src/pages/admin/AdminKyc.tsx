import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { KycDocument } from '../../types';
import { Alert, EmptyState, LoadingBlock, PageHeader, StatusBadge } from '../../components/UI';
import { IconCheck, IconShield, IconX } from '../../components/Icons';

export default function AdminKyc() {
  const [documents, setDocuments] = useState<KycDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ documents: KycDocument[] }>('/admin/kyc');
      setDocuments(res.documents);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const review = async (id: number, status: 'verified' | 'rejected') => {
    setBusyId(id);
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/admin/kyc/${id}/review`, { method: 'POST', body: { status } });
      setMessage(`Document #${id} marked as ${status}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review failed');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <LoadingBlock label="Loading KYC queue…" />;

  return (
    <div>
      <PageHeader title="KYC Review" subtitle="Review uploaded identity documents and update verification status." />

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

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Uploaded documents</h2>
          <span className="text-xs text-slate-400">{documents.length} documents</span>
        </div>
        {documents.length === 0 ? (
          <EmptyState
            icon={<IconShield className="h-5 w-5" />}
            title="No KYC documents"
            description="Customer-uploaded identity documents will appear here for review."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Document</th>
                  <th className="table-th">Customer</th>
                  <th className="table-th">Type</th>
                  <th className="table-th">Uploaded</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="table-td">
                      <p className="font-medium text-slate-800">{doc.original_name}</p>
                      <p className="font-mono text-[11px] text-slate-400">{doc.filename}</p>
                    </td>
                    <td className="table-td">
                      <p className="text-sm text-slate-700">{doc.owner_name}</p>
                      <p className="text-xs text-slate-400">{doc.owner_email}</p>
                    </td>
                    <td className="table-td text-xs capitalize text-slate-500">{doc.document_type.replace(/_/g, ' ')}</td>
                    <td className="table-td text-xs text-slate-500">{formatDateTime(doc.uploaded_at)}</td>
                    <td className="table-td">
                      <StatusBadge status={doc.status} />
                    </td>
                    <td className="table-td">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyId === doc.id}
                          onClick={() => void review(doc.id, 'verified')}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          <IconCheck className="h-3.5 w-3.5" /> Verify
                        </button>
                        <button
                          type="button"
                          disabled={busyId === doc.id}
                          onClick={() => void review(doc.id, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                        >
                          <IconX className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
