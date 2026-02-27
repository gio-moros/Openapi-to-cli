---
name: react-tailwind
type: codegen
description: Use Tailwind CSS classes in generated React components
language: react
priority: 10
---

## Instructions

When generating React UI components:
- Use Tailwind CSS utility classes for all styling (no inline styles or CSS modules)
- Use `className` for all style attributes
- Use responsive design patterns (sm:, md:, lg: prefixes)
- Use Tailwind form classes for inputs: `rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500`
- Use `@tailwindcss/forms` plugin classes for form elements
- Use semantic colors: `bg-white`, `text-gray-900`, `border-gray-200`
- Include hover and focus states: `hover:bg-gray-50`, `focus:outline-none`
- Use `space-y-4` or `gap-4` for vertical spacing
- Button styles: `rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500`
