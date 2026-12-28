import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { Ticket } from '../../types';
import { LoadingBlock, PageHeader, StatusBadge } from '../../components/UI';
import { IconChevronRight } from '../../components/Icons';

export default function AdminTickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ tickets: Ticket[] }>('/admin/tickets');
        setTickets(res.tickets);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <LoadingBlock label="Loading support desk…" />;

  return (
    <div>
      <PageHeader title="Support Desk" subtitle="All customer support tickets and dispute cases." />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="table-th">Ticket</th>
                <th className="table-th">Customer</th>
                <th className="table-th">Category</th>
                <th className="table-th">Priority</th>
                <th className="table-th">Status</th>
                <th className="table-th">Updated</th>
                <th className="table-th" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((ticket) => (
                <tr key={ticket.id} className="hover:bg-slate-50">
                  <td className="table-td">
                    <p className="font-semibold text-slate-800">#{ticket.id} · {ticket.subject}</p>
                    <p className="text-xs text-slate-400">{ticket.message_count ?? 0} messages</p>
                  </td>
                  <td className="table-td">
                    <p className="text-sm text-slate-700">{ticket.customer_name}</p>
                    <p className="text-xs text-slate-400">{ticket.customer_email}</p>
                  </td>
                  <td className="table-td text-xs capitalize text-slate-500">{ticket.category}</td>
                  <td className="table-td text-xs capitalize text-slate-500">{ticket.priority}</td>
                  <td className="table-td">
                    <StatusBadge status={ticket.status} />
                  </td>
                  <td className="table-td text-xs text-slate-500">{formatDateTime(ticket.updated_at)}</td>
                  <td className="table-td text-right">
                    <Link
                      to={`/admin/tickets/${ticket.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:text-navy-900"
                    >
                      Open <IconChevronRight className="h-3.5 w-3.5" />
                    </Link>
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
