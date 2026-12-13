# Makefile dla learning-app
# Użycie: make <cel>    (domyślnie: help)

COMPOSE_FILE := learning-app/infra/docker-compose.yml
# make <cel> HTTPS=1 - z profilem https (Caddy przed aplikacja)
COMPOSE      := docker compose --file $(COMPOSE_FILE) $(if $(HTTPS),--profile https)
BACKUP_DIR   := data/backups

.DEFAULT_GOAL := help

.PHONY: help up down build rebuild restart logs ps clean fclean deploy backup restore

help: ## Pokaż listę dostępnych komend
	@echo "Dostępne cele:"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

deploy: ## Zbuduj i uruchom wersje produkcyjna (RPi/VPS; HTTPS=1 z Caddy) - po git pull tez
	$(COMPOSE) up -d --build

backup: ## Kopia bazy produkcyjnej do data/backups/
	@mkdir -p $(BACKUP_DIR)
	$(COMPOSE) exec -T db sh -c 'pg_dump -U "$$POSTGRES_USER" -d app --no-owner --no-privileges' > $(BACKUP_DIR)/app-$$(date +%F-%H%M).sql
	@ls -1t $(BACKUP_DIR) | head -1

restore: ## ZASTAPIENIE bazy kopia: make restore FILE=data/backups/<plik>.sql CONFIRM=tak
	@test -n "$(FILE)" || (echo "Podaj FILE=sciezka/do/kopii.sql" && exit 1)
	@test "$(CONFIRM)" = "tak" || (echo "To usunie obecna baze i wczyta $(FILE). Najpierw make backup, potem dodaj CONFIRM=tak" && exit 1)
	$(COMPOSE) stop backend
	$(COMPOSE) exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$$POSTGRES_USER" -d app -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"'
	$(COMPOSE) exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$$POSTGRES_USER" -d app' < $(FILE)
	$(COMPOSE) start backend

up: ## Uruchom kontenery w tle
	$(COMPOSE) up -d

down: ## Zatrzymaj i usuń kontenery
	$(COMPOSE) down

build: ## Zbuduj obrazy
	$(COMPOSE) build

rebuild: ## Zbuduj obrazy od zera (bez cache) i uruchom
	$(COMPOSE) build --no-cache
	$(COMPOSE) up -d

restart: ## Zrestartuj kontenery
	$(COMPOSE) restart

logs: ## Podgląd logów na żywo (Ctrl+C aby wyjść)
	$(COMPOSE) logs -f

ps: ## Pokaż status kontenerów
	$(COMPOSE) ps

clean: ## Zatrzymaj kontenery i usuń osierocone zasoby
	$(COMPOSE) down --remove-orphans

fclean: ## Pełne czyszczenie: kontenery, sieci, wolumeny, obrazy
	$(COMPOSE) down --volumes --rmi all --remove-orphans

dev-build:
	docker compose -f learning-app/infra/docker-compose.dev.yml build

dev-up:
	docker compose -f learning-app/infra/docker-compose.dev.yml up

dev:
	docker compose -f learning-app/infra/docker-compose.dev.yml up --build

dev-down:
	docker compose -f learning-app/infra/docker-compose.dev.yml down