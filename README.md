# specli

Interactive OpenAPI CLI — explore, call, and generate client code in **any programming language** from any API spec.

specli replaces SDKs. Point it at an OpenAPI spec and get a fully generated API client in Python, Go, Rust, TypeScript, Java, and more — powered by LLMs.

## Installation

```bash
npm install -g specli
```

Requires Node.js 20+.

## Quick Start

```bash
# Launch interactive REPL
specli ./api-spec.yaml

# Generate a Python client
specli codegen --spec api.yaml --lang python --output ./client

# Generate a Go client with a specific LLM
specli codegen --spec api.yaml --lang go --provider openai/gpt-4o --output ./client

# List all endpoints
specli list --spec api.yaml
```

## CLI Commands

### `specli <spec>` — Interactive REPL

```bash
specli ./petstore.yaml
specli https://api.example.com/openapi.json
```

Launches an interactive terminal with tab completion, command history, and AI-assisted endpoint discovery.

### `specli codegen` — Generate Client Code

```bash
specli codegen --spec <path> --lang <language> [--provider <provider/model>] [--output <dir>]
```

| Flag | Alias | Default | Description |
|------|-------|---------|-------------|
| `--spec` | `-s` | required | Path or URL to OpenAPI spec |
| `--lang` | `-l` | `typescript` | Target language |
| `--provider` | `-p` | auto-detect | LLM provider/model |
| `--output` | `-o` | `./api-client` | Output directory |

**TypeScript** generation uses built-in templates (no LLM required). All other languages use an LLM.

### `specli list` — List Endpoints

```bash
specli list --spec api.yaml
```

### `specli call <operation>` — Call an Endpoint

```bash
specli call listPets --spec petstore.yaml
specli call createPet --spec petstore.yaml --name "Buddy" --tag "dog"
```

Supports path parameters, query parameters, and request bodies via `--param value` flags.

### `specli skills` — Manage Skills

```bash
specli skills list     # List discovered skills
specli skills init     # Create .specli/skills/ with example
```

## REPL Commands

Inside the interactive REPL:

| Command | Description |
|---------|-------------|
| `/list [tag]` | List endpoints, optionally filtered by tag |
| `/describe <id>` | Show detailed info about an operation |
| `/call <id> [--params]` | Execute an API call |
| `/auth bearer\|apikey\|basic\|none` | Configure authentication |
| `/set baseUrl\|format\|verbose\|header` | Change settings |
| `/export <id> [--format curl\|fetch\|axios] [--lang python]` | Generate code snippet |
| `/codegen [--lang python] [--provider openai]` | Generate full client |
| `/ask <question>` | AI-powered natural language endpoint discovery |
| `/history [--last n]` | View command history |
| `/help [command]` | Show help |

## Supported Languages

| Language | Extension | HTTP Library | Naming | Async |
|----------|-----------|-------------|--------|-------|
| TypeScript | `.ts` | fetch | camelCase | Yes |
| Python | `.py` | httpx | snake_case | Yes |
| Go | `.go` | net/http | PascalCase | No |
| Rust | `.rs` | reqwest | snake_case | Yes |
| Java | `.java` | HttpClient | camelCase | Yes |
| C# | `.cs` | HttpClient | PascalCase | Yes |
| Ruby | `.rb` | faraday | snake_case | No |
| PHP | `.php` | Guzzle | camelCase | No |
| Kotlin | `.kt` | ktor-client | camelCase | Yes |
| Swift | `.swift` | URLSession | camelCase | Yes |

TypeScript is generated with built-in templates (zero LLM usage). All other languages use an LLM provider.

## LLM Providers

specli supports multiple LLM providers for code generation. Set the appropriate environment variable or use `--provider`:

| Provider | Env Variable | Default Model | Example |
|----------|-------------|---------------|---------|
| Anthropic | `ANTHROPIC_API_KEY` | claude-sonnet-4-20250514 | `--provider anthropic` |
| OpenAI | `OPENAI_API_KEY` | gpt-4o | `--provider openai/gpt-4o` |
| Google Gemini | `GEMINI_API_KEY` | gemini-2.0-flash | `--provider gemini` |
| Ollama | `OLLAMA_HOST` | llama3.1 | `--provider ollama/codellama` |
| OpenRouter | `OPENROUTER_API_KEY` | anthropic/claude-sonnet-4-20250514 | `--provider openrouter` |

**Auto-detection**: When no `--provider` is specified, specli checks for API keys in order: Anthropic → OpenAI → Gemini → OpenRouter.

**Ollama** runs locally and requires no API key. Set `OLLAMA_HOST` to override the default `http://localhost:11434`.

```bash
# Use Anthropic (auto-detected from env)
ANTHROPIC_API_KEY=sk-... specli codegen --spec api.yaml --lang python

# Use a specific OpenAI model
OPENAI_API_KEY=sk-... specli codegen --spec api.yaml --lang go --provider openai/gpt-4o

# Use local Ollama
specli codegen --spec api.yaml --lang rust --provider ollama/codellama
```

## Skills System

Skills are customizable plugins that extend specli's code generation behavior. They're defined as `SKILL.md` files with YAML frontmatter.

### Skill Types

