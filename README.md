# specli

Interactive OpenAPI CLI — explore, call, generate client code, and **build frontend UIs** from any API spec.

specli replaces SDKs. Point it at an OpenAPI spec and get a fully generated API client in Python, Go, Rust, TypeScript, Java, and more — or generate complete React, Vue, and Svelte UIs with forms, data tables, and CRUD pages — all powered by LLMs.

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

# Generate a React UI with forms, tables, and CRUD pages
specli ui --spec api.yaml --framework react --output ./ui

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

### `specli ui` — Generate Frontend UI

```bash
specli ui --spec <path> --framework <framework> [--provider <provider/model>] [--output <dir>]
```

| Flag | Alias | Default | Description |
|------|-------|---------|-------------|
| `--spec` | `-s` | required | Path or URL to OpenAPI spec |
| `--framework` | `-f` | `react` | Target framework (react, vue, svelte) |
| `--provider` | `-p` | auto-detect | LLM provider/model |
| `--output` | `-o` | `./api-ui` | Output directory |
| `--operations` | | all | Comma-separated operation IDs |
| `--crud-only` | | `false` | Only generate CRUD pages |

Generates complete frontend components from your API spec:

```bash
# React UI with all detected CRUD pages
specli ui --spec petstore.yaml --framework react --output ./ui

# Vue 3 UI, CRUD pages only
specli ui --spec api.yaml --framework vue --crud-only

# Svelte UI for specific operations
specli ui --spec api.yaml --framework svelte --operations listPets,createPets
```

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
| `/ui [--framework react] [--output ./api-ui]` | Generate frontend UI components |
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

## Supported Frameworks (UI Generation)

| Framework | Extension | Component Pattern | State | Form Library |
|-----------|-----------|-------------------|-------|-------------|
| React | `.tsx` | Functional components | Hooks | react-hook-form |
| Vue 3 | `.vue` | SFC + Composition API | Composition API | vee-validate |
| Svelte 5 | `.svelte` | Runes | Runes | native |

### CRUD Detection

specli automatically detects CRUD patterns in your API spec. Operations are grouped by base path and classified by HTTP method:

| Pattern | Detection |
|---------|-----------|
| `GET /pets` | List operation |
| `POST /pets` | Create operation |
| `GET /pets/{id}` | Read (detail) operation |
| `PUT/PATCH /pets/{id}` | Update operation |
| `DELETE /pets/{id}` | Delete operation |

A resource qualifies as a CRUD group when it has at least 2 matching operations. Resource names are derived from paths: `/pets` → `Pet`, `/user-accounts` → `UserAccount`.

### Generated UI Output

For a petstore spec with React:

```
api-ui/
  types.ts                    # TypeScript types from schemas
  hooks/
    usePets.ts                # useListPets, useCreatePet, useShowPetById, useDeletePet
  components/
    pets/
      PetForm.tsx             # Form from request schema (validated fields)
      PetList.tsx             # Data table from response array schema
      PetDetail.tsx           # Detail card from response object schema
  pages/
    PetsPage.tsx              # Full CRUD page composing form + table + hooks
  index.ts                    # Barrel exports
  package.json                # Framework dependencies
```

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
- **`react-tailwind.md`** — Use Tailwind CSS in React UI components
- **`vue-pinia.md`** — Use Pinia stores in Vue UI components
- **`prettier-ui.md`** — Run Prettier after UI generation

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

### Generate a React UI from Petstore

```bash
ANTHROPIC_API_KEY=sk-... specli ui \
  --spec https://petstore3.swagger.io/api/v3/openapi.json \
  --framework react \
  --output ./petstore-ui
```

Generates forms, data tables, API hooks, and full CRUD pages for detected resources (Pet, Store, User).

### Interactive API Exploration

```bash
specli https://docs.alpaca.markets/openapi/broker-api.json

> /list accounts
> /describe createAccount
> /ask "how do I create a new brokerage account?"
> /export createAccount --lang python
> /codegen --lang go --output ./alpaca-go-client
> /ui --framework react --output ./alpaca-ui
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
npm test                                        # Run tests (109 tests)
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
    ui-generator.ts       # Frontend UI generation orchestrator
    spec-minifier.ts      # Spec compression for LLM context
    ui-spec-minifier.ts   # Schema-rich minifier for UI prompts
    languages.ts          # Language definitions (10 languages)
    frameworks.ts         # Framework definitions (React, Vue, Svelte)
    crud-detector.ts      # CRUD group detection from operations
    prompts.ts            # Code generation prompts
    ui-prompts.ts         # UI component LLM prompts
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
