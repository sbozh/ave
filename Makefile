# AVE — Makefile
# All commands route through bun + turbo

.PHONY: install build dev test lint clean cowork memo see oktavian

install:
	bun install

build:
	bun turbo build

dev:
	bun turbo dev

test:
	bun turbo test

lint:
	bun turbo lint

clean:
	bun turbo clean
	rm -rf node_modules

# --- AVE commands ---

cowork:
	bun run packages/ave/src/index.ts cowork

memo:
	bun run packages/ave/src/index.ts memo $(ARGS)

memo-preview:
	bun run packages/ave/src/index.ts memo cowork --preview

see:
	bun run packages/ave/src/index.ts see

oktavian:
	bun run packages/ave/src/index.ts oKtavian

# --- Setup ---

init: install
	@echo "Ave. Empire initialized."
