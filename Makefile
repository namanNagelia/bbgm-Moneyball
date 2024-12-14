.PHONY: help dev test lint build clean

help:
	@echo "BBGM Moneyball Dashboard - Available targets:"
	@echo ""
	@echo "  help           Print this help message"
	@echo "  dev            Start development servers (web + sidecar)"
	@echo "  test           Run all tests"
	@echo "  lint           Run linters"
	@echo "  build          Build for production"
	@echo "  clean          Clean build artifacts and dependencies"
	@echo ""

dev:
	@echo "dev target — to be implemented"

test:
	@echo "test target — to be implemented"

lint:
	@echo "lint target — to be implemented"

build:
	@echo "build target — to be implemented"

clean:
	rm -rf node_modules dist .next
	pnpm -r clean 2>/dev/null || true
