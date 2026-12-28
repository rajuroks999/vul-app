import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiRequest, downloadFile } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, initials } from '../lib/format';
import type { KycDocument, StatementFile, User } from '../types';
import { Alert, EmptyState, LoadingBlock, PageHeader, StatusBadge } from '../components/UI';
import { IconDownload, IconShield, IconUpload, IconUser } from '../components/Icons';

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState<User | null>(null);
  const [documents, setDocuments] = useState<KycDocument[]>([]);
  const [statements, setStatements] = useState<StatementFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [documentType, setDocumentType] = useState('identity');
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [profileRes, docsRes, stmtRes] = await Promise.all([
        apiRequest<{ profile: User }>('/profile'),
        apiRequest<{ documents: KycDocument[] }>('/kyc/documents'),
        apiRequest<{ statements: StatementFile[] }>('/statements'),
      ]);
      setProfile(profileRes.profile);
      setName(profileRes.profile.name || '');
      setPhone(profileRes.profile.phone || '');
      setAddress(profileRes.profile.address || '');
      setDocuments(docsRes.documents);
      setStatements(stmtRes.statements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load profile');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest('/profile', { method: 'PUT', body: { name, phone, address } });
      setSuccess('Profile updated successfully.');
      await refreshUser();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile');
    } finally {
      setSaving(false);
    }
  };

  const uploadDocument = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please choose a file to upload.');
      return;
    }
    setUploading(true);
    setError(null);
    setSuccess(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', documentType);
      await apiRequest('/kyc/upload', { method: 'POST', formData });
      setSuccess(`Uploaded "${file.name}" for KYC review.`);
      setFile(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const downloadStatement = async (statement: StatementFile) => {
    try {
      await downloadFile(`/statements/download?file=${encodeURIComponent(statement.name)}`, statement.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed');
    }
  };

  if (loading) return <LoadingBlock label="Loading profile…" />;

  const kycStatus = profile?.kyc_status || user?.kycStatus || 'pending';

  return (
    <div>
      <PageHeader
        title="Profile & KYC"
        subtitle="Manage your personal details, identity verification documents, and account statements."
      />

      {error && (
        <div className="mb-4">
          <Alert variant="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {success && (
        <div className="mb-4">
          <Alert variant="success" onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-navy-800 text-lg font-bold text-white">
              {initials(profile?.name || 'User')}
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">{profile?.name}</p>
              <p className="text-sm text-slate-500">{profile?.email}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="badge bg-navy-50 capitalize text-navy-700 ring-navy-600/20">{profile?.role}</span>
                <StatusBadge status={kycStatus} />
              </div>
            </div>
          </div>
          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Customer since</dt>
              <dd className="font-medium text-slate-800">
                {profile?.created_at ? formatDateTime(profile.created_at) : '—'}
              </dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Phone</dt>
              <dd className="font-medium text-slate-800">{profile?.phone || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Address</dt>
              <dd className="max-w-[60%] text-right font-medium text-slate-800">{profile?.address || '—'}</dd>
            </div>
          </dl>
        </div>

        <div className="card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2">
            <IconUser className="h-4 w-4 text-navy-600" />
            <h2 className="card-title">Personal information</h2>
          </div>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Full name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className="input" required />
              </div>
              <div>
                <label className="label">Email</label>
                <input value={profile?.email || ''} className="input" disabled />
              </div>
            </div>
            <div>
              <label className="label">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" placeholder="+1 (212) 555-0100" />
            </div>
            <div>
              <label className="label">Mailing address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} className="input" placeholder="Street, City, State ZIP" />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="card">
          <div className="card-header">
            <div className="flex items-center gap-2">
              <IconShield className="h-4 w-4 text-navy-600" />
              <h2 className="card-title">KYC document upload</h2>
            </div>
            <StatusBadge status={kycStatus} />
          </div>
          <div className="p-5">
            <form onSubmit={uploadDocument} className="space-y-4">
              <div>
                <label className="label">Document type</label>
                <select value={documentType} onChange={(e) => setDocumentType(e.target.value)} className="input">
                  <option value="identity">Government-issued ID</option>
                  <option value="passport">Passport</option>
                  <option value="proof_of_address">Proof of address</option>
                  <option value="business_registration">Business registration</option>
                </select>
              </div>
              <div>
                <label className="label">File</label>
                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="block w-full cursor-pointer rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-navy-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:border-navy-400"
                />
                <p className="mt-1.5 text-xs text-slate-400">Accepted: PDF, JPG, PNG · Max 10 MB</p>
              </div>
              <button type="submit" disabled={uploading} className="btn-primary">
                <IconUpload className="h-4 w-4" /> {uploading ? 'Uploading…' : 'Upload document'}
              </button>
            </form>

            <div className="mt-6">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Uploaded documents
              </h3>
              {documents.length === 0 ? (
                <p className="text-sm text-slate-400">No documents uploaded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800">{doc.original_name}</p>
                        <p className="text-xs text-slate-400">
                          {doc.document_type.replace(/_/g, ' ')} · {formatDateTime(doc.uploaded_at)}
                        </p>
                      </div>
                      <StatusBadge status={doc.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Account statements</h2>
            <span className="text-xs text-slate-400">{statements.length} files</span>
          </div>
          {statements.length === 0 ? (
            <EmptyState title="No statements available" description="Monthly statements will appear here." />
          ) : (
            <div className="divide-y divide-slate-100">
              {statements.map((stmt) => (
                <div key={stmt.name} className="flex items-center justify-between px-5 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{stmt.name}</p>
                    <p className="text-xs text-slate-400">
                      {(stmt.size / 1024).toFixed(1)} KB · {formatDateTime(stmt.modifiedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void downloadStatement(stmt)}
                    className="btn-secondary btn-sm"
                  >
                    <IconDownload className="h-3.5 w-3.5" /> Download
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
