import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api';
import { formatCurrency, formatDateTime } from '../../lib/format';
import type { AdminStats, Ticket, Transfer } from '../../types';
import { LoadingBlock, PageHeader, StatusBadge } from '../../components/UI';
import {
  IconChevronRight,
  IconTicket,
  IconTransfer,
  IconUsers,
  IconWallet,
} from '../../components/Icons';

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [statsRes, trRes, tkRes] = await Promise.all([
          apiRequest<AdminStats>('/admin/stats'),
          apiRequest<{ transfers: Transfer[] }>('/admin/transfers'),
          apiRequest<{ tickets: Ticket[] }>('/admin/tickets'),
        ]);
        setStats(statsRes);
        setTransfers(trRes.transfers);
        setTickets(tkRes.tickets);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading || !stats) return <LoadingBlock label="Loading back-office metrics…" />;

  const cards = [
    { label: 'Customers', value: String(stats.users), icon: IconUsers, accent: 'bg-navy-50 text-navy-700' },
    { label: 'Accounts', value: String(stats.accounts), icon: IconWallet, accent: 'bg-emerald-50 text-emerald-700' },
    {
      label: 'Total deposits',
      value: formatCurrency(stats.totalBalance),
      icon: IconWallet,
      accent: 'bg-sky-50 text-sky-700',
    },
    {
      label: 'Pending wires',
      value: String(stats.pendingTransfers),
      icon: IconTransfer,
      accent: 'bg-amber-50 text-amber-700',
    },
    { label: 'Open tickets', value: String(stats.openTickets), icon: IconTicket, accent: 'bg-rose-50 text-rose-700' },
    {
      label: 'Transfer volume',
      value: formatCurrency(stats.transferVolume),
      icon: IconTransfer,
      accent: 'bg-slate-100 text-slate-700',
    },
  ];

  const pending = transfers.filter((t) => t.status === 'pending').slice(0, 5);

  return (
    <div>
      <PageHeader
        title="Back-Office Overview"
        subtitle="Operational metrics across customers, accounts, wire approvals, and support."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card flex items-center gap-4 p-5">
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{card.label}</p>
                <p className="mt-0.5 text-xl font-bold text-slate-900">{card.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Wires awaiting approval</h2>
            <Link to="/admin/transfers" className="flex items-center gap-1 text-xs font-semibold text-navy-700 hover:text-navy-900">
              View all <IconChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pending.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">No pending wires.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pending.map((tr) => (
                <div key={tr.id} className="flex items-center justify-between px-5 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{tr.owner_name}</p>
                    <p className="text-xs text-slate-500">
                      {tr.reference} → {tr.to_name || tr.payee_name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-slate-900">{formatCurrency(Number(tr.amount), tr.currency)}</p>
                    <StatusBadge status={tr.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent support tickets</h2>
            <Link to="/admin/tickets" className="flex items-center gap-1 text-xs font-semibold text-navy-700 hover:text-navy-900">
              View all <IconChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {tickets.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">No tickets.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {tickets.slice(0, 5).map((ticket) => (
                <Link
                  key={ticket.id}
                  to={`/admin/tickets/${ticket.id}`}
                  className="flex items-center justify-between px-5 py-3.5 transition hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800">{ticket.subject}</p>
                    <p className="text-xs text-slate-500">
                      {ticket.customer_name} · {formatDateTime(ticket.updated_at)}
                    </p>
                  </div>
                  <StatusBadge status={ticket.status} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
