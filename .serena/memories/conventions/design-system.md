# Design System

CSS custom properties defined in `src/renderer/src/assets/main.css`.

## Color tokens
```
--color-bg          #1a1d23   App background
--color-surface     #22262e   Cards, panels, header
--color-surface-2   #2a2f39   Hover states
--color-surface-3   #333844   Inputs, secondary surfaces
--color-border      #3a4052   Dividers, borders
--color-accent      #4a9eff   Primary action, active states
--color-accent-hover #6db3ff  Hover on accent
--color-danger      #e05252   Destructive actions, errors
--color-success     #4caf7d   Success states
--color-warning     #f0a832   Warnings
--color-text        #e2e6f0   Primary text
--color-text-secondary #8b95a9 Secondary text, labels
--color-text-muted  #555e70   Muted text, placeholders
```

## Radius tokens
```
--radius-sm  4px
--radius-md  8px
--radius-lg  12px
```

## Utility classes
- **Buttons**: `.btn`, `.btn.btn-primary`, `.btn.btn-danger`, `.btn.btn-ghost`, `.btn-icon`
- **Layout**: `.overlay`, `.dialog`, `.dialog-header`, `.dialog-footer`
- **Form**: `.form-group`, `.form-check`
- **Feedback**: `.error-msg`, `.success-msg`
- **Progress**: `.progress-bar`, `.progress-bar-fill`
- **Context menu**: `.ctx-menu`, `.ctx-menu-item`, `.ctx-menu-item.danger`, `.ctx-menu-sep`
- **Misc**: `.badge`, `.divider`

## Rules
- Always use tokens, never hardcode hex values in component `<style>` blocks.
- Prefer utility classes over per-component styles for common patterns.
- Use `scoped` CSS for layout/structural rules unique to a component.
