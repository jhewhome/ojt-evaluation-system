# Deploying to ojt.jhewhome.xyz

The app runs on a small Linux VPS in Docker. A Cloudflare Tunnel publishes it at
`https://ojt.jhewhome.xyz`, so the server needs no open web ports and no SSL certificates.
The database (SQLite) and signed uploads live in a Docker volume that survives restarts and updates.

## 1. Rent a VPS

- Ubuntu 24.04, **2 GB RAM recommended** (Chromium renders the PDFs). 1 GB works if you add swap (step 2).
- Pick a **Singapore** region for the lowest latency from the Philippines.
- Any provider works: Hetzner, DigitalOcean, Vultr, Linode, or Oracle Cloud Free Tier.
- Note the server's IP address and log in: `ssh root@SERVER_IP`

## 2. Prepare the server

```sh
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw --force enable

# Only if the server has 1 GB RAM:
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 3. Create the Cloudflare Tunnel

1. Cloudflare dashboard → **Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel** → **Cloudflared**.
2. Name it `ojt`. On the install screen, copy the long token after `--token` (you only need the token).
3. **Public hostname**: subdomain `ojt`, domain `jhewhome.xyz`, service type **HTTP**, URL `app:3000`.

## 4. Upload the project from Windows

In PowerShell, inside the project folder:

```powershell
tar -czf ..\ojt-deploy.tar.gz --exclude=node_modules --exclude=.next --exclude=storage --exclude=backups --exclude=.env --exclude=prisma/dev.db --exclude=prisma/dev.db-journal .
scp ..\ojt-deploy.tar.gz root@SERVER_IP:/opt/
```

On the server:

```sh
mkdir -p /opt/ojt && tar -xzf /opt/ojt-deploy.tar.gz -C /opt/ojt && cd /opt/ojt
```

## 5. Configure

```sh
cp .env.production.example .env.production
openssl rand -hex 32   # paste as SESSION_SECRET
openssl rand -hex 12   # paste as SETUP_TOKEN
nano .env.production   # also paste TUNNEL_TOKEN from step 3
```

## 6. Start

```sh
docker compose up -d --build
docker compose logs -f app   # wait for "Ready", then Ctrl+C
```

Open `https://ojt.jhewhome.xyz`.

## 7. First adviser account

Pick one:

**Start fresh (recommended for real use).** Open `https://ojt.jhewhome.xyz/setup` and enter the
`SETUP_TOKEN` as the setup code. Without the code, nobody else can claim the admin account.

**Bring over your current local data.** From Windows, in the project folder:

```powershell
ssh root@SERVER_IP "mkdir -p /opt/ojt/migrate"
scp prisma\dev.db root@SERVER_IP:/opt/ojt/migrate/ojt.db
scp -r storage\uploads root@SERVER_IP:/opt/ojt/migrate/uploads
```

Then on the server:

```sh
cd /opt/ojt
docker compose stop app
docker compose cp migrate/ojt.db app:/data/ojt.db
docker compose cp migrate/uploads app:/data/storage/uploads
docker compose run --rm -u root --entrypoint chown app -R node:node /data
docker compose start app
rm -rf migrate
```

Your local data includes test students and the adviser password that was exposed in the dev
server log, so **change the adviser password right after logging in**.

## 8. Daily backups

```sh
cd /opt/ojt
sed -i 's/\r$//' scripts/backup.sh && chmod +x scripts/backup.sh
./scripts/backup.sh                      # test it once
crontab -e                               # add the line below
0 2 * * * cd /opt/ojt && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Backups older than 14 days are deleted. Download a copy off the server now and then:
`scp root@SERVER_IP:/opt/ojt/backups/ojt-*.tar.gz .`

## Updating the app

Repeat step 4 (upload and extract over `/opt/ojt`), then:

```sh
cd /opt/ojt && docker compose up -d --build
```

Data in the volume is kept. Schema changes are applied automatically at startup; changes that would
delete data are refused and shown in `docker compose logs app`.

## Checks after going live

- Log in as adviser, open a student, and confirm the supervisor link starts with `https://ojt.jhewhome.xyz`.
- Download each PDF and compare with the Windows version (the server uses substitute fonts; see `fonts/README.txt`).
- Upload a signed copy, then restart (`docker compose restart app`) and confirm it is still there.
