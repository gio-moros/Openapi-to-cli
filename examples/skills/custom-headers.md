---
name: custom-headers
type: codegen
description: Add custom authorization header pattern to generated clients
priority: 10
---

## Instructions

When generating the API client:
- Add a method `setApiKey(key: string)` that sets the `X-API-Key` header
- Add a method `setBearerToken(token: string)` that sets the `Authorization: Bearer` header
- Support passing auth configuration in the constructor
- Include a `withHeaders(headers: Record<string, string>)` method for custom headers
