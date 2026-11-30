#!/usr/bin/env bash
# server-bootstrap.sh (Phase 31): prepares a fresh Ubuntu 24.04 LTS server for the API. Idempotent: running it
# again changes nothing that is already in place. Run as root (sudo) on the SERVER, from a checkout of this repo.
#
#   sudo scripts/deploy/server-bootstrap.sh --deploy-key /path/to/deploy_user.pub [--dry-run]
#        [--deploy-user deploy] [--domain api.nusantaralegacy.org] [--skip-ssh-hardening]
#
# What it does:
#   1. apt packages: ca-certificates curl gnupg git jq nginx certbot ufw unattended-upgrades gettext-base
#   2. Docker Engine + compose plugin from Docker's apt repository; log rotation and live-restore in daemon.json
#   3. non-root user "deploy" (no password, SSH key only, member of the docker group) with the given public key
#   4. directories /etc/nusantara (750 root:deploy), /opt/nusantara, /var/backups/nusantara (700 deploy),
#      /var/lib/nusantara, /var/log/nusantara, /var/www/certbot
#   5. ufw: deny incoming, allow 22/tcp, 80/tcp, 443/tcp (Docker publishes the API on 127.0.0.1 only)
#   6. unattended-upgrades for security updates (no automatic reboot)
#   7. SSH: key-only login, no root password login. Refuses when the deploy user has no key yet, and validates
#      with "sshd -t" before reloading. KEEP YOUR CURRENT SSH SESSION OPEN and test a new login before closing it.
#   8. nginx: the HTTP-only site for the first certificate (nginx/api-http-only.conf.template)
# It never touches a database, DNS, or any other server.
NP_SCRIPT=bootstrap
set -euo pipefail
DRY_RUN=0
DEPLOY_USER=deploy
DEPLOY_KEY=""
DOMAIN=api.nusantaralegacy.org
SSH_HARDENING=1
REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"

log() { printf '%s [%s] %s\n' "$(date -u +%H:%M:%S)" "$NP_SCRIPT" "$*" >&2; }
die() { log "ERROR: $*"; exit 1; }
run() { if [[ "$DRY_RUN" == 1 ]]; then log "[dry-run] $*"; else log "+ $*"; "$@"; fi; }
# write_file PATH MODE: content from stdin; only replaced when different.
write_file() {
  local path="$1" mode="$2" tmp; tmp="$(mktemp)"; cat > "$tmp"
  if [[ -f "$path" ]] && cmp -s "$tmp" "$path"; then rm -f "$tmp"; return 0; fi
  if [[ "$DRY_RUN" == 1 ]]; then log "[dry-run] write $path"; rm -f "$tmp"; return 0; fi
  install -m "$mode" "$tmp" "$path"; rm -f "$tmp"; log "wrote $path"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --deploy-key) DEPLOY_KEY="$2"; shift 2 ;;
    --deploy-user) DEPLOY_USER="$2"; shift 2 ;;
    --domain) DOMAIN="$2"; shift 2 ;;
    --skip-ssh-hardening) SSH_HARDENING=0; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) sed -n '2,20p' "$0"; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done
[[ "$(id -u)" == 0 || "$DRY_RUN" == 1 ]] || die "run as root (sudo)"
. /etc/os-release 2>/dev/null || true
[[ "${ID:-}" == ubuntu ]] || log "WARNING: written for Ubuntu 24.04, this is ${PRETTY_NAME:-unknown}"
[[ "$DEPLOY_USER" =~ ^[a-z_][a-z0-9_-]{0,30}$ ]] || die "invalid --deploy-user"
[[ "$DOMAIN" =~ ^[a-z0-9.-]+$ ]] || die "invalid --domain"

# 1. packages
export DEBIAN_FRONTEND=noninteractive
run apt-get update -q
run apt-get install -y -q ca-certificates curl gnupg git jq nginx certbot ufw unattended-upgrades gettext-base util-linux

# 2. Docker Engine from Docker's repository
if ! command -v docker >/dev/null 2>&1; then
  run install -m 0755 -d /etc/apt/keyrings
  run curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  run chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME:-noble} stable" \
    | write_file /etc/apt/sources.list.d/docker.list 0644
  run apt-get update -q
  run apt-get install -y -q docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
mkdir -p /etc/docker 2>/dev/null || true
write_file /etc/docker/daemon.json 0644 <<'JSON'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "5" },
  "live-restore": true
}
JSON
run systemctl enable --now docker
[[ "$DRY_RUN" == 1 ]] || systemctl reload docker 2>/dev/null || systemctl restart docker

# 3. deploy user
if ! id "$DEPLOY_USER" >/dev/null 2>&1; then
  run adduser --disabled-password --gecos "Nusantara deploy" "$DEPLOY_USER"
