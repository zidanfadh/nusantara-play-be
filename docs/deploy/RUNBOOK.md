# Nusantara Legacy backend: deployment runbook

For the person who deploys the backend (API) of nusantaralegacy.org. You do not need to know NestJS. You need SSH
on a Linux server, a terminal, and this document. Every risky step has a backup before it and a rollback after it.

Written in Phase 31 (2026-11-30). Rehearsed end to end on a local machine (Phase 31 report, section 8). Nothing in
it has been run against the real servers yet.

**Rules for every step**

- Run commands exactly as written. `<...>` is a placeholder you fill in. Commands run on the **server** as the user
  `deploy` unless they start with `sudo`.
- **Never** paste a secret (passwords, keys, tokens, the env file) into chat, email, a ticket, a screenshot or a
  commit. If you ever do, rotate that secret.
- If a check fails and this document has no answer, **stop and ask** (section E.6). Do not improvise on the database.
- Keep a log: `script -a ~/deploy-$(date +%F).log` records your whole terminal session (type `exit` to stop).

**Files you will use** (all in the backend repository `nusantara-play-be`)

| File | What |
|---|---|
| `docs/deploy/INVENTORY.md` | Every pending change, migration and env var in tables |
| `.env.production.example` | Template of the server's secret env file `/etc/nusantara/api.env` |
| `deploy/deploy.env.example` | Template of `/etc/nusantara/deploy.env` (script settings, no secrets) |
| `scripts/deploy/server-bootstrap.sh` | Prepares a fresh Ubuntu 24.04 server |
| `scripts/deploy/deploy.sh` | One deployment: backup, migrations, start, health check, automatic rollback |
| `scripts/deploy/backup.sh` / `restore.sh` | Database backup / restore with row-count check |
| `scripts/deploy/migrate-check.sh` | Read-only: what the database looks like and which migrations would run |
| `scripts/deploy/smoke.sh` | Read-only checks of a running API from outside |
| `nginx/api.conf.template`, `nginx/api-http-only.conf.template` | nginx site (TLS) for api.nusantaralegacy.org |
| `deploy/systemd/*`, `deploy/cron/nusantara.cron`, `deploy/logrotate/nusantara` | Daily backup, disk check, log rotation |
| `docs/deploy/iam-policy-s3.json` | Least-privilege AWS policy for the one bucket |

Every script prints its own help: `scripts/deploy/<name>.sh --help`. Every script that changes something has
`--dry-run` (prints what it would do).

---

## A. Access checklist

Nothing can be deployed until these exist. Collect them **before** deploy day; check each box.

| # | What | Who gives it | Why it is needed | Minimum |
|---|---|---|---|---|
| A1 | A server: the old one (103.235.72.203) **or** a new VPS (Ubuntu 24.04 LTS, 2 vCPU, 4 GB RAM, 40 GB+ SSD) | Owner / hosting provider | Runs nginx + the API | SSH with sudo |
| A2 | Database credentials | Supabase project owner (likely project `gaxqjymjpsevhmgbdiwh`) or the old server's env file | The API and the migrations | One connection string with a user that may create tables |
| A3 | AWS access key for the S3 bucket `nusantara-play-storage` (ap-southeast-2) | AWS account owner | Uploads and removals of PROT files | A NEW IAM user with `docs/deploy/iam-policy-s3.json` only |
| A4 | DNS of nusantaralegacy.org | Domain owner / registrar | `api.` must point at the server; the `www` certificate fix | Ability to edit A records and TTL |
| A5 | SMTP (email sending) | Owner chooses a provider | Verification and password-reset emails | Host, port, user, password; sender `no-reply@nusantaralegacy.org` with SPF and DKIM |
| A6 | Vercel project of the frontend | Vercel team owner | Env vars and redeploys | "Member" role on the project |
| A7 | GitHub read access to `nusantara-play-be` | Repo owner | The server clones the code | A read-only deploy key or a personal access token |
| A8 | A test mailbox you can read (for example a team Gmail) | Anyone | SMTP check, test account | – |

### A.1 Server details

- New VPS: Ubuntu **24.04 LTS**, 2 vCPU, 4 GB RAM, 40 GB SSD or more, a fixed public IPv4. Note the provider, the
  IP and who pays.
- Make an SSH key for yourself on your own computer (`ssh-keygen -t ed25519`), give the provider the PUBLIC key
  (`~/.ssh/id_ed25519.pub`). Never share the private key.

### A.2 Database credentials

- **Supabase**: Project → Connect → "Session pooler" connection string (port **5432**). Use the session pooler or the
  direct connection, **not** the transaction pooler (port 6543): the migrations run several statements in one
  transaction. The direct host `db.<ref>.supabase.co` is often IPv6-only; most VPSs need the pooler
  (`aws-0-<region>.pooler.supabase.com`, user `postgres.<ref>`). Set `DATABASE_SSL=true`.
- **Old server**: the values are in its env file (A.4). Copy them only into `/etc/nusantara/api.env` on the new server.
- Before anything else on deploy day you take a full backup (B.2 step 6).

### A.3 AWS key (least privilege)

1. AWS console → IAM → Users → Create user `nusantara-api-prod` (no console access).
2. Add an inline policy with the content of `docs/deploy/iam-policy-s3.json` (Phase 32: put/get/delete objects under
   `pending/`, `prot/`, `images/`, `documents/`, `videos/`, put-ACL only for the legacy uploads (`public-read` or
   `private`, never `public-read` under `pending/`), list the bucket so a missing object answers 404; nothing else).
3. Create an access key ("Application running outside AWS"). Put it into `/etc/nusantara/api.env` only.
4. Check the bucket: S3 → `nusantara-play-storage` → Permissions → Object Ownership must allow ACLs
   ("ACLs enabled"), because the API uploads with `ACL: public-read`. Do not change it if it already works.
5. If the old server's key is found later, deactivate it once the new key works (IAM → user → Security credentials).

### A.4 If the OLD server becomes accessible: read-only first

Do **nothing** that changes the old server until this inventory is written down and the database backup exists.

