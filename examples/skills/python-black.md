---
name: python-black
type: hook
description: Run black formatter after Python code generation
language: python
trigger: after-codegen
script: ./run-black.sh
priority: 50
---

## Description

This hook skill automatically formats generated Python code using the `black` formatter.

### Setup

1. Install black: `pip install black`
2. Copy this skill to `.specli/skills/python-black.md`
3. Copy `run-black.sh` alongside it and make it executable
