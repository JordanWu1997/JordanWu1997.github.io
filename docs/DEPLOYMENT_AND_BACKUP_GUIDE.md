# Purrfolio — Full 3-Tier Deployment, Backup & Bare-Metal Rebuild Guide

This guide documents the complete, live production architecture for **Purrfolio** and provides a repeatable runbook to rebuild the entire stack from scratch on a fresh Ubuntu server in ~15 minutes.

| Tier | Role | Endpoint / Target | Contents |
| :--- | :--- | :--- | :--- |
| **Tier 1 — Full Observatory** | Self-hosted Purrfolio + Studio CMS + Tailscale LLM | `https://www.jordankhwu.dev` (`cloudflared` → `127.0.0.1:8000`) | Everything: Work, Resume, Notes, Cat Albums, Music Sheets, Sparks, Noir AI, Studio CMS, Contact Inbox, Telemetry |
| **Tier 2 — Public Showcase & Fallback** | Leak-proof public repo & 24/7 static CV | `JordanWu1997/Purrfolio` & `https://jordanwu1997.github.io` | Code + Work + Resume + Engineering Hub ONLY (**0** personal notes, cats, sheets, sparks, or secrets) |
| **Tier 3 — Offsite Backup** | Nightly automated backup + 30-day snapshots | `gdrive:Purrfolio/` (`rclone` + `gdrive-crypt:`) | Full mirror + rolling `.tar.gz` snapshots + encrypted `.env`, auth & `material/` |

---

## Part 1 — Tier 1: Bare-Metal Host, Node.js, Astro & 24/7 Service (`khw-web.service`)

### 1.1 Install prerequisites on Ubuntu (`aarch64` / `x86_64`)
```bash
sudo apt-get update
sudo apt-get install -y git curl rsync python3 python3-cryptography
```
Install Node.js 20+ (either system-wide or user-local under `~/.local/node`) and verify:
```bash
export PATH="$HOME/.local/node/bin:$PATH"
node -v && npm -v && python3 -c "import cryptography; print('cryptography OK')"
```

### 1.2 Restore project files (choose one)
- **From Google Drive Backup (full personal observatory + notes + media):**
  ```bash
  mkdir -p ~/Desktop/Web
  ~/.local/bin/rclone sync gdrive:Purrfolio/mirror ~/Desktop/Web
  # Or extract a dated snapshot:
  # ~/.local/bin/rclone copy gdrive:Purrfolio/snapshots/purrfolio-YYYY-MM-DD.tar.gz /tmp/
  # tar -xzf /tmp/purrfolio-YYYY-MM-DD.tar.gz -C ~/Desktop/Web
  # Required encrypted private vault when Sparks or Noir memory are present (.env, .studio_auth.json, material/):
  # ~/.local/bin/rclone copy gdrive-crypt:Purrfolio-Private ~/Desktop/Web
  ```
- **Or fresh clone from public GitHub (code + portfolio showcase):**
  ```bash
  git clone git@github.com:JordanWu1997/Purrfolio.git ~/Desktop/Web
  ```

### 1.3 Configure `.env` and local TOTP fallback auth
Create `/home/ubuntu/Desktop/Web/.env` (`chmod 600 .env`, never committed to git):
```env
SITE_URL=https://www.jordankhwu.dev
LLM_BASE_URL=http://<YOUR_TAILSCALE_LLM_IP>:18080/v1
STUDIO_PASSPHRASE=<your-strong-passphrase>

# Cloudflare Access Dual-Auth (all 3 required; fail-closed until all 3 are set)
CF_ACCESS_TEAM_DOMAIN=<your-team>.cloudflareaccess.com
CF_ACCESS_AUD=<64-char-application-audience-tag>
CF_ACCESS_ALLOWED_EMAIL=jordankhwu@gmail.com
```
Initialize the local TOTP + Passphrase fallback (works offline / on `localhost:8000` / Tailscale):
```bash
cd ~/Desktop/Web
python3 server.py --init-auth
```

### 1.4 Install npm packages, build & enable 24/7 `systemd --user` service
```bash
cd ~/Desktop/Web
export PATH="$HOME/.local/node/bin:$PATH"
npm ci
npm run build
bash scripts/install-service.sh
systemctl --user status khw-web.service
curl -sS http://127.0.0.1:8000/api/auth/status
```
*(Remember to keep Tailscale connected on this host so `server.py` reaches your private GPU LLM over Tailscale without exposing any LLM port publicly.)*

