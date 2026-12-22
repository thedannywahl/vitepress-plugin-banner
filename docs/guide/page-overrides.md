# Page overrides

Frontmatter overlays the first matching [rule](./rules.md), or creates a page-only
banner when no rule matches:

```yaml
---
banner:
  label: Important
  message: This page is moving.
  position: content-top
  color: warning
  dismissible: true
  dismissalStorage: session
  link:
    text: Open the replacement
    href: /new-page
---
```

A page-only banner requires a message; its ID defaults to `"page"`.
An overridden link replaces the whole link object and needs both `text` and `href`.
An overridden icon also replaces the whole icon configuration.

## Disable a banner for one page

```yaml
---
banner: false
---
```

`enabled: false` on a page override suppresses the selected result without
revealing the next rule. `themeConfig.banner: false` disables site rules while
still allowing page-only frontmatter banners.

## Precedence

Position and role precedence is **page override → rule → global setting → default**.
The defaults are `nav-bottom` and `status`.