```bash
ssh <user>@103.235.72.203
script -a ~/inspection-$(date +%F).log      # records everything below
uname -a; lsb_release -a; uptime; df -h; free -m
nginx -v; sudo nginx -T > ~/nginx-full.txt  # whole nginx configuration (contains no secrets)
ls -la /etc/nginx/sites-enabled/ /etc/letsencrypt/live/ 2>/dev/null
sudo ss -tlnp                               # what listens on which port
docker ps -a 2>/dev/null; docker compose ls 2>/dev/null
pm2 list 2>/dev/null; systemctl list-units --type=service --state=running | head -50
crontab -l; sudo ls /etc/cron.d/; sudo crontab -l
# Where is the app? Look for the NestJS folder (contains package.json and dist/):
sudo find / -name "main.js" -path "*dist*" -not -path "*/node_modules/*" 2>/dev/null | head
# Env var NAMES only (never print values):
sudo sed 's/=.*//' <app folder>/.env
node -v 2>/dev/null; git -C <app folder> log --oneline -3 2>/dev/null
exit
```

Record: OS version, nginx version and site files, how the app runs (Docker / pm2 / systemd), its folder, git commit,
env var names, cron jobs, free disk, certificates. Then:

1. **Full database backup before anything else**: on the server you will deploy to, create `/etc/nusantara/api.env`
   with the database values (B.2), then `scripts/deploy/backup.sh --label before-anything`. Copy the backup off the
   server too (`scp`) and keep it for at least 3 months.
2. **Schema check**: `scripts/deploy/migrate-check.sh --image <any built image>` (B.4 builds one). It is read-only.
   - Exit 0: the database has a `migrations` table that ends at `EnableRlsOnPublicTables1776051967117` (the baseline);
     continue.
   - Exit 2 "STOP": the database was not built from these migrations (no `migrations` table, or baseline migrations
     missing, or a table the migrations need is missing). **Do not migrate.** Send the full output (it contains no
     secrets) to the developer. Typical fixes, decided by a developer: insert the missing baseline rows into
     `migrations` after comparing the tables, or `CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`.
3. If you reuse the old server: keep its old app running until B.4 has passed. If the old app runs with pm2 or
   systemd on port 3000, the new container needs another port: put `API_HOST_PORT=3001` in `/etc/nusantara/deploy.env`
   and in the shell (`export API_HOST_PORT=3001`), and point nginx's `API_UPSTREAM` at `127.0.0.1:3001`. Stop the old
   app only after the new one answers.

### A.5 DNS, SMTP, Vercel

- **DNS**: find who controls nusantaralegacy.org (registrar or Cloudflare). For a new VPS you will change the A record
  of `api.nusantaralegacy.org` (B.6). For `www` see B.7.
