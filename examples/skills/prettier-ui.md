---
name: prettier-ui
type: hook
description: Run prettier on generated UI components
trigger: after-codegen
script: ./run-prettier.sh
priority: 50
---

## Description

Automatically formats generated UI components using Prettier after generation.

### Setup

1. Install prettier: `npm install -D prettier`
2. Copy this skill and `run-prettier.sh` to `.specli/skills/`
3. Make the script executable: `chmod +x .specli/skills/run-prettier.sh`

### run-prettier.sh

```bash
#!/bin/bash
npx prettier --write "$SPECLI_OUTPUT_DIR/**/*.{ts,tsx,vue,svelte,css}" 2>/dev/null || true
```
