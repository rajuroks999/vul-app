import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { formatCurrency, formatDateTime, initials } from '../../lib/format';
import type { Account, User } from '../../types';
import { LoadingBlock, PageHeader, StatusBadge } from '../../components/UI';

interface AdminUser extends User {
  account_count: number;
  total_balance: number;
}

interface AdminAccount extends Account {
  owner_name: string;
  owner_email: string;
}

export default function AdminUsers() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'users' | 'accounts'>('users');

  useEffect(() => {
    (async () => {
      try {
        const [uRes, aRes] = await Promise.all([
          apiRequest<{ users: AdminUser[] }>('/admin/users'),
          apiRequest<{ accounts: AdminAccount[] }>('/admin/accounts'),
        ]);
        setUsers(uRes.users);
        setAccounts(aRes.accounts);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <LoadingBlock label="Loading customers…" />;

  return (
    <div>
      <PageHeader title="Customers & Accounts" subtitle="Directory of all registered customers and their accounts." />

      <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-1">
        {(['users', 'accounts'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold capitalize transition ${
              tab === t ? 'bg-navy-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t === 'users' ? `Customers (${users.length})` : `Accounts (${accounts.length})`}
          </button>
        ))}
      </div>

      {tab === 'users' ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Customer</th>
                  <th className="table-th">Role</th>
                  <th className="table-th">KYC</th>
                  <th className="table-th">Accounts</th>
                  <th className="table-th text-right">Total balance</th>
                  <th className="table-th">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-100 text-xs font-bold text-navy-800">
                          {initials(u.name)}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800">{u.name}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">
                      <span className="badge bg-navy-50 capitalize text-navy-700 ring-navy-600/20">{u.role}</span>
                    </td>
                    <td className="table-td">
                      <StatusBadge status={u.kyc_status || 'pending'} />
                    </td>
                    <td className="table-td">{u.account_count}</td>
                    <td className="table-td text-right font-semibold">{formatCurrency(Number(u.total_balance))}</td>
                    <td className="table-td text-xs text-slate-500">{formatDateTime(u.created_at || '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Account</th>
                  <th className="table-th">Owner</th>
                  <th className="table-th">Type</th>
                  <th className="table-th">Account number</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="table-td font-medium text-slate-800">{a.name}</td>
                    <td className="table-td">
                      <p className="text-sm text-slate-700">{a.owner_name}</p>
                      <p className="text-xs text-slate-400">{a.owner_email}</p>
                    </td>
                    <td className="table-td capitalize text-slate-500">{a.type}</td>
                    <td className="table-td font-mono text-xs">{a.account_number}</td>
                    <td className="table-td">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="table-td text-right font-semibold">
                      {formatCurrency(Number(a.balance), a.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