- **SMTP**: any transactional provider (for example the domain's mail host, Brevo, Mailgun, SES). Required:
  sender `no-reply@nusantaralegacy.org`, SPF and DKIM records the provider gives you (add them in DNS), ideally
  DMARC `p=none` first. Keep host, port (587 STARTTLS or 465 TLS), user and password for `/etc/nusantara/api.env`.
- **Vercel**: Project → Settings → Environment Variables. You will add `NP_PROXY_SECRET` (B.5) and flags (B.5, C).
  `NEXT_PUBLIC_*` variables need a **redeploy** to take effect (Deployments → ⋯ → Redeploy).

---

## B. Deploy day

Plan 3 to 4 hours. Users notice at most a few seconds of API restart (old server) or nothing (new VPS until the DNS
switch). Do it on a weekday morning (WIB) when the developer can be reached.

**Day before (new VPS only):** lower the TTL of the `api.nusantaralegacy.org` A record to **300 seconds**. Note the
old value and the old IP (rollback). Check: `dig +noall +answer api.nusantaralegacy.org` shows `300`.

### B.1 How `deploy.sh` works (read once)

`scripts/deploy/deploy.sh` does, in order: lock → checks (env file, free disk ≥ 3 GB) → `git fetch` + checkout of
`origin/main` → build the image `nusantara-api:<UTC time>-<commit>` → **backup** (`backup.sh --label pre-deploy-…`) →
**migrate-check** (read-only; stops on an unknown schema) → **migrations** with the new image while the old API
keeps running → switch the container → **health check** (`/api/health` must answer `{"status":"ok","db":"ok"}`
within 120 s).

- Healthy: the new tag is recorded in `/var/lib/nusantara/current`, the previous one in `.../previous`.
- Not healthy: **automatic rollback** to the previous tag and a second health check. The migrations stay: every
  pending migration only ADDS tables/columns, and the old code ignores them.
- Manual rollback at any later time: `scripts/deploy/deploy.sh --tag $(cat /var/lib/nusantara/previous)`.
- Reverting a migration (rare; only if a developer says so, after a backup):
  `API_TAG=$(cat /var/lib/nusantara/current) docker compose -f docker-compose.prod.yml run --rm api migrate-revert`
  reverts ONE migration (the newest). Every `down()` was tested in Phase 31.
- Restoring the database (worst case): section E.3.

### B.2 Server preparation (once per server)

```bash
# 1. As your own sudo user: get the code (read-only GitHub access, A7)
sudo mkdir -p /opt/nusantara && sudo chown $USER /opt/nusantara
git clone <repo URL of nusantara-play-be> /opt/nusantara/app
cd /opt/nusantara/app

# 2. Bootstrap (packages, Docker, firewall, deploy user, key-only SSH). First a dry run:
sudo scripts/deploy/server-bootstrap.sh --deploy-key ~/.ssh/authorized_keys --dry-run
sudo scripts/deploy/server-bootstrap.sh --deploy-key ~/.ssh/authorized_keys
#    (--deploy-key = a file with the PUBLIC key(s) that may log in as "deploy")
#    KEEP THIS SESSION OPEN. In a second terminal check:  ssh deploy@<server IP>   -> must work.
sudo chown -R deploy:deploy /opt/nusantara/app

# 3. Log in as deploy from now on
ssh deploy@<server IP>
cd /opt/nusantara/app
```

Check: `sudo ufw status` shows 22, 80, 443 only; `docker version` works for `deploy`; `ls -ld /etc/nusantara` is
`drwxr-x--- root deploy`.

```bash
# 4. The secret env file (template .env.production.example)
sudo cp .env.production.example /etc/nusantara/api.env
sudo chown root:deploy /etc/nusantara/api.env && sudo chmod 640 /etc/nusantara/api.env
docker build -t nusantara-api:keys .        # once, to generate keys with the same code
docker run --rm nusantara-api:keys generate-keys
#   copy ONLY the three lines JWT_PRIVATE_KEY=..., JWT_PUBLIC_KEY=..., JWT_KEY_ID=... into the file
openssl rand -base64 48                     # -> NP_PROXY_SECRET (same value goes to Vercel in B.5)
sudo nano /etc/nusantara/api.env            # fill every value: database (A2), Supabase, SMTP (A5), AWS (A3)
```

Values that must be exactly like this (Pending items 2, 6, 8, 9): `TRUST_PROXY=loopback, uniquelocal`,
`FRONTEND_URLS=https://nusantaralegacy.org`, `APP_PUBLIC_URL=https://nusantaralegacy.org`,
`AUTH_COOKIE_PATH=/backend-api/auth`, `JWT_ISSUER=https://api.nusantaralegacy.org`, `JWT_AUDIENCE=nusantara-play`,
`AUTH_ACCEPT_SUPABASE_TOKENS=true`, `AWS_REGION=ap-southeast-2`, `FRONTEND_ORIGIN_PATTERNS=` (empty for now).

```bash
# 5. Script settings (no secrets)
sudo nano /etc/nusantara/deploy.env         # bootstrap wrote it; check APP_DIR, DB_MODE=external (Supabase)

# 6. FIRST BACKUP of the current database, before anything else
scripts/deploy/backup.sh --label before-phase-31-deploy
ls -lh /var/backups/nusantara/
scp deploy@<server IP>:/var/backups/nusantara/<file>.dump* .   # from YOUR computer: an off-server copy
```

Check: the backup line says `written: ... (<size>, <n> tables in the archive)`; `<n>` is at least 20.
Rollback: nothing changed yet.

### B.3 nginx and TLS (once per server)

DNS of `api.nusantaralegacy.org` must point at this server for certbot. On a **new VPS** that happens in B.6, so on
a new VPS do B.3 right after B.6, and test B.4 through `curl --resolve` meanwhile. On the **old server** an nginx
site and certificate may already exist (A.4): keep a copy (`sudo cp -a /etc/nginx /root/nginx-before`).

```bash
# First certificate (HTTP-only site; bootstrap installed it already if no site existed)
sudo certbot certonly --webroot -w /var/www/certbot -d api.nusantaralegacy.org \
     --agree-tos -m <ops email> --no-eff-email
# Full site
sudo sh -c "API_DOMAIN=api.nusantaralegacy.org API_UPSTREAM=127.0.0.1:3000 \
  envsubst '\${API_DOMAIN} \${API_UPSTREAM}' < nginx/api.conf.template > /etc/nginx/sites-available/nusantara-api.conf"
sudo ln -sf /etc/nginx/sites-available/nusantara-api.conf /etc/nginx/sites-enabled/nusantara-api.conf
sudo nginx -t && sudo systemctl reload nginx
# Renewal: certbot installed a timer; after a renewal nginx must reload:
echo 'deploy-hook = systemctl reload nginx' | sudo tee -a /etc/letsencrypt/cli.ini
sudo certbot renew --dry-run
```

Check: `curl -sI http://api.nusantaralegacy.org/api/health` → `301` to https; after B.4
`curl -s https://api.nusantaralegacy.org/api/health` → `{"status":"ok","db":"ok",...}`.
Rollback: `sudo rm /etc/nginx/sites-enabled/nusantara-api.conf`, restore `/root/nginx-before` if it existed,
`sudo nginx -t && sudo systemctl reload nginx`.

### B.4 Backend deploy and migrations (Pending items 1 to 6, 8 to 11, 14 and Phase 31)

```bash
cd /opt/nusantara/app
scripts/deploy/deploy.sh --dry-run          # prints every step; runs only the read-only schema check
scripts/deploy/deploy.sh                    # the real thing (5 to 10 minutes, mostly the image build)
```

Read the `migrate-check` part of the output: on the production baseline it lists **6 pending migrations**, in this
order: `AddCatatanKuratorToVerifikasiQueue1795000000000`, `CreateSelfHostedAuthTables1795100000000`,
`CreateEmailAuthTokens1795200000000`, `CreateRewardsLedger1795300000000`, `CreateMediaUploads1795400000000` (Phase 32),
`NormalizeProtMediaJsonb1795500000000` (Phase 33). Anything else → it stops by itself (exit 2) or you stop (Ctrl+C
before the migrations) and ask.

`NormalizeProtMediaJsonb1795500000000` is the only one that CHANGES existing rows (Pending item 6b): PROT media that the
old code stored as a JSON string inside the jsonb columns become the real array they hold (same data; the app reads
both shapes; correct rows are not touched; running it twice changes nothing; its `down()` does nothing on purpose).
**It needs the pre-deploy backup**: `deploy.sh` takes one before any migration (the `backup` step must say OK and name
the file; never pass `--skip-backup` on this deploy). Before the deploy, optionally note the count of string values with
the query below (read-only); after the deploy it must be 0:

```sql
-- PROT media values still stored as a JSON string (Phase 33). After the deploy: 0.
SELECT count(*) FROM prot
 WHERE jsonb_typeof("fotoKegiatan") = 'string'
    OR jsonb_typeof("videoKegiatan") = 'string'
    OR jsonb_typeof(dokumen_kurikulum) = 'string'
    OR jsonb_typeof(peralatan) = 'string'
    OR (jsonb_typeof(peralatan) = 'array' AND EXISTS (
         SELECT 1 FROM jsonb_array_elements(peralatan) e
          WHERE jsonb_typeof(e) = 'object' AND jsonb_typeof(e -> 'fotoAlat') = 'string'));
```
A value that is not valid JSON at all is left as it is and still counts here; if the result is not 0, list those rows
(`SELECT id, nama FROM prot WHERE ...` with the same condition) and ask a developer; the app keeps working (such a
value is shown as no media).

The last line must be `DEPLOYED nusantara-api:<tag>`. Then:

```bash
scripts/deploy/smoke.sh --base http://127.0.0.1:3000 --origin https://nusantaralegacy.org     # all PASS
scripts/deploy/smoke.sh --base https://api.nusantaralegacy.org --origin https://nusantaralegacy.org
API_TAG=$(cat /var/lib/nusantara/current) docker compose -f docker-compose.prod.yml run --rm api reconcile   # exit 0, "0 differences"
docker compose -f docker-compose.prod.yml logs --tail 50 api      # no ERROR lines; one warning "Blockchain ..." is normal
```

What the checks prove (INVENTORY section 1): health with database (new), JWKS = keys loaded (item 5), public pages
(item 3), landing stats (item 11), CORS for nusantaralegacy.org (item 9), CSRF (item 6), generic login answer (items 6,
14). Item 10: the `reconcile` line.

Also check item 14 once with a made-up address (no account needed):
```bash
for i in 1 2 3 4 5 6; do curl -s -o /dev/null -w '%{http_code} ' -H 'Content-Type: application/json' \
  -X POST https://api.nusantaralegacy.org/api/auth/login --data '{"email":"lock-test-'"$(date +%F)"'@example.test","password":"wrong password"}'; done; echo
# expected: 401 401 401 401 429 429
```

Rollback: automatic when the health check fails. Later problems: `scripts/deploy/deploy.sh --tag $(cat /var/lib/nusantara/previous)`
(only if a previous tag exists; on the very first deploy the fallback is the old app, A.4 step 3).

### B.5 Pending items after the deploy, in this order

**1. NP_PROXY_SECRET on Vercel (Phase 31, client IP).** Vercel → Settings → Environment Variables → add
`NP_PROXY_SECRET` = the same value as on the server, environment **Production** (and Preview, if previews will log in),
type "Sensitive". It is NOT `NEXT_PUBLIC`. Redeploy production.
- Check: an admin does one audited action on the website (for example saves a DRAFT PROT), then in a database
  console: `SELECT ip_address, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 1;` shows that admin's own
  public IP (they can see it on https://ifconfig.me), not a Vercel address. Without the variable (or with a different
  value on the two sides) it shows a Vercel address.
- Rollback: delete the variable and redeploy; the API falls back to the proxy address (as before).

**2. Item 7: remove old plain-text passwords from `audit_logs`** (the table is `audit_logs`; CLAUDE.md calls it
`audit_log`). The backup of B.4 exists. Run in a database console (Supabase SQL editor, or
`psql` as below). First the count, then the fix, then the count again:

```sql
-- 1. rows that still hold a plain value
SELECT count(*) FROM audit_logs
 WHERE jsonb_typeof(changes) = 'object'
   AND EXISTS (SELECT 1 FROM jsonb_each_text(changes) e(k, v)
               WHERE k IN ('currentPassword','newPassword','confirmPassword','password') AND v IS DISTINCT FROM '[REDACTED]');
-- 2. the fix (only those keys, only top level, everything else unchanged)
BEGIN;
UPDATE audit_logs SET changes = (
  SELECT jsonb_object_agg(k, CASE WHEN k IN ('currentPassword','newPassword','confirmPassword','password')
                                  THEN to_jsonb('[REDACTED]'::text) ELSE v END)
  FROM jsonb_each(changes) AS e(k, v))
 WHERE jsonb_typeof(changes) = 'object'
   AND EXISTS (SELECT 1 FROM jsonb_each_text(changes) e(k, v)
               WHERE k IN ('currentPassword','newPassword','confirmPassword','password') AND v IS DISTINCT FROM '[REDACTED]');
-- the UPDATE count must equal the count of step 1; otherwise ROLLBACK; and ask
COMMIT;
-- 3. must be 0 now: repeat query 1
```
(Tested locally in Phase 31 on sample rows.) Rollback: restore that table from the B.4 backup (ask a developer).

**3. Item 12: remove the SEPANGKAL files** (record `752aeea4-a9c4-455b-a216-71f508bcfe3c`, Phase 24/25). You need an
`admin_kpoti` access token: log in as an admin on https://nusantaralegacy.org, open the browser's developer tools →
Application → Local storage / the Supabase session, or (after part C) use `POST /api/auth/login`. The token is a secret:
type it into the server shell only (`read -s TOKEN` then paste), never anywhere else.

```bash
read -s TOKEN    # paste the admin access token, Enter
A=https://api.nusantaralegacy.org/api/admin/prot/752aeea4-a9c4-455b-a216-71f508bcfe3c/media/remove
PDF=https://nusantara-play-storage.s3.ap-southeast-2.amazonaws.com/prot/dokumen-kurikulum/7a4de8b1-c0bd-4570-bc9f-9a8b421a673e.pdf
curl -s -X POST "$A" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"field":"dokumenKurikulum","url":"'"$PDF"'","reason":"Dokumen berisi data pribadi, tidak terkait permainan (Phase 24)"}'
#   -> "removed":true,"s3Deleted":true
curl -sI "$PDF" | head -1          # must be 403 or 404, NOT 200
PHOTO=https://nusantara-play-storage.s3.ap-southeast-2.amazonaws.com/prot/peralatan/33403898-d974-458e-906d-9d13001e2701.png
curl -s -X POST "$A" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"field":"fotoAlat","peralatanIndex":1,"url":"'"$PHOTO"'","reason":"Foto tidak terkait permainan (Phase 24)"}'
curl -sI "$PHOTO" | head -1        # 403 or 404
CAKE='https://www.lazada.co.id/products/kue-biji-ketapang-kelapa-parut-asli-renyah-gurih-kemasan-toples-300gr-i5195340660-s9759820242.html'
curl -s -X POST "$A" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"field":"urlPembelian","peralatanIndex":1,"url":"'"$CAKE"'","reason":"Tautan tidak terkait permainan (Phase 24)"}'
curl -s https://api.nusantaralegacy.org/api/prot/752aeea4-a9c4-455b-a216-71f508bcfe3c | grep -o '"dokumenKurikulum":\[[^]]*\]'
#   -> "dokumenKurikulum":[]
unset TOKEN
```
If `s3Deleted` is `false` or the URL still answers 200: someone with AWS console access deletes the object (S3 →
bucket → the key after `.amazonaws.com/`) and checks with `curl -sI` again. The other files on the frontend denylist
wait for the curator's decision (Phase 25 report, section 8). If the curator must rework the record:
`POST .../752aeea4-.../revisi` with `{"reason":"..."}`.
Rollback: none needed (the files were already hidden by the frontend; the audit row records what was removed).

**4. Item 13: Phase 26 frontend flags.** Vercel (Production): `NEXT_PUBLIC_PROT_RESUBMIT_NOTE=true`,
`NEXT_PUBLIC_PROT_SELF_REVIEW_RULE=true`, redeploy. Never before B.4 (the old API rejects the new field).
- Check: a pakar account that created a DIKURASI record gets 403 when picking it from the queue; an admin deciding on
  their own record is asked for a reason, and `audit_logs` gets a `PROT_SELF_REVIEW_OVERRIDE` row.
- Rollback: remove both variables, redeploy.

**5. Item 11 (Phase 18 stats) check:** `curl -s https://api.nusantaralegacy.org/api/stats/landing` → `totalProt` equals
the number of published PROT (`curl -s 'https://api.nusantaralegacy.org/api/prot?status=ARSIP_NASIONAL&limit=1'` shows
the total). Nothing to roll back.

**6. Daily backup timer** (E.3):
```bash
sudo cp deploy/systemd/nusantara-backup.{service,timer} deploy/systemd/nusantara-disk-check.{service,timer} /etc/systemd/system/
sudo cp deploy/logrotate/nusantara /etc/logrotate.d/nusantara
sudo systemctl daemon-reload
sudo systemctl enable --now nusantara-backup.timer nusantara-disk-check.timer
systemctl list-timers 'nusantara-*'
sudo systemctl start nusantara-backup.service && journalctl -u nusantara-backup.service -n 20   # one test run
```

### B.6 DNS switch (new VPS only)

1. Before: everything in B.4 passes against the new server **without** DNS:
   `curl -s --resolve api.nusantaralegacy.org:443:<NEW IP> https://api.nusantaralegacy.org/api/health` (needs the
   certificate; until then use `-k` for this test only, or run B.3 with the HTTP-01 challenge after the switch).
2. The TTL is 300 since yesterday. Change the A record of `api.nusantaralegacy.org` to `<NEW IP>`.
3. Watch: `dig +short api.nusantaralegacy.org @1.1.1.1` and `@8.8.8.8` show the new IP within ~5 minutes. Then
   run B.3 (certificate) if not done yet, and `smoke.sh --base https://api.nusantaralegacy.org`.
4. Open https://nusantaralegacy.org/prot and a PROT page: data loads (the browser calls go through Vercel to the
   new server).
