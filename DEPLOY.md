# Deploying to ojt.jhewhome.xyz (Oracle Cloud Free Tier)

The app runs in Docker on a free Oracle Cloud server. A Cloudflare Tunnel publishes it at
`https://ojt.jhewhome.xyz`, so the server needs no open web ports and no SSL certificates.
The database (SQLite) and signed uploads live in a Docker volume that survives restarts and updates.
The code is pulled from GitHub: `https://github.com/jhewhome/ojt-evaluation-system`.

## 1. Create the Oracle Cloud server

1. Sign up at <https://www.oracle.com/cloud/free/>. A card is needed for verification; Always Free
   resources are not charged. Choose **Singapore** as the home region (it cannot be changed later).
2. **Compute → Instances → Create instance**:
   - **Name**: `ojt`
   - **Image**: Canonical **Ubuntu 24.04** (not "Minimal").
   - **Shape**: **Ampere → VM.Standard.A1.Flex**, **2 OCPU, 12 GB memory** (Always Free covers up to 4 OCPU / 24 GB).
   - **Networking**: keep the defaults and make sure **Assign a public IPv4 address** is on.
   - **SSH keys**: choose **Generate a key pair for me** and **download the private key** (save it as
     `C:\Users\<you>\.ssh\oracle-ojt.key`).
3. Click **Create** and copy the **Public IP address** once it is running.

If you see **"Out of capacity"**, try another availability domain, try again later, or upgrade the account
to **Pay As You Go** (Always Free resources stay free, and it also stops Oracle from reclaiming idle servers).

No firewall changes are needed in Oracle: the Cloudflare Tunnel only makes outgoing connections.

## 2. Log in and prepare the server

From PowerShell on Windows:

```powershell
icacls $env:USERPROFILE\.ssh\oracle-ojt.key /inheritance:r /grant:r "$($env:USERNAME):R"
ssh -i $env:USERPROFILE\.ssh\oracle-ojt.key ubuntu@SERVER_IP
```

On the server:

```sh
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit
```

Log in again (so the `docker` group applies) and check: `docker run --rm hello-world`

## 3. Create the Cloudflare Tunnel

1. Cloudflare dashboard → **Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel** → **Cloudflared**.
2. Name it `ojt`. On the install screen, copy the long token after `--token` (you only need the token).
3. **Public hostname**: subdomain `ojt`, domain `jhewhome.xyz`, service type **HTTP**, URL `app:3000`.

## 4. Get the code

```sh
sudo mkdir -p /opt/ojt && sudo chown ubuntu:ubuntu /opt/ojt
git clone https://github.com/jhewhome/ojt-evaluation-system.git /opt/ojt
cd /opt/ojt
```

## 5. Configure

```sh
cp .env.production.example .env.production
openssl rand -hex 32   # paste as SESSION_SECRET
openssl rand -hex 12   # paste as SETUP_TOKEN
nano .env.production   # also paste TUNNEL_TOKEN from step 3; save with Ctrl+O, Enter, Ctrl+X
```

## 6. Start

```sh
docker compose up -d --build     # the first build takes about 5–10 minutes
docker compose logs -f app       # wait for "Ready", then Ctrl+C
```

Open `https://ojt.jhewhome.xyz`.

## 7. Bring over your local data

On Windows, in the project folder:

```powershell
node scripts\snapshot-db.mjs
$key = "$env:USERPROFILE\.ssh\oracle-ojt.key"
ssh -i $key ubuntu@SERVER_IP "mkdir -p ~/migrate"
scp -i $key backups\ojt-migrate.db ubuntu@SERVER_IP:~/migrate/ojt.db
scp -i $key -r storage\uploads ubuntu@SERVER_IP:~/migrate/uploads
```

(Skip the last `scp` if `storage\uploads` does not exist yet.)

On the server:

```sh
cd /opt/ojt
docker compose stop app
docker compose cp ~/migrate/ojt.db app:/data/ojt.db
docker compose cp ~/migrate/uploads app:/data/storage/uploads
docker compose run --rm -u root --entrypoint chown app -R node:node /data
docker compose start app
rm -rf ~/migrate
```

Log in with your local adviser account and **change the adviser password right away** (it appeared
in the dev server log). Test students come along too; delete any you don't need.

To start fresh instead, skip this step and open `https://ojt.jhewhome.xyz/setup` with the `SETUP_TOKEN`.

## 8. Daily backups

```sh
cd /opt/ojt
chmod +x scripts/backup.sh
./scripts/backup.sh                      # test it once
crontab -e                               # add the line below
0 2 * * * cd /opt/ojt && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Backups older than 14 days are deleted. Download a copy off the server now and then:
`scp -i $env:USERPROFILE\.ssh\oracle-ojt.key ubuntu@SERVER_IP:/opt/ojt/backups/ojt-*.tar.gz .`

## Updating the app

Push changes to GitHub from Windows, then on the server:

```sh
cd /opt/ojt && git pull && docker compose up -d --build
```

Data in the volume is kept. Schema changes are applied automatically at startup; changes that would
delete data are refused and shown in `docker compose logs app`.

## Checks after going live

- Log in as adviser, open a student, and confirm the supervisor link starts with `https://ojt.jhewhome.xyz`.
- Download each PDF and compare with the Windows version (the server uses substitute fonts; see `fonts/README.txt`).
- Upload a signed copy, then restart (`docker compose restart app`) and confirm it is still there.
