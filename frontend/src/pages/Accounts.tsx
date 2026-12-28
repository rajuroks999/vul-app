import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { accountTypeLabel, formatAccountNumber, formatCurrency, maskAccount } from '../lib/format';
import type { Account } from '../types';
import { EmptyState, LoadingBlock, PageHeader, StatusBadge } from '../components/UI';
import { IconChevronRight, IconWallet } from '../components/Icons';

const typeGradient: Record<string, string> = {
  checking: 'from-navy-800 to-navy-950',
  savings: 'from-emerald-800 to-navy-900',
  credit: 'from-slate-800 to-navy-900',
};

export default function Accounts() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ accounts: Account[] }>('/accounts');
        setAccounts(res.accounts);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <LoadingBlock label="Loading accounts…" />;

  return (
    <div>
      <PageHeader
        title="Accounts"
        subtitle="All of your ApexTrust deposit, savings, and credit accounts in one place."
      />

      {accounts.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconWallet className="h-5 w-5" />}
            title="No accounts found"
            description="Contact your relationship manager to open an account."
          />
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {accounts.map((account) => (
            <Link
              key={account.id}
              to={`/accounts/${account.id}`}
              className="group card overflow-hidden transition hover:shadow-lift"
            >
              <div className={`relative bg-gradient-to-br ${typeGradient[account.type] || typeGradient.checking} p-5 text-white`}>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-white/60">
                      {accountTypeLabel(account.type)}
                    </p>
                    <p className="mt-1 text-sm font-semibold">{account.name}</p>
                  </div>
                  <StatusBadge status={account.status} />
                </div>
                <p className="mt-6 text-2xl font-bold tracking-tight">
                  {formatCurrency(Number(account.balance), account.currency)}
                </p>
                <p className="mt-1 text-xs text-white/60">
                  {account.type === 'credit' && account.credit_limit
                    ? `Credit limit ${formatCurrency(Number(account.credit_limit), account.currency)}`
                    : `Available balance · ${account.currency}`}
                </p>
                <div className="mt-5 flex items-center justify-between font-mono text-xs text-white/70">
                  <span>{formatAccountNumber(account.account_number)}</span>
                  <span>{account.currency}</span>
                </div>
              </div>
              <div className="flex items-center justify-between px-5 py-3.5 text-xs text-slate-500">
                <span>Routing {account.routing_number}</span>
                <span className="flex items-center gap-1 font-semibold text-navy-700 group-hover:text-navy-900">
                  Details <IconChevronRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-6 card p-5">
        <h2 className="card-title mb-3">Account numbers at a glance</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="table-th">Account</th>
                <th className="table-th">Type</th>
                <th className="table-th">Account number</th>
                <th className="table-th">Routing</th>
                <th className="table-th text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.map((account) => (
                <tr key={account.id} className="hover:bg-slate-50">
                  <td className="table-td font-medium text-slate-800">{account.name}</td>
                  <td className="table-td text-slate-500">{accountTypeLabel(account.type)}</td>
                  <td className="table-td font-mono text-xs">{maskAccount(account.account_number)}</td>
                  <td className="table-td font-mono text-xs text-slate-500">{account.routing_number}</td>
                  <td className="table-td text-right font-semibold">
                    {formatCurrency(Number(account.balance), account.currency)}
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
