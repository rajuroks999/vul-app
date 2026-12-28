import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest, downloadFile } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/format';
import type { Account, Transaction } from '../types';
import { Alert, EmptyState, LoadingBlock, PageHeader, StatusBadge } from '../components/UI';
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconDownload,
  IconSearch,
  IconTransactions,
} from '../components/Icons';

const CATEGORIES = [
  'Groceries',
  'Dining',
  'Shopping',
  'Transport',
  'Travel',
  'Health',
  'Utilities',
  'Technology',
  'Entertainment',
  'Cash',
  'Deposit',
  'Income',
  'Interest',
  'Transfer',
  'Refund',
  'Housing',
  'FX',
  'Home',
  'Insurance',
  'Business',
  'Tax',
];

export default function Transactions() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [accountId, setAccountId] = useState('');
  const [type, setType] = useState('');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (accountId) params.set('accountId', accountId);
      if (type) params.set('type', type);
      if (category) params.set('category', category);
      if (from) params.set('from', from);
      if (to) params.set('to', `${to}T23:59:59`);
      params.set('limit', '300');
      const res = await apiRequest<{ transactions: Transaction[] }>(`/transactions?${params.toString()}`);
      setTransactions(res.transactions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load transactions');
    } finally {
      setLoading(false);
    }
  }, [accountId, type, category, from, to]);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ accounts: Account[] }>('/accounts');
        setAccounts(res.accounts);
      } catch {
        // ignore
      }
    })();
  }, []);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const runSearch = async () => {
    if (!query.trim()) {
      setSearchError(null);
      await loadTransactions();
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const res = await apiRequest<{ transactions: Transaction[] }>(
        `/transactions/search?q=${encodeURIComponent(query.trim())}`
      );
      setTransactions(res.transactions);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setSearching(false);
    }
  };

  const clearFilters = () => {
    setQuery('');
    setAccountId('');
    setType('');
    setCategory('');
    setFrom('');
    setTo('');
    setSearchError(null);
  };

  const handleExport = async (format: 'csv' | 'pdf') => {
    setExporting(true);
    try {
      const params = new URLSearchParams({ format });
      if (accountId) params.set('accountId', accountId);
      await downloadFile(`/transactions/export?${params.toString()}`, `apextrust-transactions.${format}`);
    } finally {
      setExporting(false);
    }
  };

  const totals = useMemo(() => {
    const credits = transactions.filter((t) => t.type === 'credit').reduce((s, t) => s + Number(t.amount), 0);
    const debits = transactions.filter((t) => t.type === 'debit').reduce((s, t) => s + Number(t.amount), 0);
    return { credits, debits };
  }, [transactions]);

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle="Search, filter, and export activity across all of your accounts."
        actions={
          <>
            <button type="button" onClick={() => handleExport('csv')} disabled={exporting} className="btn-secondary">
              <IconDownload className="h-4 w-4" /> Export CSV
            </button>
            <button type="button" onClick={() => handleExport('pdf')} disabled={exporting} className="btn-secondary">
              <IconDownload className="h-4 w-4" /> Export PDF
            </button>
          </>
        }
      />

      <div className="card mb-5 p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void runSearch();
              }}
              className="input pl-9"
              placeholder="Search transaction descriptions (e.g. Amazon, payroll, wire)…"
            />
          </div>
          <button type="button" onClick={() => void runSearch()} disabled={searching} className="btn-primary lg:w-32">
            {searching ? 'Searching…' : 'Search'}
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="label">Account</label>
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="input">
              <option value="">All accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className="input">
              <option value="">All types</option>
              <option value="credit">Credit</option>
              <option value="debit">Debit</option>
            </select>
          </div>
          <div>
            <label className="label">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input">
              <option value="">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">From</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">To</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input" />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <button type="button" onClick={clearFilters} className="text-xs font-semibold text-navy-700 hover:text-navy-900">
            Clear all filters
          </button>
          <div className="flex gap-4 text-xs">
            <span className="text-emerald-600">Credits {formatCurrency(totals.credits)}</span>
            <span className="text-slate-500">Debits {formatCurrency(totals.debits)}</span>
          </div>
        </div>
      </div>

      {searchError && (
        <div className="mb-4">
          <Alert variant="error" title="Search error" onClose={() => setSearchError(null)}>
            {searchError}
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
          <h2 className="card-title">Results</h2>
          <span className="text-xs text-slate-400">{transactions.length} transactions</span>
        </div>
        {loading ? (
          <LoadingBlock label="Loading transactions…" />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={<IconTransactions className="h-5 w-5" />}
            title="No transactions match your filters"
            description="Try adjusting the search term, date range, or account filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Date</th>
                  <th className="table-th">Description</th>
                  <th className="table-th">Account</th>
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
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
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
                    <td className="table-td text-xs text-slate-500">{tx.account_name}</td>
                    <td className="table-td text-xs text-slate-500">{tx.category || 'General'}</td>
                    <td className="table-td">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td
                      className={`table-td whitespace-nowrap text-right font-semibold ${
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
        )}
      </div>
    </div>
  );
}
