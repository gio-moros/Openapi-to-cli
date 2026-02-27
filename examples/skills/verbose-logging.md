---
name: verbose-logging
type: codegen
description: Add request/response logging to generated API clients
priority: 20
---

## Instructions

When generating the API client:
- Add an optional `debug` or `verbose` flag to the client constructor
- When enabled, log each request: method, URL, headers (excluding auth), body size
- Log each response: status code, duration, body size
- Use the language's standard logging mechanism (e.g., `logging` in Python, `log` in Go, `console` in JS/TS)
- Make logging opt-in, disabled by default