5. Rollback: set the A record back to the old IP (from the day before). Within 5 minutes traffic goes to the old
   server again. Database writes made on the new server in between are in the same database (Supabase), so nothing is
   lost.
6. After 48 quiet hours: raise the TTL again (3600) and power off the old server only after the owner agrees
   (keep it at least 2 weeks).

### B.7 The `www` TLS fix (Vercel, no server access needed)

Phase 10 found that the certificate covers only `nusantaralegacy.org`, so `https://www.nusantaralegacy.org` and
`https://www.nusantaravirtual.org` show a certificate error.
1. Vercel → Project → Settings → Domains: make sure `www.nusantaralegacy.org` is listed, set to "Redirect to
   nusantaralegacy.org" (308). Same for `www.nusantaravirtual.org` → `nusantaralegacy.org`. Vercel issues the
   certificates itself once the DNS records point at Vercel (it shows the record to add if not: usually a CNAME
   `www` → `cname.vercel-dns.com`).
2. Check after a few minutes: `curl -sI https://www.nusantaralegacy.org | head -3` → `308` with
   `location: https://nusantaralegacy.org/` and no certificate error; the same for `www.nusantaravirtual.org`.
3. Rollback: none needed (it only adds certificates).

---

## C. Login cutover (a separate day, at least 2 days after B)

