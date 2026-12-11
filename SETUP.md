# Setup

## Requirements

- Node.js 22 or later
- npm 10 or later
- Existing NitroStack dependencies and CLI

## Install

```powershell
cd C:\Users\Jaya\Desktop\ReelMind\reelmind
npm install
npm run build
```

## Run

```powershell
npm run dev
```

For production:

```powershell
npm run build
npm start
```

## Test

```powershell
npm test
```

The test command rebuilds the project and runs Node test cases for extraction, intent, fallback search, comparisons, replacement generation, tool calls, invalid input, and SQLite.

## Data

SQLite is created in `./data/sutra.db` by default. Set `SUTRA_DATA_DIR` to change the directory.

## Optional Search

Set `TAVILY_API_KEY` in `.env` to enable Tavily-backed discovery. Search requests use an 8-second timeout. Without a key, the server uses labelled curated demo alternatives only where reliable, or returns a setup message.

## Deployment

Build with `npm run build`, then deploy through the existing NitroStack workflow using `npm start` or the `nitrostack-cli start` command confirmed by the installed CLI help. Preserve `dist`, `src`, `package.json`, and widget assets in the deployed package.
