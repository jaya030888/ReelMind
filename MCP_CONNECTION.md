# MCP Connection

## Local STDIO

Start in development mode:

```powershell
npm run dev
```

Claude Desktop and compatible MCP clients can start the server using an absolute command path. The exact command is the NitroStack CLI wrapper:

```json
{
  "mcpServers": {
    "sutra-ai": {
      "command": "npx",
      "args": ["nitrostack-cli", "dev"],
      "cwd": "C:\\Users\\Jaya\\Desktop\\ReelMind\\reelmind"
    }
  }
}
```

For a production build:

```json
{
  "mcpServers": {
    "sutra-ai": {
      "command": "npx",
      "args": ["nitrostack-cli", "start"],
      "cwd": "C:\\Users\\Jaya\\Desktop\\ReelMind\\reelmind"
    }
  }
}
```

Use `npm start` only from a shell where `npm` is expected to launch the process. The explicit NitroStack command verified by the installed CLI help is `npx nitrostack-cli start`.

## HTTP / Dual Transport

The NitroStack server supports HTTP/dual transport configuration according to its framework settings. Set the environment as documented by the installed scaffold:

```dotenv
MCP_TRANSPORT_TYPE=http
PORT=3000
HOST=localhost
ENABLE_CORS=true
NITRO_MCP_PROTOCOL_VERSION=auto
```

Then start:

```powershell
npm start
```

Do not treat a port or endpoint as verified until the local server process reports its listening address. Configuration support was confirmed in this repository's `.env.example`; this document does not assume a non-scaffold endpoint path.

## Connection Verification

The server start command and tool registration should be verified through NitroStudio or a compatible MCP inspector. `npm test` verifies the tool classes and invocations in-process but does not claim a live MCP client session was established.