Switches the website from the Supabase login to the backend's own login (Phase 29 go-live checklist). Users with
old accounts set a new password once by email. **Rollback = flip one Vercel variable back.** Plan 2 hours plus the
announcement.

### C.1 Before the day

- B.4 passed (items 4 to 6, 8, 9, 14 are live), `smoke.sh` passes, JWKS answers 200.
- The boss approved the announcement email (C.8) and its date.

### C.2 SMTP check (before any user depends on it)

1. Development uses Mailpit, a fake mail server that catches every email (the "Mailpit-like" test the developers
   run in every phase). Production never points at Mailpit: this check uses the real provider and a mailbox you
   can read (A8).
2. On the server, with the real `SMTP_*` values: request a reset for the test mailbox (A8):
   ```bash
   curl -s -X POST https://api.nusantaralegacy.org/api/auth/forgot-password -H 'Content-Type: application/json' \
     -d '{"email":"<test mailbox>"}'        # always 200, the email is sent in the background
   docker compose -f docker-compose.prod.yml logs --since 5m api | grep -i -E "mail|smtp"   # no error lines
   ```
3. The email arrives within a minute, in the INBOX (not spam), from `no-reply@nusantaralegacy.org`, Indonesian text,
   the link starts with `https://nusantaralegacy.org/reset-password?token=`. In Gmail: ⋮ → "Show original" → SPF
   `PASS`, DKIM `PASS`. Optional: send one to the address mail-tester.com shows and aim for 9/10 or more.
4. Do not click the link yet if you want to keep the test account untouched; otherwise complete the reset: it
   creates a local password for that account (expected).
- If it fails: check `SMTP_HOST/PORT/SECURE` (587 = `SMTP_SECURE=false`, 465 = `true`), the password, and the
  provider's sender verification. Fix in `/etc/nusantara/api.env`, then
  `scripts/deploy/deploy.sh --tag $(cat /var/lib/nusantara/current)` (restarts with the new env).

### C.3 Proxy secret and origins

- `NP_PROXY_SECRET`: same value on the server and in Vercel (B.5 step 1). Check both are set (do not print the value):
  `sudo grep -c '^NP_PROXY_SECRET=.\{32,\}' /etc/nusantara/api.env` → `1`.
- `FRONTEND_URLS=https://nusantaralegacy.org` (exactly; add `https://www.nusantaralegacy.org` only if `www` is ever
  served as its own site instead of redirecting).
- `FRONTEND_ORIGIN_PATTERNS`: empty in normal operation. Only for the preview test in C.4, set ONE pattern that
  matches this project's preview hosts and nothing else, then remove it again afterwards. Look at a real preview URL
  first (Vercel → Deployments → a preview → its `.vercel.app` URL). It has the shape
  `https://<project>-<9 letters/digits>-<team slug>.vercel.app`. Pattern (full match, case-insensitive):
  `https://<project>-[a-z0-9]{9}-<team slug>\.vercel\.app`. Write the project name and team slug literally; do not
  use `.*` and do not match the `-git-<branch>-` aliases. Restart after changing it (`deploy.sh --tag <current>`).

### C.4 Test on a Vercel preview

1. In Vercel, add `NEXT_PUBLIC_AUTH_MODE=local` for the **Preview** environment only, and redeploy a preview of
   `main` (Deployments → the latest main build → ⋯ → Redeploy → Preview).
2. On the preview URL: sign up with the test mailbox → the verification email arrives → the link verifies → log in →
   wait 16 minutes (the access token lives 15) and click around: still logged in → log out → log in again.
3. Log in with a wrong password 5 times → "Terlalu banyak percobaan. Coba lagi dalam 15 menit."
4. "Lupa kata sandi" for an OLD (Supabase) account you control → email → set a password → log in works.
5. Remove `FRONTEND_ORIGIN_PATTERNS` from the server again and restart.

### C.5 The switch

