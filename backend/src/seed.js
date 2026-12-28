const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('./db');

const UPLOAD_ROOT = process.env.UPLOAD_DIR || '/app/uploads';

function mulberry32(seed) {
  let a = seed;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MERCHANTS = [
  ['POS Purchase - Whole Foods Market', 'Groceries'],
  ['POS Purchase - Blue Bottle Coffee', 'Dining'],
  ['POS Purchase - Amazon Marketplace', 'Shopping'],
  ['POS Purchase - Shell Station #4421', 'Transport'],
  ['POS Purchase - Apple Store', 'Shopping'],
  ['POS Purchase - Delta Air Lines', 'Travel'],
  ['POS Purchase - Marriott Hotels', 'Travel'],
  ['POS Purchase - CVS Pharmacy', 'Health'],
  ['ACH Debit - ConEdison Utility', 'Utilities'],
  ['ACH Debit - Verizon Wireless', 'Utilities'],
  ['ACH Debit - Equinox Fitness', 'Health'],
  ['Subscription - Amazon Web Services', 'Technology'],
  ['Subscription - Netflix', 'Entertainment'],
  ['Subscription - Spotify Premium', 'Entertainment'],
  ['ATM Withdrawal - 5th Ave Branch', 'Cash'],
  ['Check Deposit #1042', 'Deposit'],
  ['ACH Credit - Northwind Payroll', 'Income'],
  ['Wire In - Client Invoice #2291', 'Income'],
  ['Interest Payment - Monthly', 'Interest'],
  ['Online Transfer to Savings', 'Transfer'],
  ['Refund - Delta Air Lines', 'Refund'],
  ['Rent Payment - Hudson Properties', 'Housing'],
  ['FX Conversion - EUR/USD', 'FX'],
  ['Card Purchase - Home Depot', 'Home'],
  ['Card Purchase - Target', 'Shopping'],
  ['ACH Debit - State Farm Insurance', 'Insurance'],
  ['Wire Out - Vendor Payment #882', 'Business'],
  ['Mobile Deposit - Check #3310', 'Deposit'],
  ['POS Purchase - Trader Joes', 'Groceries'],
  ['ACH Debit - IRS Estimated Tax', 'Tax'],
];

const MEMOS = [
  'Monthly recurring',
  'Approved by finance',
  'Invoice settled',
  'Card ending 4412',
  'Reference #AT-2026',
  'Auto-pay enabled',
  'Client reimbursement',
  'Quarterly payment',
  'Branch confirmation on file',
  'Verified by operations',
];

async function seed() {
  const existing = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  if (existing.rows[0].count > 0) {
    console.log('Seed skipped: database already contains users');
    return;
  }

  console.log('Seeding ApexTrust Commercial Bank data...');

  const adminHash = await bcrypt.hash('Admin!2026', 10);
  const aliceHash = await bcrypt.hash('Alice!2026', 10);
  const bobHash = await bcrypt.hash('Bob!2026', 10);

  const users = {};
  const userRows = [
    ['Eleanor Vance', 'admin@apextrust.local', adminHash, 'admin', 'verified', '+1 (212) 555-0100', '1 ApexTrust Plaza, New York, NY 10005'],
    ['Alice Morgan', 'alice@example.com', aliceHash, 'customer', 'verified', '+1 (212) 555-0142', '245 West 34th St, New York, NY 10001'],
    ['Bob Chen', 'bob@example.com', bobHash, 'customer', 'pending', '+1 (415) 555-0188', '880 Market St, San Francisco, CA 94102'],
  ];

  for (const row of userRows) {
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, kyc_status, phone, address)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      row
    );
    users[row[1]] = result.rows[0];
  }

  const accountDefs = [
    // Alice
    ['alice@example.com', 'ApexTrust Premier Checking', 'checking', '100200300401', '021000021', 48250.75, 'USD', null],
    ['alice@example.com', 'ApexTrust High-Yield Savings', 'savings', '100200300402', '021000021', 125000.0, 'USD', null],
    ['alice@example.com', 'ApexTrust Business Credit Line', 'credit', '100200300403', '021000021', 15000.0, 'USD', 50000.0],
    ['alice@example.com', 'ApexTrust Euro Savings', 'savings', '100200300404', '021000021', 18400.5, 'EUR', null],
    // Bob
    ['bob@example.com', 'ApexTrust Everyday Checking', 'checking', '100200300501', '121000248', 12480.32, 'USD', null],
    ['bob@example.com', 'ApexTrust Savings', 'savings', '100200300502', '121000248', 32100.0, 'USD', null],
    ['bob@example.com', 'ApexTrust Business Credit Line', 'credit', '100200300503', '121000248', 7500.0, 'USD', 25000.0],
    ['bob@example.com', 'ApexTrust GBP Checking', 'checking', '100200300504', '121000248', 9200.25, 'GBP', null],
    // Admin
    ['admin@apextrust.local', 'ApexTrust Treasury Operating', 'checking', '100200300601', '021000021', 2500000.0, 'USD', null],
  ];

  const accounts = [];
  for (const def of accountDefs) {
    const result = await pool.query(
      `INSERT INTO accounts (user_id, name, type, account_number, routing_number, balance, currency, credit_limit)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [users[def[0]].id, def[1], def[2], def[3], def[4], def[5], def[6], def[7]]
    );
    accounts.push(result.rows[0]);
  }

  // 28 transactions per customer account (well above the 25+ requirement).
  const rand = mulberry32(20261227);
  const now = Date.now();
  let txCount = 0;

  for (const account of accounts) {
    const isCredit = account.type === 'credit';
    const count = account.user_id === users['admin@apextrust.local'].id ? 12 : 28;
    for (let i = 0; i < count; i += 1) {
      const [description, category] = MERCHANTS[Math.floor(rand() * MERCHANTS.length)];
      const isIncome = category === 'Income' || category === 'Deposit' || category === 'Refund' || category === 'Interest';
      const type = isIncome ? 'credit' : 'debit';
      const base = 12 + rand() * 900;
      const amount = Math.round(base * 100) / 100;
      const daysAgo = Math.floor(rand() * 60);
      const hoursAgo = Math.floor(rand() * 24);
      const createdAt = new Date(now - daysAgo * 86400000 - hoursAgo * 3600000);
      const memo = MEMOS[Math.floor(rand() * MEMOS.length)];
      const status = i === 0 && account.type === 'checking' ? 'pending' : 'posted';

      await pool.query(
        `INSERT INTO transactions (account_id, amount, type, description, memo, status, category, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [account.id, amount, type, description, memo, status, category, createdAt]
      );
      txCount += 1;
    }
  }

  // Payees
  const payeeDefs = [
    ['alice@example.com', 'Hudson Properties LLC', 'JPMorgan Chase Bank', '889900112233', '021000021', 'external', 'billing@hudsonproperties.example'],
    ['alice@example.com', 'Northwind Traders Inc.', 'Bank of America', '445566778899', '026009593', 'external', 'ap@northwind.example'],
    ['alice@example.com', 'Bob Chen', 'ApexTrust Commercial Bank', '100200300501', '121000248', 'internal', 'bob@example.com'],
    ['bob@example.com', 'Pacific Utilities Co.', 'Wells Fargo Bank', '667788990011', '121000248', 'external', 'billing@pacificutilities.example'],
    ['bob@example.com', 'Alice Morgan', 'ApexTrust Commercial Bank', '100200300401', '021000021', 'internal', 'alice@example.com'],
    ['admin@apextrust.local', 'Federal Reserve Clearing', 'Federal Reserve Bank of NY', '000000000001', '021000021', 'external', 'settlements@fed.example'],
  ];

  const payees = [];
  for (const def of payeeDefs) {
    const result = await pool.query(
      `INSERT INTO payees (user_id, name, bank_name, account_number, routing_number, type, email)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [users[def[0]].id, def[1], def[2], def[3], def[4], def[5], def[6]]
    );
    payees.push(result.rows[0]);
  }

  // 5 pending wire transfers
  const aliceChecking = accounts.find((a) => a.account_number === '100200300401');
  const aliceSavings = accounts.find((a) => a.account_number === '100200300402');
  const bobChecking = accounts.find((a) => a.account_number === '100200300501');
  const bobSavings = accounts.find((a) => a.account_number === '100200300502');

  const transferDefs = [
    [users['alice@example.com'].id, aliceChecking.id, payees[0].id, null, 'Hudson Properties LLC', 3200.0, 'USD', 'external', 'pending', 'December office rent', 'AT-WIRE-2026-0001'],
    [users['alice@example.com'].id, aliceChecking.id, payees[1].id, null, 'Northwind Traders Inc.', 8750.5, 'USD', 'external', 'pending', 'Invoice #2291 settlement', 'AT-WIRE-2026-0002'],
    [users['alice@example.com'].id, aliceSavings.id, payees[2].id, '100200300501', 'Bob Chen', 1500.0, 'USD', 'internal', 'pending', 'Shared vacation fund', 'AT-WIRE-2026-0003'],
    [users['bob@example.com'].id, bobChecking.id, payees[3].id, null, 'Pacific Utilities Co.', 642.18, 'USD', 'external', 'pending', 'Commercial utility deposit', 'AT-WIRE-2026-0004'],
    [users['bob@example.com'].id, bobSavings.id, payees[4].id, '100200300401', 'Alice Morgan', 2200.0, 'USD', 'internal', 'pending', 'Loan repayment', 'AT-WIRE-2026-0005'],
  ];

  for (const def of transferDefs) {
    await pool.query(
      `INSERT INTO transfers (user_id, from_account_id, to_payee_id, to_account_number, to_name, amount, currency, type, status, memo, reference)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      def
    );
  }

  // 3 open support tickets with messages
  const ticketDefs = [
    {
      user: 'alice@example.com',
      subject: 'Unauthorized card charge on Premier Checking',
      category: 'dispute',
      priority: 'high',
      messages: [
        ['customer', 'I noticed a $482.19 charge from "Nova Digital Goods" on my Premier Checking account that I did not authorize. Please open a dispute and freeze the card ending 4412.'],
        ['admin', 'Thank you for contacting ApexTrust. We have provisionally credited the account and opened dispute case DSP-2026-0142. A replacement card will ship within 3 business days.'],
      ],
    },
    {
      user: 'bob@example.com',
      subject: 'Wire transfer still pending after 48 hours',
      category: 'wire',
      priority: 'normal',
      messages: [
        ['customer', 'My wire transfer AT-WIRE-2026-0004 to Pacific Utilities has been pending since Tuesday. Can you confirm the expected settlement time?'],
        ['admin', 'We are reviewing the transfer with our clearing desk. Standard external wires settle within 1-2 business days after compliance review.'],
      ],
    },
    {
      user: 'alice@example.com',
      subject: 'KYC document verification status',
      category: 'kyc',
      priority: 'normal',
      messages: [
        ['customer', 'I uploaded my passport and proof of address last week. Could you confirm whether my KYC review is complete?'],
        ['admin', 'Your documents are in the compliance queue. We will notify you once verification is finalized.'],
        // Seeded stored-XSS payload to demonstrate the admin back-office rendering flaw.
        ['customer', '<img src=x onerror="alert(\'Stored XSS in ApexTrust admin\')">'],
      ],
    },
  ];

  for (const t of ticketDefs) {
    const ticketResult = await pool.query(
      `INSERT INTO tickets (user_id, subject, category, priority, status)
       VALUES ($1, $2, $3, $4, 'open') RETURNING *`,
      [users[t.user].id, t.subject, t.category, t.priority]
    );
    for (const [role, body] of t.messages) {
      await pool.query(
        `INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, body)
         VALUES ($1, $2, $3, $4)`,
        [ticketResult.rows[0].id, role === 'admin' ? users['admin@apextrust.local'].id : users[t.user].id, role, body]
      );
    }
  }

  // Sample statement files for the download endpoint
  const statementsDir = path.join(UPLOAD_ROOT, 'statements');
  fs.mkdirSync(statementsDir, { recursive: true });
  const sampleStatements = {
    'statement-2026-11-alice.txt': 'APEXTRUST COMMERCIAL BANK\nMonthly Statement - November 2026\nAccount: ****0401 (Premier Checking)\nOpening Balance: $41,204.18\nClosing Balance: $48,250.75\n',
    'statement-2026-11-bob.txt': 'APEXTRUST COMMERCIAL BANK\nMonthly Statement - November 2026\nAccount: ****0501 (Everyday Checking)\nOpening Balance: $9,880.10\nClosing Balance: $12,480.32\n',
  };
  for (const [name, content] of Object.entries(sampleStatements)) {
    fs.writeFileSync(path.join(statementsDir, name), content);
  }

  // Sample KYC document
  const kycDir = path.join(UPLOAD_ROOT, 'kyc');
  fs.mkdirSync(kycDir, { recursive: true });
  fs.writeFileSync(path.join(kycDir, 'sample-passport.txt'), 'Sample KYC document for training lab.\n');

  console.log(`Seed complete: ${Object.keys(users).length} users, ${accounts.length} accounts, ${txCount} transactions, ${payees.length} payees, ${transferDefs.length} pending wires, ${ticketDefs.length} open tickets`);
}

module.exports = { seed };
