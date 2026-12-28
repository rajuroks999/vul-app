import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../../lib/api';
import { formatDateTime, initials } from '../../lib/format';
import type { Ticket, TicketMessage } from '../../types';
import { Alert, LoadingBlock, PageHeader, StatusBadge } from '../../components/UI';
import { IconChevronRight } from '../../components/Icons';

export default function AdminTicketDetail() {
  const { id } = useParams<{ id: string }>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ ticket: Ticket; messages: TicketMessage[] }>(`/admin/tickets/${id}`);
      setTicket(res.ticket);
      setMessages(res.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load ticket');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const sendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    setError(null);
    try {
      await apiRequest(`/admin/tickets/${id}/reply`, { method: 'POST', body: { body: reply } });
      setReply('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reply');
    } finally {
      setSending(false);
    }
  };

  const closeTicket = async () => {
    try {
      await apiRequest(`/admin/tickets/${id}/close`, { method: 'POST' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to close ticket');
    }
  };

  if (loading) return <LoadingBlock label="Loading ticket…" />;

  if (!ticket) {
    return (
      <div>
        <Alert variant="error">{error || 'Ticket not found'}</Alert>
        <Link to="/admin/tickets" className="btn-secondary mt-4">
          Back to support desk
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center gap-2 text-xs text-slate-500">
        <Link to="/admin/tickets" className="hover:text-navy-700">
          Support Desk
        </Link>
        <IconChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-slate-700">Ticket #{ticket.id}</span>
      </div>

      <PageHeader
        title={ticket.subject}
        subtitle={`${ticket.customer_name} (${ticket.customer_email}) · ${ticket.category} · ${ticket.priority} priority`}
        actions={
          <>
            <StatusBadge status={ticket.status} />
            {ticket.status !== 'closed' && (
              <button type="button" onClick={() => void closeTicket()} className="btn-secondary btn-sm">
                Close ticket
              </button>
            )}
          </>
        }
      />

      {error && (
        <div className="mb-4">
          <Alert variant="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Customer conversation</h2>
          <span className="text-xs text-slate-400">{messages.length} messages</span>
        </div>
        <div className="space-y-4 p-5">
          {messages.map((msg) => {
            const isAdmin = msg.sender_role === 'admin';
            return (
              <div key={msg.id} className={`flex gap-3 ${isAdmin ? 'flex-row-reverse' : ''}`}>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isAdmin ? 'bg-accent-100 text-accent-800' : 'bg-navy-100 text-navy-800'
                  }`}
                >
                  {initials(msg.sender_name || (isAdmin ? 'Support' : 'Customer'))}
                </div>
                <div className={`max-w-[75%] ${isAdmin ? 'text-right' : ''}`}>
                  <div className="mb-1 flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">
                      {isAdmin ? msg.sender_name || 'ApexTrust Support' : msg.sender_name || 'Customer'}
                    </span>
                    <span>{formatDateTime(msg.created_at)}</span>
                  </div>
                  {/*
                    VULNERABLE (Stored XSS): customer-supplied message bodies are
                    rendered as raw HTML in the back-office portal without
                    sanitization, so injected markup/scripts execute in the
                    admin's browser session.
                  */}
                  <div
                    className={`inline-block whitespace-pre-wrap rounded-xl px-4 py-2.5 text-left text-sm ${
                      isAdmin
                        ? 'rounded-tr-sm bg-navy-800 text-white'
                        : 'rounded-tl-sm bg-slate-100 text-slate-800'
                    }`}
                    dangerouslySetInnerHTML={{ __html: msg.body }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {ticket.status !== 'closed' && (
          <form onSubmit={sendReply} className="border-t border-slate-100 p-5">
            <label className="label">Reply to customer</label>
            <textarea
              rows={3}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              className="input resize-none"
              placeholder="Type your response…"
            />
            <div className="mt-3 flex justify-end">
              <button type="submit" disabled={sending || !reply.trim()} className="btn-primary">
                {sending ? 'Sending…' : 'Send reply'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