---

## Part 2 — Cloudflare Tunnel & Cloudflare Access Dual-Auth

### 2.1 Install & connect `cloudflared` (Zero Open Firewall Ports)
```bash
curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' | sudo tee /etc/apt/sources.list.d/cloudflared.list
sudo apt-get update && sudo apt-get install -y cloudflared
```
1. Open **Cloudflare One (`https://one.dash.cloudflare.com/`) → Networks → Connectors → Cloudflare Tunnels → Create a tunnel**.
2. Choose **Cloudflared**, name it (e.g. `purrfolio-host`), and run the printed install command on this host:
   ```bash
   sudo cloudflared service install <YOUR_TUNNEL_TOKEN>
   sudo systemctl status cloudflared.service
   ```
3. In the tunnel's **Published application routes** tab, click **Add a published application route**:
   - **Subdomain:** `www` *(and optionally add a second route with blank subdomain for apex `jordankhwu.dev`)*
   - **Domain:** `jordankhwu.dev`
   - **Service Type:** `HTTP` · **URL:** `127.0.0.1:8000`
   - Click **Save**. Cloudflare automatically creates the proxied CNAME DNS record.
4. In **Cloudflare Dashboard (`https://dash.cloudflare.com/`) → `jordankhwu.dev` → SSL/TLS → Overview**, confirm encryption mode is **Full** (not *Flexible*).

### 2.2 Configure Cloudflare Access (Edge Protection + Zero Double-Login)
Purrfolio runs **Dual-Auth**: Cloudflare Access protects `/studio` and `/api/edit/*` at Cloudflare's edge and signs you into Purrfolio automatically via RS256 JWT verification, while local TOTP stays active as a fallback for `localhost`/Tailscale.

1. Open **Cloudflare One → Access controls → Applications → Add an application → Self-hosted**.
2. Under **Application type / destination**, choose **Public DNS**.
3. **Application name:** `Purrfolio Studio` · **Session Duration:** `7 days` or `1 month`.
4. Add **2 Public DNS paths** matching your **exact live subdomain** (critical: include **`www`** if serving on `www.jordankhwu.dev`! Leave `/` and `/api/chat` out so visitors browse and chat with Noir freely):
   - Subdomain: **`www`** · Domain: `jordankhwu.dev` · Path: `studio`
   - Subdomain: **`www`** · Domain: `jordankhwu.dev` · Path: `api/edit`
5. Add a policy:
   - **Policy name:** `Owner Only` · **Action:** `Allow`
   - **Include → Emails:** `jordankhwu@gmail.com`
6. Under **Authentication**, leave **Accept all available identity providers** enabled *(includes One-time PIN 6-digit email code by default; optionally connect Google or GitHub later under **Integrations → Identity providers**)*.
7. Click **Save**, copy your **Team Domain** (`<team>.cloudflareaccess.com`) and **Application Audience (AUD) Tag**, and put them into `.env` (Section 1.3). `server.py` loads `.env` dynamically — no rebuild required!
8. Verify live routing:
   ```bash
   curl -sSI -A "Mozilla/5.0" https://www.jordankhwu.dev/ | head -n 1         # Expect HTTP/2 200
   curl -sSI -A "Mozilla/5.0" https://www.jordankhwu.dev/studio/ | head -n 1  # Expect HTTP/2 302 -> *.cloudflareaccess.com
   ```

---

## Part 3 — Tier 2: GitHub SSH Access & Leak-Proof Public Showcase Sync

### 3.1 Generate a dedicated `ed25519` SSH key & register on GitHub
```bash
ssh-keygen -t ed25519 -C "jordankhwu@gmail.com" -f ~/.ssh/id_ed25519_github -N ""
cat ~/.ssh/id_ed25519_github.pub
```
Add that public key at **https://github.com/settings/keys** (Title: `Purrfolio Host`, Type: `Authentication Key`), then configure `~/.ssh/config`:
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