1. Vercel → Production: `NEXT_PUBLIC_AUTH_MODE=local` → redeploy production.
2. Keep `AUTH_ACCEPT_SUPABASE_TOKENS=true` on the server: people who are logged in with the old login keep working
   until their session ends.
3. Check on https://nusantaralegacy.org: login page has no Google button; login with the test account works; the
   "Lupa kata sandi atau punya akun lama?" hint appears after a wrong password; /jelajah opens after login.
4. Send the announcement email (C.8) the same day.
5. First 48 hours: look twice a day at
   `docker compose -f docker-compose.prod.yml logs --since 12h api | grep -c -E " 5[0-9]{2} |ERROR"` and the support
   inbox.

### C.6 Rollback

Vercel → Production: set `NEXT_PUBLIC_AUTH_MODE=supabase` (or delete it) → redeploy. Nothing in the database changes;
local passwords that users created stay and work again after the next switch. Users who signed up only with the new
login cannot log in while rolled back (tell them).

### C.7 Two weeks later

When no Supabase session is in use any more: `AUTH_ACCEPT_SUPABASE_TOKENS=false` in `/etc/nusantara/api.env`, restart
(`deploy.sh --tag <current>`). Rollback: set it back to `true`, restart. Google sign-in for the local login is a later
phase; Google-only accounts use "Lupa kata sandi" meanwhile.

### C.8 Announcement email to existing users (DRAFT for the boss, NOT sent)

> **Subjek:** Nusantara Legacy: cara masuk yang baru (atur kata sandi sekali saja)
>
> Halo,
>
> Mulai **<tanggal>**, Nusantara Legacy memakai sistem masuk (login) yang baru dan dikelola sendiri. Data Anda tetap
> aman dan tidak berubah: arsip, profil, dan riwayat Anda tetap ada.
>
> **Yang perlu Anda lakukan, sekali saja:**
> 1. Buka https://nusantaralegacy.org/forgot-password
> 2. Masukkan alamat email yang Anda pakai untuk akun Nusantara Legacy.
> 3. Buka email dari no-reply@nusantaralegacy.org dan klik tautan di dalamnya (berlaku 1 jam).
> 4. Buat kata sandi baru. Setelah itu Anda bisa masuk seperti biasa.
>
> Jika dulu Anda masuk dengan Google, langkah yang sama juga berlaku sampai tombol Google tersedia lagi.
>
> Tidak menerima email? Periksa folder Spam/Promosi, atau balas email ini.
> Kami tidak pernah meminta kata sandi Anda lewat email, telepon, atau pesan.
>
> Terima kasih,
> Tim Nusantara Legacy

Sending: through the same SMTP provider or the team's mail tool, BCC only (never one email with all addresses in "To"),
after the boss approves the text and the date. The list of addresses comes from the database (`users.email` of active
accounts); exporting it is personal data: keep the file on the server only and delete it afterwards.

---

## D. Optional later

### D.1 Moving the database from Supabase to the VPS

Only if the owner decides (cost, control). The compose file already has the optional PostgreSQL service.

1. Find the Supabase server version: `scripts/deploy/migrate-check.sh` prints `server_version`. Use the SAME major
   version on the VPS: `PG_SELFHOSTED_MAJOR=<major>` in `/etc/nusantara/deploy.env` and in the shell.
2. `/etc/nusantara/db.env` (640 root:deploy) with `POSTGRES_USER`, `POSTGRES_PASSWORD` (`openssl rand -base64 32`),
   `POSTGRES_DB=nusantara_play`.
3. Start it: `docker compose -f docker-compose.prod.yml --profile selfhosted-db up -d --wait db`.
4. Rehearse without downtime: `backup.sh --label move-test`, then a target env file with `DATABASE_HOST=db`,
   `DATABASE_PORT=5432`, `DATABASE_USER/PASSWORD/NAME` from db.env, `DATABASE_SSL=false`, and
   `scripts/deploy/restore.sh --file <dump> --target-env <that file>` → "row counts identical". Time both commands.
5. The real move (announce a read-only window): stop the API (`docker compose ... stop api`; the site shows errors for
   API calls, pages still load) → `backup.sh --label move-final` → drop and recreate the VPS database
   (`docker compose ... exec db dropdb -U <user> nusantara_play && ... createdb -U <user> nusantara_play`) →
   `restore.sh` → row counts identical → in `/etc/nusantara/api.env` change the `DATABASE_*` values to the VPS ones
   and `DATABASE_SSL=false`, `DB_MODE=selfhosted` in deploy.env → `deploy.sh --tag <current>` → `smoke.sh`.
6. Downtime estimate: the Phase 31 rehearsal moved a 26 MB database (3.3 MB dump, ~110,000 rows) in about 10 s
   (backup) + 15 s (restore) + 4 s (counts). Measure the production size with `migrate-check.sh` (`database_size`);
   for anything below 1 GB plan a **30-minute** window, most of it checks.
7. Verification: `smoke.sh`, `reconcile` (exit 0), log in, open a PROT with photos, an admin page.
8. Rollback: put the Supabase `DATABASE_*` values back, `deploy.sh --tag <current>`. Writes made on the VPS after
   the move would be lost in a rollback; decide within the window. Keep the Supabase project (paused, not deleted)
   for at least a month.
9. Afterwards the daily backups are the ONLY copy of the data: set up an off-server copy (E.3).

### D.2 Uploads (Phase 32): direct to storage, private until published

Two switches, both OFF (`legacy`) by default, so the deploy in part B changes nothing about uploads:

| Switch | Where | `legacy` (default) | `presigned` |
|---|---|---|---|
| `UPLOAD_MODE` | `/etc/nusantara/api.env` | `POST /api/uploads/*` answer 404 `uploads_disabled` | presign + confirm routes on |
| `NEXT_PUBLIC_UPLOAD_MODE` | Vercel (build time) | the form posts files through the API (one file per request) | the browser posts files straight to S3 |

