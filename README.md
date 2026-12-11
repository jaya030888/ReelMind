# Sutra AI - Promise Recovery MCP

Sutra AI finds a trustworthy substitute when a creator promises a resource but never provides it. It extracts the promise, interprets the user's real need, discovers alternatives, compares them, and generates a clearly labelled replacement when no sufficiently matched alternative exists.

Third-party resources are alternatives, not the creator's original file. Generated resources are explicitly labelled as AI-generated replacements.

## Architecture

```mermaid
flowchart LR
  Input[Text, caption, transcript, or screenshot description] --> Extract[extract_creator_promise]
  Extract --> Intent[understand_resource_intent]
  Intent --> Search[find_alternative_resources]
  Search --> Compare[compare_resource_equivalence]
  Compare --> Decision[generate replacement if needed]
  Decision --> Recovery[recover_promised_resource]
  Recovery --> SQLite[(Local SQLite history)]
```

The NitroStack runtime is TypeScript/Nitro and is preserved in this repository. The implementation is a native NitroStack module rather than an additional unregistered Python process.

## Features

- Six core MCP tools plus a promise-history tool
- Structured Zod input/output validation
- Deterministic local fallback mode
- Optional Tavily search with 8-second timeout
- Transparent equivalence scoring
- Clearly labelled generated replacements
- SQLite promise history
- No invented search results or verification claims

## Install

Requirements: Node 22+, npm 10+, and a compatible NitroStack package installed by this scaffold.

```powershell
cd reelmind
npm install
npm run build
```

## Run Locally

```powershell
npm run dev
```

Production build and start:

```powershell
npm run build
npm start
```

Development defaults to the NitroStack STDIO transport. The installed framework also supports HTTP/dual transport configuration.

## MCP Tools

| Tool | Purpose |
|---|---|
| `extract_creator_promise` | Extracts the resource, trigger, audience, outcome, confidence, and evidence. |
| `understand_resource_intent` | Converts the promise into a user problem, topics, format, audience, and features. |
| `find_alternative_resources` | Uses Tavily when configured; otherwise returns curated demo alternatives or a clear no-search setup message. |
| `compare_resource_equivalence` | Scores relevance, coverage, audience, format, and overall estimated match. |
| `generate_replacement_resource` | Creates a labelled roadmap, notes, template, prompt collection, or guide. |
| `recover_promised_resource` | Runs the complete workflow and saves it to SQLite. |
| `get_promise_history` | Retrieves recent local recovery history. |

## Demo Inputs

### Python roadmap

Input: `Comment PYTHON and I'll send you my roadmap PDF.`

Output: A Python roadmap promise; a beginner learning intent; official Python documentation and roadmap.sh as curated alternatives when no search key is configured; a labelled replacement roadmap if needed.

### Study notes

Input: `DM me NOTES and I'll share my complete exam notes.`

Output: A study-notes promise and a request for the subject if none is supplied, plus an organized study replacement.

### Prompt collection

Input: `Comment PROMPT and I'll send you my 50 best AI prompts.`

Output: A prompt collection promise and a practical generated prompt collection with role, constraints, output format, and examples.

More sample inputs are in `examples/demo_inputs.json`.

## Scoring

Overall match is an estimate calculated as:

`40% relevance + 35% topic coverage + 15% audience match + 10% format match`

Scores do not establish source trustworthiness, authenticity, currency, or verification.

## Configuration

Copy `.env.example` to `.env`. The basic demo requires no API key.

- `TAVILY_API_KEY`: optional web search provider
- `LLM_API_KEY`, `LLM_PROVIDER`, `LLM_MODEL`: reserved provider settings for future LLM integration
- `OCR_PROVIDER`: reserved OCR provider setting
- `TRANSCRIPTION_PROVIDER`: reserved video-transcript provider setting
- `SUTRA_DATA_DIR`: SQLite database directory, default `./data`
- `NITRO_MCP_PROTOCOL_VERSION`: `auto`, `2026-07-28`, or `2025-06-18`

No API key or secret is included in source code or responses.

## Tests

```powershell
npm test
```

The suite validates promise extraction, intent, search fallback, equivalence, replacement provenance, tool invocation, invalid input, and SQLite history.

To run the independent live MCP protocol audit while a production server is listening on port 3004:

```powershell
npm run build
npx nitrostack-cli start --port 3004
$env:MCP_ENDPOINT='http://localhost:3004/mcp'
npm run audit:mcp
```

## MCP Connection

See `MCP_CONNECTION.md` for the exact local command and MCP client configuration.

## Known Limitations

- Without a search key, discovery is limited to clearly labelled curated demo alternatives.
- Search provider results require independent source verification.
- OCR and video transcription are architected for optional future providers but are not implemented as live integrations.
- Promise extraction is heuristic-based and may need more context for ambiguous statements.
- Node 22 built-in SQLite is experimental; production deployment can use a managed database after platform support is confirmed.
