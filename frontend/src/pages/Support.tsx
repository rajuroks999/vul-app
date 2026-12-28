import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { formatDateTime, relativeTime } from '../lib/format';
import type { Ticket } from '../types';
import { Alert, EmptyState, LoadingBlock, Modal, PageHeader, StatusBadge } from '../components/UI';
import { IconChevronRight, IconPlus, IconTicket } from '../components/Icons';

const CATEGORIES = ['general', 'dispute', 'wire', 'kyc', 'fraud', 'account'];
const PRIORITIES = ['low', 'normal', 'high', 'urgent'];

export default function Support() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('general');
  const [priority, setPriority] = useState('normal');
  const [message, setMessage] = useState('');

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ tickets: Ticket[] }>('/tickets');
      setTickets(res.tickets);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest('/tickets', {
        method: 'POST',
        body: { subject, category, priority, message },
      });
      setModalOpen(false);
      setSubject('');
      setCategory('general');
      setPriority('normal');
      setMessage('');
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Support & Disputes"
        subtitle="Open a support ticket, dispute a transaction, or track an existing case."
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
            <IconPlus className="h-4 w-4" /> New ticket
          </button>
        }
      />

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Your tickets</h2>
          <span className="text-xs text-slate-400">{tickets.length} total</span>
        </div>
        {loading ? (
          <LoadingBlock label="Loading tickets…" />
        ) : tickets.length === 0 ? (
          <EmptyState
            icon={<IconTicket className="h-5 w-5" />}
            title="No support tickets"
            description="Need help with a transaction or your account? Open a ticket and our team will respond."
            action={
              <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
                <IconPlus className="h-4 w-4" /> New ticket
              </button>
            }
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {tickets.map((ticket) => (
              <Link
                key={ticket.id}
                to={`/support/${ticket.id}`}
                className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900">{ticket.subject}</p>
                    <StatusBadge status={ticket.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    #{ticket.id} · {ticket.category} · {ticket.priority} priority · {ticket.message_count ?? 0} messages ·{' '}
                    {relativeTime(ticket.updated_at)}
                  </p>
                </div>
                <IconChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Open a support ticket"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="ticket-form" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting…' : 'Submit ticket'}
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
        <form id="ticket-form" onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Subject</label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="input"
              placeholder="Brief summary of your issue"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="input">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className="input">
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Message</label>
            <textarea
              required
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="input resize-none"
              placeholder="Describe the issue in detail…"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
