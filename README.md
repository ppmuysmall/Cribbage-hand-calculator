# Cribbage Hand Calculator

A dependency-free browser app that ranks all 15 cribbage discard options by exact expected value under uniformly random opponent discards and uniformly random legal cut cards.

## Run locally

From this folder:

```bash
python3 -m http.server 4173
```

Then open:

```text
http://localhost:4173/
```

## Run tests

With the same local server running, open:

```text
http://localhost:4173/tests/
```

If you have Node.js installed, the same tests can also run with:

```bash
node tests/run-node.mjs
```

## Files

- `src/cribbage.js` contains parsing, scoring, and EV calculation.
- `src/cribbage.d.ts` describes the exported API for TypeScript-aware editors.
- `src/app.js` contains the browser interface.
- `tests/cribbage.test.js` contains scoring and discard-calculator unit tests.
