# Set up with Claude Code

Open Claude Code in this folder and paste everything below the line.

---

Help me put Content Production OS live for my agency. Read README.md, setup.sh and docker-compose.yml first. I may not be technical, so do one step at a time, explain it in a sentence, and check it worked before the next one.

Rules:
- Never print, commit or send the contents of `.env`. When a key is needed, tell me where to find it and let me paste it into `.env` or the app myself.
- Use Stripe **test** keys until the full test in step 6 passes. Ask me before switching to live keys.
- If `.env` already exists, never regenerate or delete it: it unlocks the existing data.
- Never run `docker compose down -v` or delete volumes. That erases everything.

Steps:
1. **Ask me** where this will run (a server I have, a new one, or a demo on this computer), my domain, and my email. For a demo, run `./setup.sh --demo`, start it, load the sample data, and stop there.
2. **Check the server**: Docker with Compose, 4 GB memory, 10 GB free disk, ports 80 and 443 free and open. Confirm that my domain's DNS points to it.
3. **Configure**: run `./setup.sh <domain> <email>`. Help me create a Resend account, verify my domain there, and put `RESEND_API_KEY` and `EMAIL_FROM` in `.env`. Set `EMAIL_REPLY_TO` to the inbox that should receive replies, or set Reply-to address under Settings.
4. **Start**: `docker compose up -d --build`. Wait until `docker compose ps` shows healthy services and `https://<domain>/api/health` returns `"ok":true`. If not, read the logs and fix the cause. Then have me sign up at `/signup`.
5. **Connect tools** in Settings → Integrations, one by one: Documenso (follow docs/DOCUMENSO.md to run a free one, then the API token and the webhook the app shows), Stripe with a test key, Cal.com (link and webhook), and Slack if I want it.
6. **Test the whole flow** with a made-up client that uses a second email address of mine: request a call at the booking page, pick a package, send the contract, sign it, pay the invoice with Stripe's test card 4242 4242 4242 4242, fill in the onboarding form, send one piece of content for review, and approve it in the portal. After each step, check Settings → Automations for errors.
7. **Finish**: have me review the contract template and packages (suggest a lawyer reads the contract), set up a nightly cron job for `docker/backup.sh`, tell me how to copy backups and `.env` somewhere else, and add `/api/health` to an uptime monitor. When I confirm, help me switch Stripe to live keys.

End with a short summary: what is live, what isn't connected yet, and how to update.
