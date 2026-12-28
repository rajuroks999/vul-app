import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { accountTypeLabel, formatCurrency, formatDate, maskAccount } from '../lib/format';
import type { Account, Transaction, Transfer } from '../types';
import { BalanceAreaChart, SpendingDonut } from '../components/Charts';
import { EmptyState, LoadingBlock, PageHeader, StatusBadge } from '../components/UI';
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronRight,
  IconPlus,
  IconTransfer,
  IconWallet,
} from '../components/Icons';

const DONUT_COLORS = ['#1d3550', '#355c84', '#47749f', '#6a93ba', '#10b981', '#94a3b8'];

export default function Dashboard() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [accRes, txRes, trRes] = await Promise.all([
          apiRequest<{ accounts: Account[] }>('/accounts'),
          apiRequest<{ transactions: Transaction[] }>('/transactions?limit=60'),
          apiRequest<{ transfers: Transfer[] }>('/transfers'),
        ]);
        if (!active) return;
        setAccounts(accRes.accounts);
        setTransactions(txRes.transactions);
        setTransfers(trRes.transfers);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const totalUsd = useMemo(
    () => accounts.filter((a) => a.currency === 'USD').reduce((sum, a) => sum + Number(a.balance), 0),
    [accounts]
  );

  const pendingTransfers = useMemo(
    () => transfers.filter((t) => t.status === 'pending').slice(0, 4),
    [transfers]
  );

  const spendingSegments = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== 'debit') continue;
      const key = tx.category || 'Other';
      totals.set(key, (totals.get(key) || 0) + Number(tx.amount));
    }
    return [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value], i) => ({ label, value, color: DONUT_COLORS[i % DONUT_COLORS.length] }));
  }, [transactions]);

  const recentTransactions = useMemo(() => transactions.slice(0, 8), [transactions]);

  if (loading) {
    return <LoadingBlock label="Loading your accounts…" />;
  }

  return (
    <div>
      <PageHeader
        title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${
          user?.name?.split(' ')[0] || 'there'
        }`}
        subtitle="Here is a summary of your ApexTrust accounts and recent activity."
        actions={
          <>
            <Link to="/transfers" className="btn-secondary">
              <IconTransfer className="h-4 w-4" /> New transfer
            </Link>
            <Link to="/accounts" className="btn-primary">
              <IconPlus className="h-4 w-4" /> View accounts
            </Link>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card relative overflow-hidden bg-navy-900 p-6 text-white lg:col-span-2">
          <div
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              background:
                'radial-gradient(500px circle at 90% 10%, rgba(16,185,129,0.28), transparent 45%), radial-gradient(400px circle at 10% 90%, rgba(71,116,159,0.5), transparent 50%)',
            }}
          />
          <div className="relative">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-navy-300">
                  Total balance · USD accounts
                </p>
                <p className="mt-2 text-4xl font-bold tracking-tight">{formatCurrency(totalUsd, 'USD')}</p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
                <IconWallet className="h-5 w-5 text-accent-300" />
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-navy-300">Accounts</p>
                <p className="mt-0.5 text-lg font-semibold">{accounts.length}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-navy-300">Pending wires</p>
                <p className="mt-0.5 text-lg font-semibold">{transfers.filter((t) => t.status === 'pending').length}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-navy-300">KYC status</p>
                <p className="mt-0.5 text-lg font-semibold capitalize">{user?.kycStatus || user?.kyc_status || 'pending'}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="card-title">Cash flow trend</h2>
            <span className="text-[11px] font-medium text-slate-400">Last 30 transactions</span>
          </div>
          <BalanceAreaChart transactions={transactions} height={190} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="card-header">
            <h2 className="card-title">Your accounts</h2>
            <Link to="/accounts" className="flex items-center gap-1 text-xs font-semibold text-navy-700 hover:text-navy-900">
              View all <IconChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {accounts.map((account) => (
              <Link
                key={account.id}
                to={`/accounts/${account.id}`}
                className="flex items-center justify-between px-5 py-4 transition hover:bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-50 text-navy-700">
                    <IconWallet className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{account.name}</p>
                    <p className="text-xs text-slate-500">
                      {accountTypeLabel(account.type)} · {maskAccount(account.account_number)}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900">{formatCurrency(Number(account.balance), account.currency)}</p>
                  <p className="text-[11px] text-slate-400">{account.currency}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="card-title mb-4">Spending by category</h2>
          {spendingSegments.length > 0 ? (
            <SpendingDonut segments={spendingSegments} />
          ) : (
            <EmptyState title="No spending yet" description="Debit transactions will appear here." />
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="card-header">
            <h2 className="card-title">Recent transactions</h2>
            <Link to="/transactions" className="flex items-center gap-1 text-xs font-semibold text-navy-700 hover:text-navy-900">
              View all <IconChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Description</th>
                  <th className="table-th">Account</th>
                  <th className="table-th">Date</th>
                  <th className="table-th text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full ${
                            tx.type === 'credit' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {tx.type === 'credit' ? (
                            <IconArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <IconArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">{tx.description}</p>
                          <p className="text-xs text-slate-400">{tx.category || 'General'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-td text-xs text-slate-500">{tx.account_name}</td>
                    <td className="table-td text-xs text-slate-500">{formatDate(tx.created_at)}</td>
                    <td
                      className={`table-td text-right font-semibold ${
                        tx.type === 'credit' ? 'text-emerald-600' : 'text-slate-800'
                      }`}
                    >
                      {tx.type === 'credit' ? '+' : '−'}
                      {formatCurrency(Number(tx.amount), tx.currency || 'USD')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Pending wires</h2>
            <Link to="/transfers" className="text-xs font-semibold text-navy-700 hover:text-navy-900">
              Manage
            </Link>
          </div>
          {pendingTransfers.length === 0 ? (
            <EmptyState title="No pending transfers" description="New wires awaiting approval will appear here." />
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingTransfers.map((tr) => (
                <div key={tr.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-800">{tr.to_name || tr.payee_name || 'External payee'}</p>
                    <StatusBadge status={tr.status} />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                    <span>{tr.reference}</span>
                    <span className="font-semibold text-slate-700">{formatCurrency(Number(tr.amount), tr.currency)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
