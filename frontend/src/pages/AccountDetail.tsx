import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest, downloadFile } from '../lib/api';
import { accountTypeLabel, formatAccountNumber, formatCurrency, formatDate } from '../lib/format';
import type { Account, Transaction } from '../types';
import { BalanceAreaChart } from '../components/Charts';
import { Alert, EmptyState, LoadingBlock, PageHeader, StatusBadge } from '../components/UI';
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconDownload,
  IconTransfer,
} from '../components/Icons';

export default function AccountDetail() {
  const { id } = useParams<{ id: string }>();
  const [account, setAccount] = useState<Account | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ account: Account; transactions: Transaction[] }>(
          `/accounts/${id}/transactions`
        );
        if (!active) return;
        setAccount(res.account);
        setTransactions(res.transactions);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load account');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const stats = useMemo(() => {
    const credits = transactions.filter((t) => t.type === 'credit').reduce((s, t) => s + Number(t.amount), 0);
    const debits = transactions.filter((t) => t.type === 'debit').reduce((s, t) => s + Number(t.amount), 0);
    return { credits, debits };
  }, [transactions]);

  const handleExport = async (format: 'csv' | 'pdf') => {
    setExporting(true);
    try {
      await downloadFile(
        `/transactions/export?format=${format}&accountId=${id}`,
        `apextrust-account-${id}.${format}`
      );
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading account details…" />;

  if (error || !account) {
    return (
      <div>
        <Alert variant="error" title="Unable to load account">
          {error || 'Account not found'}
        </Alert>
        <Link to="/accounts" className="btn-secondary mt-4">
          Back to accounts
        </Link>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={account.name}
        subtitle={`${accountTypeLabel(account.type)} · ${formatAccountNumber(account.account_number)} · Routing ${account.routing_number}`}
        actions={
          <>
            <button type="button" onClick={() => handleExport('csv')} disabled={exporting} className="btn-secondary">
              <IconDownload className="h-4 w-4" /> CSV
            </button>
            <button type="button" onClick={() => handleExport('pdf')} disabled={exporting} className="btn-secondary">
              <IconDownload className="h-4 w-4" /> PDF
            </button>
            <Link to="/transfers" className="btn-primary">
              <IconTransfer className="h-4 w-4" /> Transfer
            </Link>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card bg-navy-900 p-6 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-300">Current balance</p>
          <p className="mt-2 text-3xl font-bold tracking-tight">
            {formatCurrency(Number(account.balance), account.currency)}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <StatusBadge status={account.status} />
            <span className="text-xs text-navy-300">{account.currency}</span>
          </div>
          <dl className="mt-6 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-navy-300">Account number</dt>
              <dd className="font-mono">{account.account_number}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-navy-300">Routing number</dt>
              <dd className="font-mono">{account.routing_number}</dd>
            </div>
            {account.credit_limit && (
              <div className="flex justify-between">
                <dt className="text-navy-300">Credit limit</dt>
                <dd>{formatCurrency(Number(account.credit_limit), account.currency)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-navy-300">Opened</dt>
              <dd>{formatDate(account.created_at)}</dd>
            </div>
          </dl>
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="card-title">Balance activity</h2>
            <div className="flex gap-4 text-xs">
              <span className="text-emerald-600">Credits {formatCurrency(stats.credits, account.currency)}</span>
              <span className="text-slate-500">Debits {formatCurrency(stats.debits, account.currency)}</span>
            </div>
          </div>
          <BalanceAreaChart transactions={transactions} currency={account.currency} height={200} />
        </div>
      </div>

      <div className="mt-5 card">
        <div className="card-header">
          <h2 className="card-title">Transaction history</h2>
          <span className="text-xs text-slate-400">{transactions.length} transactions</span>
        </div>
        {transactions.length === 0 ? (
          <EmptyState title="No transactions" description="This account has no recorded activity yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Date</th>
                  <th className="table-th">Description</th>
                  <th className="table-th">Category</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="table-td whitespace-nowrap text-xs text-slate-500">{formatDate(tx.created_at)}</td>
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
                          {tx.memo && <p className="text-xs text-slate-400">{tx.memo}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="table-td text-xs text-slate-500">{tx.category || 'General'}</td>
                    <td className="table-td">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td
                      className={`table-td text-right font-semibold ${
                        tx.type === 'credit' ? 'text-emerald-600' : 'text-slate-800'
                      }`}
                    >
                      {tx.type === 'credit' ? '+' : '−'}
                      {formatCurrency(Number(tx.amount), account.currency)}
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