The legacy routes keep working in both modes (they are the rollback). Legacy since Phase 32: files are spooled to the
disk volume `nusantara-api-upload-spool` (never RAM), at most 2 videos / 100 MB per request (`UPLOAD_LEGACY_MAX_REQUEST_MB`),
per field the same types and sizes as the form. Presigned: files land private under
`pending/prot/<record id>/<uuid>.<ext>`; owners and reviewers see them through presigned GET URLs (15 minutes); publishing
(ARSIP_NASIONAL) copies them to the existing public layout `prot/<folder>/<uuid>.<ext>` (the public URL format and the
frontend's `remotePatterns` are unchanged); the Phase 25 REVISI route moves them back. Existing files are NOT moved
(below).

**1. Bucket configuration (AWS console, before any switch).** Approach: a **bucket policy** makes only the public
prefixes readable (no per-object ACL in presigned mode, no `s3:PutObjectAcl` needed for it).

- Permissions → Bucket policy: `docs/deploy/s3-bucket-policy.json` (anonymous `s3:GetObject` on `prot/*` and
  `images/*` only; `pending/` stays private).
- Permissions → Block public access (bucket settings):

  | Setting | Value | Why |
  |---|---|---|
  | Block public access granted through new ACLs | **Off** while legacy mode may still be used | legacy uploads still send `ACL: public-read` (rollback path) |
  | Block public access granted through any ACLs | **Off** for now | existing files (and `documents/`, `videos/`, avatars) may rely on their ACL |
  | Block public access granted through new public bucket policies | **Off** | the bucket policy above is public by design |
  | Block public and cross-account access through any public bucket policies | **Off** | same |

  Later (after the optional migration below and once legacy uploads are retired) the two ACL settings can go **On** and
  Object Ownership can become "Bucket owner enforced"; then remove `s3:PutObjectAcl` from the IAM policy.
- Permissions → CORS: `docs/deploy/s3-cors.json` (origin `https://nusantaralegacy.org`; methods POST, PUT, GET, HEAD;
  any request header; exposes ETag and Location). For a Vercel preview test add that preview's exact origin
  temporarily, then remove it.
- IAM: `docs/deploy/iam-policy-s3.json` (A.3). A presigned POST is signed with the API's key, so the browser's upload
  is authorized by exactly that policy and the signed conditions (one key, one content type, a size range, 10 minutes).

**2. Flip order** (one step at a time; check each before the next):

1. Bucket configured (step 1). Check: `curl -sI https://nusantara-play-storage.s3.ap-southeast-2.amazonaws.com/pending/x`
   → 403; an existing published photo URL → 200.
2. Backend: `UPLOAD_MODE=presigned` in `/etc/nusantara/api.env`, `deploy.sh` (or restart). Check:
   `curl -s -X POST https://api.nusantaralegacy.org/api/uploads/presign` → 401 (not 404). The site still uploads through
   the legacy routes (Vercel unchanged).
3. Vercel: a preview with `NEXT_PUBLIC_UPLOAD_MODE=presigned` (and its origin in the bucket CORS). As a kurator: create a
   test DRAFT with a photo, a video and a PDF → the panel shows progress → the files open on the record (presigned
   URLs) → an anonymous `curl -sI` of the plain S3 URL of `pending/prot/<id>/…` → 403. Delete the test record's files
   with the edit form.
4. Vercel Production: `NEXT_PUBLIC_UPLOAD_MODE=presigned`, redeploy. Verify once with a real record: publish → the public
   URLs answer 200 and the `pending/` copies are gone (`aws s3 ls s3://nusantara-play-storage/pending/prot/<id>/` empty).
5. **Rollback**: set `NEXT_PUBLIC_UPLOAD_MODE=legacy` (redeploy), then `UPLOAD_MODE=legacy`. Files already uploaded
   privately stay private and keep working for owners and reviewers (the API still presigns views in legacy mode);
   publishing still moves them. Nothing in the database has to change.

**3. Does the Vercel rewrite cap request bodies?** Only matters for legacy mode (in presigned mode file bytes never pass
Vercel). After the new backend is deployed, from any machine:
`head -c 20000000 /dev/zero | curl -s -o /dev/null -D - -X POST --data-binary @- https://<preview or prod>/backend-api/health`
An answer from the backend (404, `Cannot POST`, no `x-vercel-error` header) means 20 MB passed the rewrite; a 413 with
`x-vercel-error` (for example `FUNCTION_PAYLOAD_TOO_LARGE`) means Vercel caps it. Repeat with 60000000 (one 50 MB video
plus framing). The request is a harmless POST to a GET-only route. If Vercel caps below 50 MB, keep presigned mode on.

**4. Optional later: make the existing files of unpublished records private** (Phase 33 command, NOT run anywhere real
yet). Existing published files stay public under `prot/…` (the hidden-media denylist still applies to them). The
command `media-make-private` moves the files of records that are NOT published (DRAFT, DIKURASI, DIVERIFIKASI, REVISI)
from `prot/<folder>/<uuid>.<ext>` to `pending/prot/<record id>/<uuid>.<ext>`, stores the key instead of the URL and
records a `media_uploads` row (private, confirmed), so they behave like presigned uploads: owners and reviewers see them
through presigned URLs, publishing makes them public again (same public file name), the Phase 25 REVISI route moves them
back.

What it never touches: ARSIP_NASIONAL records (re-checked under a row lock), external links, other buckets, NFT images,
a URL whose key is not exactly `<the field's folder>/<uuid>.<ext>`, a file another PROT also references, a file that
`media_uploads` already tracks, a file that does not exist. Every one of those is listed as `SKIP` with the reason.

Preconditions: Pending item 6b applied and verified (the command refuses, exit 2, before migration
`NormalizeProtMediaJsonb1795500000000` and while the B.4 query is not 0), the bucket policy of step 1 in place (publishing
a moved file relies on it), a fresh backup (`scripts/deploy/backup.sh --label before-media-private`).

```bash
cd /opt/nusantara/app
API_TAG=$(cat /var/lib/nusantara/current)
# 1. DRY RUN: changes nothing. Read the whole list: WOULD lines = planned moves, SKIP lines = left alone (with reason).
API_TAG=$API_TAG docker compose -f docker-compose.prod.yml run --rm api media-make-private | tee ~/media-private-dryrun.log
# 2. Only when the list looks right:
API_TAG=$API_TAG docker compose -f docker-compose.prod.yml run --rm api media-make-private --apply | tee ~/media-private-apply.log
#    Every moved key is logged (MOVE prot <id> <field> <old key> -> <new key>). Exit 0 = done; 1 = some records failed
#    (FAIL lines; those records are unchanged); simply run it again. Running it again is always safe: moved files are
#    skipped, and a public copy whose delete failed is removed by the next run.
# 3. Check one moved file: the old public URL answers 403/404, the record still shows its photo when its owner opens it.
```
Rollback: restore the `prot` and `media_uploads` tables from the backup and copy the moved objects back
(`aws s3 cp s3://nusantara-play-storage/pending/prot/<id>/<file> s3://nusantara-play-storage/prot/<folder>/<file>` per
MOVE line of the log). Tested only locally against MinIO (Phase 33, `test/integration/private-media-migration.int-spec.ts`).

**Cleanup:** the daily 03:15 job also deletes unconfirmed uploads older than 24 h (object + `media_uploads` row) and
spool files older than 1 h; it logs only counts (`docker compose logs api | grep "Upload cleanup"`).

---

## E. Monitoring and operations

### E.1 Health

- `GET https://api.nusantaralegacy.org/api/health` → 200 `{"status":"ok","db":"ok"}`; 503 `{"status":"error","db":"down"}`
  when the database does not answer within 2 s. No versions, no hosts, no secrets.
- External monitor (free tier of UptimeRobot / Better Stack / Healthchecks): check that URL every 5 minutes, keyword
  `"status":"ok"`, alert by email to two people.
- Docker restarts the container automatically when it crashes (`restart: unless-stopped`); its own health check runs
  every 30 s (`docker ps` shows `(healthy)`).

### E.2 Logs

```bash
docker compose -f docker-compose.prod.yml logs --since 1h api       # API (rotated: 10 MB x 5)
docker compose -f docker-compose.prod.yml logs -f api               # follow (Ctrl+C)
sudo tail -f /var/log/nginx/nusantara-api.error.log                 # nginx errors
sudo tail -n 200 /var/log/nginx/nusantara-api.access.log | awk '{print $9}' | sort | uniq -c   # status codes
journalctl -u nusantara-backup.service -n 30                        # backups
```
The API never logs passwords, tokens or email addresses. nginx access logs contain IP addresses (Vercel's): Ubuntu
rotates them weekly.

### E.3 Backups, verification, restore drill

- Daily at 02:30 WIB (`nusantara-backup.timer`), kept 14 days, the newest 3 always kept, in `/var/backups/nusantara`
  (`.dump` + `.counts.tsv` + `.sha256`). Plus every deploy takes one (`pre-deploy-<tag>`).
- **Off-server copy** (required once the database is self-hosted, recommended always): weekly `scp`/`rsync` of the
  newest dump to another machine or an S3 bucket in another account. Optional encryption: set
  `BACKUP_GPG_RECIPIENT=<key>` in deploy.env after importing ONLY the public key (`gpg --import public.asc`); the
  private key stays with the owner, off the server.
- **Monthly verification** (15 minutes, write the result down):
  ```bash
  ls -lt /var/backups/nusantara | head -5                    # a dump from last night exists, size similar to last month
  cd /var/backups/nusantara && sha256sum -c "$(ls -t *.sha256 | head -1)"
  ```
- **Restore drill (every 3 months) and real restore**: restore into an EMPTY database, never over production:
  ```bash
  # throwaway database on the server (any PostgreSQL works; this one runs only for the drill)
  docker run -d --name np-drill -e POSTGRES_PASSWORD=drill --network nusantara-backend postgres:<major>-alpine
  until docker exec np-drill pg_isready -U postgres >/dev/null 2>&1; do sleep 1; done; sleep 5   # first start restarts once
  printf 'DATABASE_HOST=np-drill\nDATABASE_PORT=5432\nDATABASE_USER=postgres\nDATABASE_PASSWORD=drill\nDATABASE_NAME=postgres\nDATABASE_SSL=false\n' > /tmp/drill.env
  scripts/deploy/restore.sh --file /var/backups/nusantara/<newest>.dump --target-env /tmp/drill.env --yes
  #   -> "row counts identical to the backup"
  docker rm -f np-drill; rm /tmp/drill.env
  ```
  A real restore over production (data loss happened): stop the API, take a fresh backup of the broken state, then
  `restore.sh --file <dump> --target-env /etc/nusantara/api.env --clean --allow-production` (asks you to type
  `RESTORE PRODUCTION`), start with `deploy.sh --tag <current>`. Decide with the owner first: everything written after
  that backup is lost.
  **Limitation (Phase 33 rehearsal):** `--clean` drops only the objects that are IN the dump. Restoring a backup taken
  BEFORE a deploy over a database where that deploy's migrations created new tables (for example the pre-deploy backup
  after B.4: `media_uploads` has a foreign key to `users`) fails with "cannot drop ... because other objects depend on
  it"; the restore runs in one transaction, so nothing changes (exit 3). In that case restore into an EMPTY database
  (as in the drill above) and point `DATABASE_*` at it, or ask a developer; do not drop tables by hand.

### E.4 Disk

- `nusantara-disk-check.timer` (hourly) logs `DISK ALERT` and fails when `/` or `/var/lib/docker` is 85 % full:
  `systemctl --failed` shows it; `journalctl -t nusantara` lists the alerts.
- Free space: `docker image prune -a --filter "until=720h"` (images not in use), `docker builder prune -f`, old
  backups (`BACKUP_RETENTION_DAYS`). `deploy.sh` refuses to start below 3 GB free.

### E.5 Troubleshooting

| Symptom | Look at | Usual cause / fix |
|---|---|---|
| health 503 `db:down` | `logs api` | Database unreachable: credentials, Supabase paused, pooler host, `DATABASE_SSL` |
| `deploy.sh` exit 2 | its output | Unknown schema (A.4) or not enough disk |
| Rolled back automatically | the 60 log lines it printed | Missing env var, wrong key format (`JWT_*` must be one line) |
| Browser errors on every API call, `curl` to the API works | Vercel deployment | `BACKEND_ORIGIN` set wrongly, or the Vercel rewrite |
| 403 on refresh/logout | `FRONTEND_URLS` | Must contain `https://nusantaralegacy.org` exactly |
| Many 429 for everyone | `NP_PROXY_SECRET` | Missing or different on Vercel vs server: everyone shares Vercel's IP |
| Emails do not arrive | `logs api \| grep -i mail` | `APP_PUBLIC_URL` or `SMTP_*`; spam folder; SPF/DKIM |
| 413 on upload | nginx | Body above 110 MB (the API's legacy limit is 100 MB per request, the form sends one file per request; Phase 33) |
| Uploads fail with 403 from S3 | `logs api` | IAM policy, bucket "ACLs disabled" |

### E.6 Who to call

Fill in before deploy day and keep it next to this document:

| Role | Name | Contact |
|---|---|---|
| Owner (decisions, access) | | |
| Developer (code, migrations) | | |
| Server / hosting provider support | | |
| Domain / DNS | | |
| Supabase project owner | | |
| AWS account owner | | |
| Email (SMTP) provider | | |