fi
run usermod -aG docker "$DEPLOY_USER"   # note: docker group = root-equivalent on this host
if [[ -n "$DEPLOY_KEY" ]]; then
  [[ -r "$DEPLOY_KEY" ]] || die "--deploy-key $DEPLOY_KEY not readable"
  grep -qE '^(ssh-ed25519|ssh-rsa|ecdsa-sha2-[a-z0-9-]+|sk-[a-z0-9@.-]+) ' "$DEPLOY_KEY" || die "not an SSH public key: $DEPLOY_KEY"
  home="$(getent passwd "$DEPLOY_USER" | cut -d: -f6 || true)"; home="${home:-/home/$DEPLOY_USER}"
  run install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$home/.ssh"
  if ! grep -qxF "$(cat "$DEPLOY_KEY")" "$home/.ssh/authorized_keys" 2>/dev/null; then
    if [[ "$DRY_RUN" == 1 ]]; then log "[dry-run] add key to $home/.ssh/authorized_keys"
    else cat "$DEPLOY_KEY" >> "$home/.ssh/authorized_keys"; chown "$DEPLOY_USER:$DEPLOY_USER" "$home/.ssh/authorized_keys"; chmod 600 "$home/.ssh/authorized_keys"; fi
  fi
fi

# 4. directories
run install -d -m 750 -o root -g "$DEPLOY_USER" /etc/nusantara
run install -d -m 755 -o "$DEPLOY_USER" -g "$DEPLOY_USER" /opt/nusantara /var/lib/nusantara /var/log/nusantara
run install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" /var/backups/nusantara
run install -d -m 755 /var/www/certbot
if [[ ! -f /etc/nusantara/deploy.env ]]; then
  write_file /etc/nusantara/deploy.env 0640 <<EOF
# Settings of scripts/deploy/*.sh (no secrets). Template: deploy/deploy.env.example
APP_DIR=/opt/nusantara/app
API_ENV_FILE=/etc/nusantara/api.env
DB_MODE=external
BACKUP_DIR=/var/backups/nusantara
BACKUP_RETENTION_DAYS=14
EOF
  run chgrp "$DEPLOY_USER" /etc/nusantara/deploy.env
fi

# 5. firewall
run ufw default deny incoming
run ufw default allow outgoing
run ufw allow 22/tcp
run ufw allow 80/tcp
run ufw allow 443/tcp
run ufw --force enable

# 6. automatic security updates
write_file /etc/apt/apt.conf.d/20auto-upgrades 0644 <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF
write_file /etc/apt/apt.conf.d/52nusantara-unattended 0644 <<'EOF'
// Security updates only; never reboot by itself (a person plans reboots, RUNBOOK E).
Unattended-Upgrade::Automatic-Reboot "false";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
EOF
run systemctl enable --now unattended-upgrades

# 7. SSH key-only
if (( SSH_HARDENING )); then
  home="$(getent passwd "$DEPLOY_USER" | cut -d: -f6 || true)"
  if [[ "$DRY_RUN" != 1 && ! -s "${home:-/nonexistent}/.ssh/authorized_keys" ]]; then
    die "refusing to disable password login: $DEPLOY_USER has no SSH key yet (use --deploy-key)"
  fi
  write_file /etc/ssh/sshd_config.d/60-nusantara.conf 0644 <<'EOF'
# Phase 31 server-bootstrap.sh: key-only SSH.
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
PubkeyAuthentication yes
MaxAuthTries 4
X11Forwarding no
EOF
  if [[ "$DRY_RUN" != 1 ]]; then
    sshd -t || die "sshd -t failed; /etc/ssh/sshd_config.d/60-nusantara.conf left in place but NOT loaded"
    systemctl reload ssh || systemctl reload sshd
    log "SSH is key-only now. Open a NEW session as $DEPLOY_USER before closing this one."
  fi
fi

# 8. nginx: first-certificate site (only if no site of ours exists yet)
site=/etc/nginx/sites-available/nusantara-api.conf
if [[ ! -f "$site" ]]; then
  API_DOMAIN="$DOMAIN" envsubst '${API_DOMAIN}' < "$REPO_DIR/nginx/api-http-only.conf.template" | write_file "$site" 0644
  run ln -sf "$site" /etc/nginx/sites-enabled/nusantara-api.conf
  [[ -e /etc/nginx/sites-enabled/default ]] && run rm -f /etc/nginx/sites-enabled/default
  if [[ "$DRY_RUN" != 1 ]]; then nginx -t && systemctl reload nginx; fi
fi
grep -q '^\s*server_tokens off;' /etc/nginx/nginx.conf 2>/dev/null \
  || log "note: nginx.conf has no global 'server_tokens off;' (the site sets it per server)"

log "done. Next: RUNBOOK B.2 (env file), B.3 (certificate + nginx site), B.4 (deploy)."
