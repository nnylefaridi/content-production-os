![Content Production OS: one place to run a content agency](docs/banner.png)

# Content Production OS

One place to run a content agency, from the first call to the monthly invoice.

**Booked call → lead → contract → e-signature → invoice → payment → onboarding → content → client approval → results.**
Sending the contract is one click. After that, the invoice, welcome email, client portal, Slack channel and monthly billing happen on their own.

| Area | What it does |
|---|---|
| Sales | Pipeline, meetings, packages, contracts |
| Onboarding | Form for new clients; answers fill in their record |
| Fulfillment | Clients, content pipeline and calendar, posts and results, tasks, SOPs |
| Client portal | Clients log in by email, approve content or ask for changes, see results and invoices |
| Finances | Invoices, expenses, subscriptions, dashboard |

![Home: what needs you today](docs/screenshots/dashboard.png)

| | |
|---|---|
| ![Sales pipeline](docs/screenshots/pipeline.png) | ![Client page](docs/screenshots/client.png) |
| ![Post page with a preview for each platform](docs/screenshots/post.png) | ![Content calendar](docs/screenshots/calendar.png) |
| ![Content board](docs/screenshots/content.png) | ![Client results](docs/screenshots/portal-performance.png) |
| ![Invoices](docs/screenshots/invoices.png) | ![Client portal](docs/screenshots/portal.png) |

The clients in these pictures are made up. Photos: Unsplash.

**New design, December 2026.** Light and dark mode, a phone layout, client logos, video covers, and a preview of each post on Instagram, TikTok, YouTube and LinkedIn. The first, black version is still here under the tag `black-design`.

**Good to know.** Stripe, Resend, Slack and Cal.com have only been tried in test mode or with stand-ins so far, not with live accounts. Run a fake client through before you use it with real ones.

## Try it on your computer

You need Docker with about 4 GB of memory free.

```bash
./setup.sh --demo
docker compose up -d --build
docker compose exec app npm run seed -- demo@example.com   # sample agency; prints the password
```

Open http://localhost:8090 and log in. Emails are not sent; they land in http://localhost:8026.
In demo mode, signing and payment are simulated until you connect Documenso and Stripe.

## Run it for your agency

You need a server (2 CPU, 4 GB RAM; build needs the memory), Docker, a domain pointing at the server, and ports 80 and 443 open.

```bash
./setup.sh os.youragency.com you@youragency.com
nano .env          # add RESEND_API_KEY or SMTP_URL, set EMAIL_FROM to an address on your domain, and set EMAIL_REPLY_TO to the inbox that should receive replies
docker compose up -d --build
```

Open `https://os.youragency.com/signup`. Only the email you gave can create the workspace. Then connect your tools under **Settings → Integrations**.

Prefer to be walked through it? Paste [docs/SETUP-WITH-CLAUDE-CODE.md](docs/SETUP-WITH-CLAUDE-CODE.md) into Claude Code.

| Tool | Used for | Needed? |
|---|---|---|
| Resend or SMTP | Login links, welcome and review emails | Yes |
| Documenso | Contracts | For e-signatures. [Run your own for free](docs/DOCUMENSO.md), or use a paid Documenso account |
| Stripe | Invoices and monthly billing | For automatic invoices; you can also mark invoices paid by hand |
| Cal.com | Booking page | Optional; there is a built-in request form |
| Slack | A private channel per client | Optional |

Start with Stripe **test** keys and run one fake client through before using live keys.

### Backups and updates

```bash
docker/backup.sh                                   # database + files, a few seconds offline
docker/backup.sh restore content-os-20270101.tgz
git pull && docker compose up -d --build           # updates apply database changes automatically
```

Keep a copy of `.env` with your backups. Without its `ENCRYPTION_KEY`, saved integrations can't be read.

Coming from the black version? Run `docker/backup.sh` first, then the update line above. It adds the new database fields for you.

### Monitoring

Point Uptime Kuma or a similar tool at `/api/health`. It fails when the database is down or automations have been stuck for 10 minutes. Failed automations are listed, with a retry button, under **Settings → Automations**.

## How automations work

Every change that matters writes an event in the same database transaction, so none are lost. A worker picks events up and runs the steps in `src/lib/automation/handlers.tsx`. A step that fails is retried with growing delays; steps that already finished are not repeated.

The built-in worker is the default. To use Trigger.dev instead, set `TRIGGER_PROJECT_REF` and `TRIGGER_SECRET_KEY`, deploy `trigger/jobs.ts`, and don't run the `worker` service.

### Outgoing webhooks

Add URLs under **Settings → Webhooks** to send events to Make, Zapier, n8n or your own code. Check that a request is genuine with its header `X-ContentOS-Signature: t=<time>,v1=<signature>`:

```js
const [, t, v1] = header.match(/t=(\d+),v1=(\w+)/);
const expected = crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
const ok = crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(expected)) && Date.now() / 1000 - t < 300;
```

An event can arrive more than once. Use its `id` to skip repeats.

## Development

Node 22+, Docker.

```bash
npm install
npm run db:start && npm run db:migrate
cp .env.example .env.local     # fill in keys from `npx supabase status -o env` and `openssl rand -hex 32`; SANDBOX=true, SMTP_URL=smtp://127.0.0.1:54325
SEED_PASSWORD=local-demo-only npm run seed -- demo@example.com
npm run dev                    # app + worker on http://localhost:3200, emails on http://localhost:54324
```

```bash
docker run -d -p 127.0.0.1:12111:12111 stripe/stripe-mock   # used by the tests
npm test            # automations, webhooks, access rules
npm run test:e2e    # the whole client journey in a browser (needs npm run dev and the demo data)
```

## Hosting many agencies

Set `ALLOW_SIGNUP=true` and `HOSTED=true` (blocks private addresses in user-entered URLs), and add your Stripe Connect keys so agencies can connect with one click. The Connect webhook URL is `<APP_URL>/api/webhooks/stripe/connect`. Each agency's data is separated by database rules, covered in `tests/security.test.ts`.

## License

[GNU AGPL v3](LICENSE). Use it, change it and share it for free. If you run a changed version for other people over a network, you must offer them your source code.
