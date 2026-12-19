# Friendle: working rules

- **Types everywhere, never `any`.** All code is TypeScript (the server in `server/*.ts` runs on Bun).
  Annotate explicitly, even where TypeScript could infer: variables, `$state`/`$derived`,
  function parameters and return types, and callback parameters such as `(p: Player): boolean =>`. Untrusted input (socket payloads) is `unknown` and is
  narrowed by validation, never cast to `any`. `bun run check` and `npx tsc --noEmit` must pass
  with zero errors.
- **Never commit or push.** Leave changes uncommitted in the working tree so Jason sees them in
  WebStorm, reviews them, and commits and pushes himself.
- Bun is the package manager and runtime (`bun install`, `bun run dev`, `bun run check`).
- **Short imports.** Import from `src/lib` with `#lib/...` and the full file extension
  (e.g. `#lib/types.ts`), never with `../`. Files in the same folder use `./file`.
- `bun run lint` (Prettier + ESLint) must pass with zero errors. CSS `font-family` always ends
  with a generic family (`sans-serif`, `monospace`, …), also after a `var(...)`.