### 3.2 Sync clean public snapshots (Work + Resume + System Hub ONLY)
```bash
cd ~/Desktop/Web

# Always dry-run first (asserts 0 notes, 0 cats, 0 sheets, 0 secrets):
bash scripts/sync-public-github.sh --dry-run

# Push clean codebase to BOTH JordanWu1997/Purrfolio and JordanWu1997/JordanWu1997.github.io:
bash scripts/sync-public-github.sh --push-all
```
On **https://github.com/JordanWu1997/JordanWu1997.github.io/settings/pages**, set **Source → GitHub Actions**. `.github/workflows/deploy-pages.yml` automatically builds with `PUBLIC_SHOWCASE_ONLY=1` and `LIVE_OBSERVATORY_URL=https://www.jordankhwu.dev`, deploying Pages only on `JordanWu1997.github.io` while running clean CI build verification on `Purrfolio`.

---

## Part 4 — Tier 3: Automated Daily Google Drive Backup (`rclone`)

The backup script excludes `src/data/sparks.json` and `src/data/noir-memory.json` from the ordinary mirror and snapshots. When either exists, configure a crypt remote before running the job. Set `RCLONE_CRYPT_REMOTE` if the name differs from `gdrive-crypt`. The script stops before uploading if the encrypted destination is missing. Restore private files from the encrypted vault after restoring a snapshot. Older remote snapshots retain their original contents.

### 4.1 Install `rclone` (zero-sudo user-space install for ARM64 / x86_64)
```bash
# On ARM64 (Oracle Cloud / Raspberry Pi): use linux-arm64; on x86_64: use linux-amd64
ARCH="arm64"  # change to "amd64" on x86_64
mkdir -p ~/.local/bin /tmp/rclone-dl
curl -fsSL "https://downloads.rclone.org/rclone-current-linux-${ARCH}.zip" -o /tmp/rclone-dl/rclone.zip
python3 -c "
import zipfile, shutil, pathlib, os
with zipfile.ZipFile('/tmp/rclone-dl/rclone.zip') as zf:
    target = [n for n in zf.namelist() if n.endswith('/rclone')][0]
    with zf.open(target) as src, open(pathlib.Path.home()/'.local/bin/rclone', 'wb') as dst:
        shutil.copyfileobj(src, dst)
os.chmod(pathlib.Path.home()/'.local/bin/rclone', 0o755)
"
rm -rf /tmp/rclone-dl
~/.local/bin/rclone version
```

### 4.2 Connect Google Drive (`gdrive:`) & Optional Encrypted Vault (`gdrive-crypt:`)
```bash
~/.local/bin/rclone config
```
- **`gdrive`:** `n` → `gdrive` → `drive` → `client_id`/`client_secret` *(Enter for quick start, or paste your own free Google Cloud Desktop OAuth ID — recommended before April 2027; remember to click **Publish App** in Google Cloud Audience so refresh tokens don't expire every 7 days!)* → scope `3` (`drive.file`) → advanced `n` → authenticate in browser → Shared Drive `n` → confirm `y`.
- **`gdrive-crypt` (required for Sparks and Noir memory)** `n` → `gdrive-crypt` → `crypt` → remote `gdrive:Purrfolio/private-encrypted` → filename encryption `1` (`standard`) → directory encryption `1` (`true`) → strong password (save in password manager!) → generate salt `g` → confirm `y` → `q`.

### 4.3 Run first backup & enable daily 03:30 AM `systemd --user` timer
```bash
cd ~/Desktop/Web

# Test without uploading:
bash scripts/backup-gdrive.sh --dry-run

# Run real backup now (syncs mirror/ + 30-day snapshots/ + gdrive-crypt/):
bash scripts/backup-gdrive.sh

# Install and start the 03:30 AM daily timer:
mkdir -p ~/.config/systemd/user
cp scripts/purrfolio-backup.service scripts/purrfolio-backup.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now purrfolio-backup.timer
systemctl --user list-timers purrfolio-backup.timer
```

---

## Part 5 — Quick Disaster Recovery & Verification Checklist

After rebuilding on a brand-new machine, run these 5 verification checks:
```bash
cd ~/Desktop/Web && export PATH="$HOME/.local/node/bin:$PATH"
npm run verify                                                   # 6/6 Core + PC + Phone gates PASS
systemctl --user status khw-web.service                          # Active (running) on 127.0.0.1:8000
sudo systemctl status cloudflared.service                        # Active (running) over QUIC
systemctl --user list-timers purrfolio-backup.timer              # Next 03:30 daily run scheduled
curl -sSI -A "Mozilla/5.0" https://www.jordankhwu.dev/studio/    # HTTP/2 302 -> Cloudflare Access
```
