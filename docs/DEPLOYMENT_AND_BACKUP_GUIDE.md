# Purrfolio — Full 3-Tier Deployment & Backup Guide

This guide walks through your complete production architecture:

1. **Full Self-Hosted Observatory (`https://yourdomain.com`):** Served from this Linux host (`server.py` on `127.0.0.1:8000`) via **Cloudflare Registrar + Cloudflare Tunnel (`cloudflared`)**, with unlimited local storage for Notes, Cat Albums, Music Sheets, Studio CMS, Contact Inbox, and your private Tailscale LLM (`100.78.147.70:18080/v1`).
2. **Clean Public GitHub Showcase & Fallback CV (`Purrfolio` + `JordanWu1997.github.io`):** Exported via `scripts/sync-public-github.sh` — **zero personal notes, zero cat/sheet vaults, zero `sparks.json`, zero secrets** — always `< 20 MB` and live 24/7 at `https://jordanwu1997.github.io/`.
3. **Complete Offsite Google Drive Backup (`rclone` + `rclone crypt`):** Daily automated backup of 100% of your files (all notes, all full-res photos/sheets, code, plus encrypted `.env` / auth / messages / `material/`).

---

## Part 1 — Give This Host GitHub Access (SSH Key Setup)

Run these commands once on your Linux host:

### 1.1 Generate a dedicated `ed25519` SSH key
```bash
ssh-keygen -t ed25519 -C "jordankhwu@gmail.com" -f ~/.ssh/id_ed25519_github -N ""
cat ~/.ssh/id_ed25519_github.pub
```

### 1.2 Add the public key to your GitHub account
1. Open **https://github.com/settings/keys** → click **New SSH key**.
2. **Title:** `Purrfolio Host (Ubuntu)` · **Key type:** `Authentication Key`.
3. Paste the single line printed by `cat ~/.ssh/id_ed25519_github.pub` and click **Add SSH key**.

### 1.3 Configure `~/.ssh/config` and verify authentication
```bash
cat <<'EOF' >> ~/.ssh/config
Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_github
  IdentitiesOnly yes
EOF
chmod 600 ~/.ssh/config
ssh -T git@github.com
```
Expected output:
`Hi JordanWu1997! You've successfully authenticated, but GitHub does not provide shell access.`

