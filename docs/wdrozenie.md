# Wdrożenie: Raspberry Pi 5 (sieć lokalna) i VPS

> **W skrócie:** `learning-app/infra/docker-compose.yml` (projekt `mojelingo`): nginx z aplikacją (port `HTTP_PORT`),
> backend, PostgreSQL (bez portu na zewnątrz), opcjonalnie Caddy z HTTPS (`HTTPS=1`). Obrazy budowane na miejscu
> (arm64/amd64). Na RPi: `sudo learning-app/infra/rpi/install.sh` — usługa systemd startująca z systemem + codzienna
> kopia bazy. Trzeba przenieść: `infra/.env`, katalog `learning-app/media` (nagrania, poza gitem) i kopię bazy.

## Co jest w zestawie

| Plik | Rola |
|---|---|
| `learning-app/infra/docker-compose.yml` | stos produkcyjny: `frontend` (nginx), `backend`, `db`, `caddy` (profil `https`); `restart: unless-stopped` |
| `learning-app/infra/.env.example` | wzór ustawień (`POSTGRES_*`, `HTTP_PORT`, `APP_REGISTRATION_OPEN`, `APP_INVITE_REQUIRED`, `SESSION_COOKIE_SECURE`, `JAVA_OPTS`, `SITE_ADDRESS`, `CADDY_TLS`) |
| `learning-app/infra/caddy/Caddyfile` | HTTPS: domena (Let's Encrypt) albo sieć lokalna (`tls internal`) |
| `learning-app/infra/rpi/` | `mojelingo.service`, `mojelingo-backup.service/.timer`, `install.sh` |
| `Makefile` | `make deploy`, `make backup`, `make restore FILE=… CONFIRM=tak`, `make logs`, `make ps` (z `HTTPS=1` — profil https) |

## Raspberry Pi 5 (Raspberry Pi OS 64-bit)

1. **Docker:** `curl -fsSL https://get.docker.com | sh`, potem `sudo usermod -aG docker $USER` (wyloguj/zaloguj)
   i `sudo apt install -y make git`.
2. **Kod:** `git clone https://github.com/GrzegorzBuczynski/Duolingo.git /opt/mojelingo && cd /opt/mojelingo`
   (gałąź z aktualnym kodem: `git checkout refactor/frontend-backend-split`).
3. **Ustawienia:** `cp learning-app/infra/.env.example learning-app/infra/.env` i ustaw co najmniej
   `POSTGRES_PASSWORD` (długie, losowe).
4. **Nagrania** (z komputera, na którym są): `rsync -a learning-app/media/ pi@<adres-rpi>:/opt/mojelingo/learning-app/media/`
   (albo skopiuj katalog na pendrivie). Bez nich aplikacja działa, ale bez dźwięku z plików.
5. **Instalacja usługi:** `sudo learning-app/infra/rpi/install.sh` — buduje obrazy (pierwszy raz kilka–kilkanaście
   minut), włącza `mojelingo.service` (start z systemem) i `mojelingo-backup.timer` (kopia bazy codziennie o 3:30,
   kopie starsze niż 14 dni usuwane).
6. **Twoje dane** (konto i postęp z komputera deweloperskiego): na komputerze kopia bazy dev
   (`docker exec infra-db-1 pg_dump -U admin -d app --no-owner --no-privileges > data/backups/do-rpi.sql`),
   przenieś plik na RPi (`data/backups/`) i zastąp nim bazę zaraz po pierwszym starcie:
   `make restore FILE=data/backups/do-rpi.sql CONFIRM=tak` — usuwa całą bieżącą bazę RPi i wczytuje kopię
   (migracje nowszych wersji wykonają się przy starcie backendu).
7. Aplikacja: `http://<adres-rpi>/` z dowolnego urządzenia w sieci. Stałe IP dla RPi ustaw w routerze (rezerwacja DHCP).

Zarządzanie: `systemctl status|restart|stop mojelingo`, logi: `make logs`, aktualizacja: `git pull && sudo systemctl reload mojelingo`
(przebudowa i restart).

### Nazwa w sieci lokalnej (mDNS)

`http://mojelingo.local/` — rozgłasza ją avahi na RPi, bez zmian w routerze. W `/etc/avahi/avahi-daemon.conf`, sekcja
`[server]`: `host-name=mojelingo` i `allow-interfaces=eth0,wlan0` (inaczej rozgłaszane są też adresy sieci Dockera),
potem `sudo systemctl restart avahi-daemon`. Nazwa działa też po zmianie IP. Na starszych Androidach `.local` może nie
działać — wtedy adres IP.

### RPi bez pulpitu i z 32-bitowym systemem

- Tylko konsola: `sudo systemctl set-default multi-user.target` (powrót: `graphical.target`) i restart.
- `dpkg --print-architecture` = `armhf` przy `uname -m` = `aarch64`: pakietowy Docker byłby 32-bitowy. Zamiast niego
  statyczne binaria arm64 z `download.docker.com/linux/static/stable/aarch64/` w `/usr/local/bin` (+ link `/usr/bin/docker`),
  wtyczki compose i buildx z GitHuba w `/usr/local/lib/docker/cli-plugins`, pakiet `iptables`, własny `docker.service`
  (`dockerd --group docker`). **Nie aktualizują się przez apt** — podmienia się pliki. Docelowo lepszy 64-bitowy system Lite.

### HTTPS w sieci lokalnej (potrzebne do instalacji aplikacji na telefonie — PWA)

Przeglądarki pozwalają zainstalować aplikację tylko przez HTTPS. W sieci lokalnej nie ma publicznego certyfikatu,
więc Caddy wystawia własny:

**Zalecane (tak działa RPi właściciela): HTTP i HTTPS obok siebie, własny certyfikat.**

1. `learning-app/infra/rpi/cert-lan.sh mojelingo.local <adres-IP-rpi>` — certyfikat tylko dla tej nazwy i IP, klucz urzędu
   jest od razu kasowany. Ważny ok. 2 lata; zmiana IP albo odnowienie = nowy certyfikat na telefonach.
2. W `infra/.env`: `CADDYFILE=Caddyfile.lan`, `HTTP_PORT=127.0.0.1:8081`, `SESSION_COOKIE_SECURE=false` (działa też HTTP).
3. `sudo learning-app/infra/rpi/install.sh --https`.
4. Telefon: pobierz `http://mojelingo.local/mojelingo-ca.crt` i zainstaluj (punkt 3 niżej), potem wejdź na
   `https://mojelingo.local/` i zainstaluj aplikację.

Wariant z urzędem Caddy (tylko HTTPS; klucz urzędu zostaje na serwerze):

1. W `infra/.env`: `SITE_ADDRESS=https://<adres-IP-rpi>`, `CADDY_TLS=tls internal`, `HTTP_PORT=127.0.0.1:8081`,
   `SESSION_COOKIE_SECURE=true`.
2. `sudo learning-app/infra/rpi/install.sh --https` (albo `make deploy HTTPS=1`).
3. Certyfikat urzędu Caddy (`docker compose -f learning-app/infra/docker-compose.yml cp caddy:/data/caddy/pki/authorities/local/root.crt .`)
   zainstaluj na każdym urządzeniu: Android — Ustawienia → Bezpieczeństwo → Szyfrowanie → Zainstaluj certyfikat CA;
   Windows — dwuklik → Zaufane główne urzędy certyfikacji; iOS — profil + Ustawienia → Ogólne → To urządzenie →
   Zaufanie certyfikatom. Bez tego przeglądarka ostrzega i nie pozwoli zainstalować aplikacji.

## VPS (domena)

1. Rekord DNS `A` domeny → IP serwera; porty 80 i 443 otwarte.
2. Kroki 1–4 jak na RPi (Docker, kod, `.env`, nagrania `learning-app/media/`).
3. W `infra/.env`: `SITE_ADDRESS=twoja.domena.pl`, `CADDY_TLS=` (puste), `HTTP_PORT=127.0.0.1:8081`,
   `SESSION_COOKIE_SECURE=true`; po założeniu swoich kont `APP_REGISTRATION_OPEN=false`.
4. `make deploy HTTPS=1` — Caddy sam pobierze certyfikat Let's Encrypt.
5. Na czystej instalacji **pierwsze założone konto zostaje właścicielem** — załóż je od razu. Potem w Profilu ›
   „Kody zaproszeń” włącz „Nowe konta tylko z kodem zaproszenia” i rozdawaj jednorazowe kody (zamiast wyłączać rejestrację).
6. Kopie: usługa z `infra/rpi/` działa też na VPS (systemd), albo `make backup` z crona; kopie trzymaj też poza serwerem.

## Uwagi

- `make deploy` = `docker compose up -d --build` — po `git pull` przebudowuje tylko to, co się zmieniło;
  migracje bazy (Flyway) wykonują się przy starcie backendu. Przed aktualizacją: `make backup`.
- Baza jest w woluminie `mojelingo_pgdata` (przeżywa `make down`; kasuje ją dopiero `make fclean`).
- Dev i prod mogą działać na jednym komputerze: dev to projekt `infra`, prod — `mojelingo`.
