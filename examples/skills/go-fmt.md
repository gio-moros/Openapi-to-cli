---
name: go-fmt
type: hook
description: Run gofmt after Go code generation
language: go
trigger: after-codegen
script: ./run-gofmt.sh
priority: 50
---

## Description

This hook skill automatically formats generated Go code using `gofmt`.

### Setup

1. Ensure Go is installed
2. Copy this skill to `.specli/skills/go-fmt.md`
3. Copy `run-gofmt.sh` alongside it and make it executable
