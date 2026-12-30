#!/bin/bash
# Writes .env with fresh passwords and keys. Usage:
#   ./setup.sh os.youragency.com you@youragency.com    a real server, with HTTPS
#   ./setup.sh --demo                                  try it on this computer
set -euo pipefail
cd "$(dirname "$0")"
[ -e .env ] && { echo ".env already exists. Keep it: its keys unlock your database and saved integrations."; exit 1; }
command -v openssl >/dev/null || { echo "Install openssl first."; exit 1; }

if [ "${1:-}" = "--demo" ]; then
  port=${2:-8090}; app_url=http://localhost:$port; site=http://localhost; owner=""
  extra="HTTP_PORT=$port
HTTPS_PORT=$((port + 1))
SANDBOX=true
SMTP_URL=smtp://inbox:1025
COMPOSE_PROFILES=demo"
else
  domain=${1:-}; owner=${2:-}
  [ -n "$domain" ] || read -rp "Domain for the app (for example os.youragency.com): " domain
  [ -n "$owner" ] || read -rp "Your email (the only address that can create the workspace): " owner
  [[ "$domain" =~ ^[A-Za-z0-9.-]+$ && "$domain" == *.* ]] || { echo "That doesn't look like a domain."; exit 1; }
  [[ "$owner" =~ ^[^[:space:]@]+@[^[:space:]@]+$ ]] || { echo "That doesn't look like an email address."; exit 1; }
  app_url=https://$domain; site=$domain
  extra="SANDBOX=false
# Add one of these, or login links and client emails can't be sent:
RESEND_API_KEY=
SMTP_URL="
fi

jwt_secret=$(openssl rand -hex 32)
b64() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
jwt() { # a long-lived key for one database role, signed with the secret above
  local now body; now=$(date +%s)
  body="$(printf '{"alg":"HS256","typ":"JWT"}' | b64).$(printf '{"role":"%s","iss":"supabase","iat":%s,"exp":%s}' "$1" "$now" $((now + 315360000)) | b64)"
  printf '%s.%s' "$body" "$(printf '%s' "$body" | openssl dgst -sha256 -hmac "$jwt_secret" -binary | b64)"
}
umask 077
cat > .env <<EOF
APP_URL=$app_url
SITE_ADDRESS=$site
OWNER_EMAIL=$owner
ALLOW_SIGNUP=false
EMAIL_FROM="Content OS <hello@${domain:-example.com}>"
# Inbox that receives replies to app emails. Leave empty to omit Reply-To.
EMAIL_REPLY_TO=${owner}
$extra

# Keep these private, and back this file up together with the database.
POSTGRES_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$jwt_secret
SUPABASE_ANON_KEY=$(jwt anon)
SUPABASE_SERVICE_ROLE_KEY=$(jwt service_role)
ENCRYPTION_KEY=$(openssl rand -hex 32)
EOF
echo "Wrote .env. Next: docker compose up -d --build"
echo "Then open $app_url/signup"