*(Once you've completed 1.1–1.3, you can either run step 1.5 yourself OR tell me "SSH key is added" and I can push for you!)*

### 1.4 Create two empty repositories on GitHub
Open **https://github.com/new** (leave README, `.gitignore`, and License **unchecked**):
1. **`Purrfolio`** (Public) — Full clean open-source code showcase (no personal notes/collections).
2. **`JordanWu1997.github.io`** (Public) — Static 24/7 Work & Resume fallback site.

### 1.5 Push clean public snapshots (Leak-Proof!)
```bash
cd /home/ubuntu/Desktop/Web

# Always inspect first (confirms 0 notes, 0 cats, 0 sheets, 0 secrets):
bash scripts/sync-public-github.sh --dry-run

# Push clean codebase to BOTH Purrfolio and JordanWu1997.github.io:
bash scripts/sync-public-github.sh --push-all
```

### 1.6 Enable GitHub Pages on `JordanWu1997.github.io`
1. Open **https://github.com/JordanWu1997/JordanWu1997.github.io/settings/pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. *(Optional, once your Cloudflare domain is live)* Go to **Settings → Secrets and variables → Actions → Variables** → add `LIVE_OBSERVATORY_URL` = `https://yourdomain.com`. That adds an **"Open Full Observatory ↗"** link on `jordanwu1997.github.io`!

---

## Part 2 — Buy a Cloudflare Domain & Connect Cloudflare Tunnel (`cloudflared`)

Cloudflare Registrar sells domains at wholesale cost (~$10–12/yr, zero markup), includes free HTTPS + DDoS protection, and exposes your local `server.py` (`127.0.0.1:8000`) with zero router port-forwarding.

### 2.1 Buy your domain on Cloudflare
1. Sign in at **https://dash.cloudflare.com/**.
2. Left sidebar → **Domain Registration → Register Domains**.
3. Search and buy your domain (e.g. `kuanhsienwu.com`, `jordanwu.dev`, `purrfolio.dev`). Cloudflare automatically configures DNS and SSL/TLS.

### 2.2 Keep `server.py` running 24/7 on `127.0.0.1:8000`
```bash
cd /home/ubuntu/Desktop/Web
bash scripts/install-service.sh
systemctl --user status khw-web.service
```

### 2.3 Install `cloudflared` on Ubuntu
```bash
curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' | sudo tee /etc/apt/sources.list.d/cloudflared.list
sudo apt-get update && sudo apt-get install -y cloudflared
cloudflared --version
```

### 2.4 Create & Connect the Tunnel (Easiest: Cloudflare Zero Trust Dashboard)
1. Open **https://one.dash.cloudflare.com/** → **Networks → Tunnels → Create a tunnel**.
2. Choose **Cloudflared** → Name it **`purrfolio-host`** → Save.
3. Cloudflare gives you a single install command containing your tunnel token:
   ```bash
   sudo cloudflared service install <YOUR_TUNNEL_TOKEN>
   ```
   Run that on this Linux host — it immediately installs and enables `cloudflared` as a 24/7 system service!
4. Back in the Cloudflare Tunnel wizard, go to **Public Hostname → Add a public hostname**:
   - **Domain:** `yourdomain.com` *(leave subdomain blank for apex root!)*
   - **Service Type:** `HTTP`
   - **URL:** `127.0.0.1:8000`
   - Save! *(Optionally also add `www.yourdomain.com` → `http://127.0.0.1:8000` or redirect `www` → root via Cloudflare Redirect Rules.)*

### 2.5 Update `SITE_URL` & Rebuild Once
Add your new custom domain to `/home/ubuntu/Desktop/Web/.env`:
```bash
echo 'SITE_URL=https://yourdomain.com' >> /home/ubuntu/Desktop/Web/.env
cd /home/ubuntu/Desktop/Web
export PATH="$HOME/.local/node/bin:$PATH"
npm run build
systemctl --user restart khw-web.service
```
> **Note:** Your Tailscale VPN stays active privately in the background so `server.py` continues talking to your remote Tailscale GPU LLM (`http://100.78.147.70:18080/v1`) seamlessly!

### 2.6 Recommended Cloudflare Settings (1-Minute Polish)
- **SSL/TLS → Overview:** Set mode to **Full** (Cloudflare terminates HTTPS at edge → encrypted tunnel to `127.0.0.1:8000`).
- **Network:** Ensure **WebSockets** is ON.
- **Caching:** Do **not** cache `/api/*` or HTML (`server.py` already emits `Cache-Control: no-cache` on HTML and `no-store` on APIs so fresh Studio publishes show immediately!).

### 2.7 Cloudflare Access Owner Auth *(Free for up to 50 users, coexists with TOTP!)*
Purrfolio supports **Dual-Auth**: you can log in once via **Cloudflare Access** (Email 6-digit OTP or Sign in with Google) on your public domain while keeping your existing **Passphrase + Google Authenticator TOTP** active as a local/Tailscale fallback!

1. Open **Cloudflare One (`https://one.dash.cloudflare.com/`) → Access → Applications → Add an application → Self-hosted**.
2. Name it **`Purrfolio Studio`** and set **Session Duration** (e.g., `7 days` or `1 month`).
3. Under **Application domain**, add **2 paths** on your domain (do **not** protect `/` or `/api/chat` so public visitors stay unaffected!):
   - `yourdomain.com` · Path: `studio` *(covers `/studio` and `/studio/*`)*
   - `yourdomain.com` · Path: `api/edit` *(covers `/api/edit/*`)*
4. Add a Policy:
   - **Policy name:** `Owner Only` · **Action:** `Allow`
   - **Include → Emails:** `jordankhwu@gmail.com` *(your email)*
5. Under **Login methods**, enable **One-time PIN** (zero setup) and/or **Google** (under **Settings → Authentication → Login methods**).
6. Save the application, then copy two values from Cloudflare One:
   - Your **Team Domain** (found in **Settings → Custom Pages** or top bar, e.g., `myteam.cloudflareaccess.com`)
   - The **Application Audience (AUD) Tag** (shown on your `Purrfolio Studio` app page)
7. Add those 3 lines to `/home/ubuntu/Desktop/Web/.env` (mode `0600`, gitignored):
   ```env
   CF_ACCESS_TEAM_DOMAIN=myteam.cloudflareaccess.com
   CF_ACCESS_AUD=<paste-your-64-char-AUD-tag>
   CF_ACCESS_ALLOWED_EMAIL=jordankhwu@gmail.com
   ```
8. `server.py` reads `.env` dynamically and cryptographically verifies Cloudflare's signed RS256 `CF_Authorization` cookie & `Cf-Access-Jwt-Assertion` header against `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs` — **zero double-login**, and once signed in at `/studio`, the Edit pencil icon, Inline Editor, QuickSpark, and Noir `AI Edit` unlock automatically across every page!

---

## Part 3 — Automated Whole-Project Backup to Google Drive (`rclone`)

### 3.1 Install `rclone`
```bash
curl -fsSL https://rclone.org/install.sh | sudo bash
rclone version
```

### 3.2 Connect Google Drive (`gdrive:`)
```bash
rclone config
```
- `n` → name: **`gdrive`**
- Storage: **`drive`** (Google Drive)
- `client_id` / `client_secret`: press Enter (defaults)
- `scope`: choose **`3`** (`drive.file` — safer, only accesses files created by rclone) or **`1`** (full drive)
- `service_account_file`: Enter · Advanced config: `n`
- **Auto config:** choose `y` if on desktop with a browser; choose `n` over headless SSH and run the printed `rclone authorize "drive"` on your laptop browser, then paste the token back.
- Team/Shared drive: `n` → Confirm `y` → `q`.

Verify: `rclone lsd gdrive:`

### 3.3 *(Recommended)* Add Encrypted Remote for Private Secrets (`gdrive-crypt:`)
```bash
rclone config
# n -> name: gdrive-crypt
# Storage: crypt
# remote: gdrive:Purrfolio/private-encrypted
# filename_encryption: standard
# directory_name_encryption: true
# Enter a strong password (save it in your password manager!)
```

### 3.4 Test & Schedule Daily Automatic Backups (03:30 AM)
```bash
cd /home/ubuntu/Desktop/Web

# Dry-run first (uploads nothing):
bash scripts/backup-gdrive.sh --dry-run

# Run real backup now:
bash scripts/backup-gdrive.sh

# Enable daily 03:30 AM systemd user timer:
mkdir -p ~/.config/systemd/user
cp scripts/purrfolio-backup.service scripts/purrfolio-backup.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now purrfolio-backup.timer
systemctl --user list-timers
```

### 3.5 How to Restore Anytime
```bash
# Restore a dated snapshot (notes, projects, cat photos, music sheets, code):
rclone copy gdrive:Purrfolio/snapshots/purrfolio-2026-12-26.tar.gz /tmp/
mkdir -p ~/Purrfolio-restored
tar -xzf /tmp/purrfolio-2026-12-26.tar.gz -C ~/Purrfolio-restored/

# Restore encrypted private dotfiles (.env, auth, LLM settings, inbox, material/):
rclone copy gdrive-crypt:Purrfolio-Private ~/Purrfolio-restored/
```
