export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  kycStatus?: string;
  kyc_status?: string;
  phone?: string | null;
  address?: string | null;
  createdAt?: string;
  created_at?: string;
}

export interface Account {
  id: number;
  user_id: number;
  name: string;
  type: 'checking' | 'savings' | 'credit';
  account_number: string;
  routing_number: string;
  balance: number;
  currency: string;
  credit_limit: number | null;
  status: string;
  created_at: string;
}

export interface Transaction {
  id: number;
  account_id: number;
  amount: number;
  type: 'credit' | 'debit';
  description: string;
  memo: string | null;
  status: string;
  category: string | null;
  created_at: string;
  account_name?: string;
  account_number?: string;
  currency?: string;
}

export interface Payee {
  id: number;
  user_id: number;
  name: string;
  bank_name: string;
  account_number: string;
  routing_number: string | null;
  type: 'internal' | 'external';
  email: string | null;
  created_at: string;
}

export interface Transfer {
  id: number;
  user_id: number;
  from_account_id: number;
  to_payee_id: number | null;
  to_account_number: string | null;
  to_name: string | null;
  amount: number;
  currency: string;
  type: 'internal' | 'external';
  status: string;
  memo: string | null;
  reference: string;
  created_at: string;
  from_account_name?: string;
  from_account_number?: string;
  from_routing_number?: string;
  owner_user_id?: number;
  payee_name?: string | null;
  payee_bank?: string | null;
  payee_account_number?: string | null;
  owner_name?: string;
  owner_email?: string;
}

export interface Ticket {
  id: number;
  user_id: number;
  subject: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
  message_count?: number;
  customer_name?: string;
  customer_email?: string;
}

export interface TicketMessage {
  id: number;
  ticket_id: number;
  sender_id: number | null;
  sender_role: string;
  body: string;
  created_at: string;
  sender_name?: string | null;
}

export interface KycDocument {
  id: number;
  user_id: number;
  document_type: string;
  filename: string;
  original_name: string;
  file_path: string;
  status: string;
  uploaded_at: string;
  owner_name?: string;
  owner_email?: string;
}

export interface StatementFile {
  name: string;
  size: number;
  modifiedAt: string;
}

export interface AdminStats {
  users: number;
  accounts: number;
  totalBalance: number;
  pendingTransfers: number;
  openTickets: number;
  transferVolume: number;
}
