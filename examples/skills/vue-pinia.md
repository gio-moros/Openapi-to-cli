---
name: vue-pinia
type: codegen
description: Use Pinia stores for state management in Vue components
language: vue
priority: 10
---

## Instructions

When generating Vue UI components:
- Use Pinia stores for shared state instead of local ref() state
- Create a store per resource in a `stores/` directory
- Use `defineStore` with composition API syntax
- Include `pinia` in package.json dependencies
- Store structure:
  - State: items list, current item, loading, error
  - Actions: fetchList, fetchById, create, update, delete
  - Getters: computed helpers for filtering/sorting
- Composables should use the Pinia store instead of direct fetch calls
- Use `storeToRefs()` when destructuring store state in components
