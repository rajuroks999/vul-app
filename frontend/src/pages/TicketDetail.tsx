import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { formatDateTime, initials } from '../lib/format';
import type { Ticket, TicketMessage } from '../types';
import { Alert, LoadingBlock, PageHeader, StatusBadge } from '../components/UI';
import { IconChevronRight } from '../components/Icons';

export default function TicketDetail() {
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
      const res = await apiRequest<{ ticket: Ticket; messages: TicketMessage[] }>(`/tickets/${id}`);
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
      await apiRequest(`/tickets/${id}/messages`, { method: 'POST', body: { body: reply } });
      setReply('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message');
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading ticket…" />;

  if (!ticket) {
    return (
      <div>
        <Alert variant="error">{error || 'Ticket not found'}</Alert>
        <Link to="/support" className="btn-secondary mt-4">
          Back to support
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center gap-2 text-xs text-slate-500">
        <Link to="/support" className="hover:text-navy-700">
          Support
        </Link>
        <IconChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-slate-700">Ticket #{ticket.id}</span>
      </div>

      <PageHeader
        title={ticket.subject}
        subtitle={`Opened ${formatDateTime(ticket.created_at)} · ${ticket.category} · ${ticket.priority} priority`}
        actions={<StatusBadge status={ticket.status} />}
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
          <h2 className="card-title">Conversation</h2>
          <span className="text-xs text-slate-400">{messages.length} messages</span>
        </div>
        <div className="space-y-4 p-5">
          {messages.map((msg) => {
            const isCustomer = msg.sender_role === 'customer';
            return (
              <div key={msg.id} className={`flex gap-3 ${isCustomer ? '' : 'flex-row-reverse'}`}>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCustomer ? 'bg-navy-100 text-navy-800' : 'bg-accent-100 text-accent-800'
                  }`}
                >
                  {initials(msg.sender_name || (isCustomer ? 'You' : 'Support'))}
                </div>
                <div className={`max-w-[75%] ${isCustomer ? '' : 'text-right'}`}>
                  <div className="mb-1 flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">
                      {isCustomer ? 'You' : msg.sender_name || 'ApexTrust Support'}
                    </span>
                    <span>{formatDateTime(msg.created_at)}</span>
                  </div>
                  <div
                    className={`inline-block whitespace-pre-wrap rounded-xl px-4 py-2.5 text-left text-sm ${
                      isCustomer
                        ? 'rounded-tl-sm bg-slate-100 text-slate-800'
                        : 'rounded-tr-sm bg-navy-800 text-white'
                    }`}
                  >
                    {msg.body}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {ticket.status !== 'closed' && (
          <form onSubmit={sendReply} className="border-t border-slate-100 p-5">
            <label className="label">Add a reply</label>
            <textarea
              rows={3}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              className="input resize-none"
              placeholder="Type your message…"
            />
            <div className="mt-3 flex justify-end">
              <button type="submit" disabled={sending || !reply.trim()} className="btn-primary">
                {sending ? 'Sending…' : 'Send message'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
