.PHONY: install build lint test dev register clean help

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-15s\033[0m %s\n", $$1, $$2}'

install: ## Install all dependencies (Node + Python)
	npm install
	cd apps/worker && python3 -m venv .venv && . .venv/bin/activate && pip install -e ".[dev]"

build: ## Build TypeScript packages
	npx tsc -p packages/shared/tsconfig.json
	npx tsc -p apps/bot/tsconfig.json

lint: ## Run all linters
	npx eslint apps/bot/src packages/shared/src
	cd apps/worker && . .venv/bin/activate && ruff check . && ruff format --check .

test: ## Run all tests
	npx vitest run
	cd apps/worker && . .venv/bin/activate && python -m pytest tests/ -v

dev: ## Start bot in development mode (with auto-reload)
	npm run bot:dev

register: ## Register slash commands with Discord
	npm run -w apps/bot register

clean: ## Remove all build artifacts and dependencies
	rm -rf packages/shared/dist apps/bot/dist
	rm -rf apps/worker/.venv
	rm -rf node_modules
	rm -rf .test-data