| Type | Purpose | Example |
|------|---------|---------|
| `codegen` | Inject custom instructions into LLM prompts | "Use aiohttp instead of httpx" |
| `hook` | Run shell scripts before/after generation | Run `black` formatter |
| `command` | Add custom REPL commands | Custom `/deploy` command |

### Creating a Skill

```bash
specli skills init  # Creates .specli/skills/ with an example
```

Or create a `SKILL.md` file manually:

```markdown
---
name: python-aiohttp
type: codegen
description: Use aiohttp instead of httpx for Python clients
language: python
priority: 10
---

## Instructions

When generating Python API client code:
- Use `aiohttp` for HTTP requests instead of `httpx`
- Use `aiohttp.ClientSession` with async context manager
- Add `aiohttp>=3.9.0` to requirements.txt
```

### Hook Skills

Hook skills run shell scripts at specific lifecycle points:

```markdown
---
name: python-black
type: hook
description: Format Python code after generation
language: python
trigger: after-codegen
script: ./format.sh
priority: 50
---
```

Available triggers: `before-codegen`, `after-codegen`

The script receives environment variables:
- `SPECLI_OUTPUT_DIR` — path to generated code
- `SPECLI_LANGUAGE` — target language
- `SPECLI_SPEC_PATH` — path to the OpenAPI spec (if available)

### Skill Discovery

Skills are loaded from (later overrides earlier):

1. `~/.config/specli/skills/*.md` — Global (user-wide)
2. `.specli/skills/*.md` — Project-specific

Skills with the same `name` are deduplicated — the higher-priority or later-discovered one wins.

### Example Skills

See `examples/skills/` for ready-to-use skills:

- **`python-black.md`** — Run black formatter after Python codegen
- **`go-fmt.md`** — Run gofmt after Go codegen
- **`custom-headers.md`** — Add custom auth methods to clients
- **`verbose-logging.md`** — Add request/response logging

## Authentication

Configure auth in the REPL or via environment variables:

```bash
# REPL commands
/auth bearer <token>
/auth apikey <key> [--header X-API-Key]
/auth basic <user:pass>
/auth none

# Environment variables (for non-interactive mode)
API_TOKEN=<token> specli call listPets --spec api.yaml
API_KEY=<key> specli call listPets --spec api.yaml
```

## Examples

### Generate a Python Client from Petstore

```bash
ANTHROPIC_API_KEY=sk-... specli codegen \
  --spec https://petstore3.swagger.io/api/v3/openapi.json \
  --lang python \
  --output ./petstore-client
```

Generates:
```
petstore-client/
  models.py           # Pydantic models for all schemas
  client.py           # Async API client with httpx
  __init__.py          # Package exports
  requirements.txt     # Dependencies (httpx, pydantic)
```

### Interactive API Exploration

```bash
specli https://docs.alpaca.markets/openapi/broker-api.json

> /list accounts
> /describe createAccount
> /ask "how do I create a new brokerage account?"
> /export createAccount --lang python
> /codegen --lang go --output ./alpaca-go-client
```

### Large Spec Handling

For large API specs (like Alpaca's 473KB/144 endpoints), specli automatically:
1. Minifies the spec to fit LLM context windows
2. Chunks operations by tag group
3. Generates code per-chunk, then combines into a unified client
4. Reports progress: "Generating Go client — Trading (23/144)..."

## Development

```bash
git clone <repo>
cd specli
npm install
npm run dev -- ./test/fixtures/petstore.yaml   # Run from source
npm test                                        # Run tests (67 tests)
npm run lint                                    # TypeScript type check
npm run build                                   # Build for distribution
```

### Project Structure

```
src/
  ai/
    types.ts              # LlmProvider, LlmMessage interfaces
    provider.ts           # Backward-compatible provider API
    endpoint-finder.ts    # AI-powered endpoint discovery
    prompts.ts            # Endpoint finder prompts
    providers/
      index.ts            # Provider registry, factory, auto-detect
      anthropic.ts        # Anthropic Claude
      openai.ts           # OpenAI (+ OpenAI-compatible)
      gemini.ts           # Google Gemini
      ollama.ts           # Ollama (local)
      openrouter.ts       # OpenRouter
  codegen/
    generator.ts          # Router: TypeScript template or LLM
    llm-generator.ts      # Multi-step LLM code generation
    spec-minifier.ts      # Spec compression for LLM context
    languages.ts          # Language definitions (10 languages)
    prompts.ts            # Code generation prompts
    emitter.ts            # File writer
  commands/               # REPL commands (/list, /call, /codegen, etc.)
  core/
    parser.ts             # OpenAPI spec loader
    registry.ts           # Operation registry
  skills/
    types.ts              # Skill, SkillRegistry interfaces
    loader.ts             # SKILL.md discovery and parsing
    runner.ts             # Hook skill execution
    index.ts              # Public API
  ui/                     # React + Ink terminal UI
  utils/                  # Formatting, HTTP, schema helpers
test/
  ai/                     # Provider tests
  codegen/                # Generator, minifier, language tests
  core/                   # Parser, registry tests
  skills/                 # Skill loader tests
  fixtures/               # Petstore YAML, Alpaca JSON
examples/
  skills/                 # Example SKILL.md files
```

## License

MIT
