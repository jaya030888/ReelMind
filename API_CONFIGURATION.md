# API Configuration

## Basic Mode

No API key is required. The server still extracts promises, understands intent, provides curated Python demo alternatives, compares resources, generates replacements, and stores local history.

## Tavily Search

Set:

```dotenv
TAVILY_API_KEY=your-key
```

Discovery sends a search query to Tavily with an 8-second timeout. Returned items are marked as search results and require independent verification. On missing keys or provider failures, the server returns a clear fallback status and never fabricates URLs.

## Reserved LLM Provider

The following variables are accepted for future provider abstraction:

```dotenv
LLM_PROVIDER=none
LLM_API_KEY=
LLM_MODEL=
```

The current MVP does not call an LLM provider. Replacement content is generated with transparent local logic.

## Reserved Video and OCR Providers

```dotenv
OCR_PROVIDER=none
TRANSCRIPTION_PROVIDER=none
```

No live OCR or video transcription API is enabled in this MVP. The product accepts text, captions, transcripts, and screenshot descriptions. When URL access is unavailable, users should provide an accessible caption, transcript, screenshot, or uploaded content; the server does not bypass login or access controls.

## Secrets

Never commit `.env`, API keys, or credentials. `.env.example` contains names only.
