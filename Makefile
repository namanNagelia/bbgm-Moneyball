.PHONY: help dev install migrate test test-web test-sidecar lint build clean

help:
	@echo "BBGM Moneyball Dashboard - Available targets:"
	@echo ""
	@echo "  help           Print this help message"
	@echo "  install        Install dependencies (pnpm + uv/sidecar)"
	@echo "  dev            Start development servers (web + sidecar)"
	@echo "  migrate        Apply latest schema to database"
	@echo "  test           Run all tests (web + sidecar)"
	@echo "  test-web       Run web tests"
	@echo "  test-sidecar   Run sidecar tests"
	@echo "  lint           Run linters"
	@echo "  build          Build for production"
	@echo "  clean          Clean build artifacts and dependencies"
	@echo ""

install:
	pnpm install && cd apps/sidecar && uv sync --extra dev

dev:
	pnpm exec concurrently --kill-others --names "web,sidecar" --prefix-colors "blue,magenta" "pnpm --filter web dev" "cd apps/sidecar && uv run uvicorn app.main:app --port 8787 --reload"

migrate:
	pnpm --filter web db:push

test-web:
	pnpm --filter web test

test-sidecar:
	cd apps/sidecar && uv run pytest -W error -v

test: test-web test-sidecar

lint:
	@echo "lint target — to be implemented"

build:
	@echo "build target — to be implemented"

clean:
	rm -rf node_modules dist .next
	pnpm -r clean 2>/dev/null || true
