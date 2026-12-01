# vitepress-plugin-banner

Accessible, localized announcement banners for the **VitePress 2 default theme**. Configure
ordered rules for home, documentation, and plain pages, or override an individual
page via frontmatter.

![An example vitepress banner underneath the navbar](https://raw.githubusercontent.com/thedannywahl/vitepress-plugin-banner/refs/heads/main/screenshot.png)

Customize with six layout positions, a variety of colors, and configurable icons, labels, and links.

## Setup

```sh
npm add -D vitepress-plugin-banner
```

In `.vitepress/config.ts`, register the Vite integration so the banner and its
VitePress theme imports pass through the SSR build:

```ts
import { defineConfigWithTheme } from "vitepress";
import { banner, type BannerThemeConfig } from "vitepress-plugin-banner";

export default defineConfigWithTheme<BannerThemeConfig>({
  vite: { plugins: [banner()] },
  themeConfig: {
    banner: {
      position: "nav-bottom",
      rules: [
        {
          id: "release-news",
          label: "Announcement",
          message: "Our new release is ready.",
          link: { text: "Read more", href: "/releases" },
          color: "brand",
          variant: "soft",
          when: { layouts: ["home", "doc"] },
        },
      ],
    },
  },
});
```

In `.vitepress/theme/index.ts`:

```ts
import { banner } from "vitepress-plugin-banner";
import DefaultTheme from "vitepress/theme";

export default {
  extends: DefaultTheme,
  Layout: banner.Layout,
};
```

Keep existing `enhanceApp` registrations. To supply layout slots, wrap
`banner.Layout` in your own layout component; its existing slots are forwarded.
This integration wraps the default theme, not arbitrary third-party themes.
`banner` is the package's only runtime export. Import it from the package root in
both config and theme code; there are no public subpaths or separate CSS imports.
The layout and its styles load lazily, keeping the config import safe in Node.

## Icons

Set `icon` on a rule or page override to a VitePress icon name or an image path:

```ts
icon: "simple-icons:github"; // VitePress icon collection and name
icon: "/icons/notice.svg"; // image path
```

Named icons render with VitePress's `VPIcon` and are decorative. Additional
Iconify collections must be installed as `@iconify-json/<collection>` in your
project. For theme-aware images or accessible image text, use VitePress's native
`DefaultTheme.ThemeableImage` format:

```ts
{
  id: "release-news",
  message: "Our new release is ready.",
  icon: {
    light: "/icons/notice-light.svg",
    dark: "/icons/notice-dark.svg",
    alt: "Release status",
  },
}
```

For one image in both modes, use `icon: "/icons/notice.svg"` or
`icon: { src: "/icons/notice.svg", alt: "Release status" }`.

Images render with VitePress's public `VPImage`, including base-path handling and
native CSS-based light/dark switching. Image paths may be relative or HTTP(S)
URLs; executable/data schemes, protocol-relative URLs, and unescaped whitespace
aren't accepted. Omit `alt` or set it to `""` for a decorative image. Set
`icon: false` in frontmatter to disable an inherited icon.
An icon override replaces the entire icon configuration.

Precedence is **icon slot, configured icon, no icon**. A supplied slot overrides
the configured icon even when it renders nothing.

### Optional icon slot

Provide an `icon` slot on `banner.Layout` to render an icon before the label and
message. The scoped slot receives the resolved `banner`, so you can select an icon
by rule ID, color, or other banner settings:

```vue
<script setup lang="ts">
import { banner } from "vitepress-plugin-banner";
</script>

<template>
  <banner.Layout>
    <template #icon="{ banner: notice }">
      <svg v-if="notice.color === 'warning'" viewBox="0 0 16 16" aria-hidden="true">
        <path fill="currentColor" d="M8 1 16 15H0Z" />
      </svg>
    </template>
  </banner.Layout>
</template>
```

No slot or configured image means no icon or extra spacing. Icons inherit the text color and default
to `1em` sizing; customize them with `.VPBanner .icon`. Mark decorative icons
`aria-hidden="true"`; provide an accessible label if an icon conveys information
not already present in the banner text. Keep slot content in theme components,
not serialized site configuration.

## Rules and precedence

`themeConfig.banner` accepts `false` or a `BannerConfig`:

| Field      | Default        | Description                                           |
| ---------- | -------------- | ----------------------------------------------------- |
| `position` | `"nav-bottom"` | Global position                                       |
| `role`     | `"status"`     | Default announcement role for all rules               |
| `rules`    | Required       | Ordered `BannerRule[]`; the first eligible match wins |

Each rule accepts:

| Field                  | Default              | Description                                        |
| ---------------------- | -------------------- | -------------------------------------------------- |
| `id`                   | Required             | Unique string within the configured rules          |
| `message`              | Required             | Plain text; Vue escapes authored content           |
| `icon`                 | None                 | VitePress icon name, themeable image, or `false`   |
| `enabled`              | `true`               | Disable a rule without deleting it                 |
| `label`                | None                 | Optional bold label, followed by a colon           |
| `link`                 | None                 | `{ text: string, href: string, target?: string }`  |
| `color`                | `"default"`          | Semantic color below                               |
| `variant`              | `"soft"`             | `"soft"` or `"solid"`                              |
| `position`             | Global setting       | Per-rule position                                  |
| `role`                 | Global setting       | `"status"`, `"alert"`, or `false`                  |
| `when.layouts`         | All standard layouts | Array of `"home"`, `"doc"`, or `"page"`            |
| `when.paths`           | Unrestricted         | Exact site-relative paths                          |
| `when.prefixes`        | Unrestricted         | Paths and their descendants, at segment boundaries |
| `when.excludePaths`    | None                 | Excluded exact paths                               |
| `when.excludePrefixes` | None                 | Excluded paths and descendants                     |

When both includes are supplied, a path or prefix match is sufficient. Exclusions
and layout filters must also pass. `/guide` doesn't match `/guidelines`.
An empty includes array matches nothing.

Paths omit the deployment `base` but retain locale/version prefixes. `/guide/`,
`/guide/index.md`, and `/guide/index.html` identify the same page. Matching uses the
current URL, including VitePress rewrites. Query strings and hashes aren't filters.
Don't include the site's origin in filters.

No configuration means no banner. `banner: false` disables site rules but still
allows a page-only frontmatter banner. Invalid author configuration throws an
actionable error. A 404 or `layout: false` never receives a banner. Unknown custom
layouts aren't matched unless the consumer maps them using the layout prop.
`navbar: false` disables navbar positions but leaves page and content positions available.

Links use VitePress's public `VPLink`, including base-path handling and external
link behavior. Set `target: "_blank"` to open a link in a new tab; when omitted,
VitePress's default target behavior applies. Relative links, HTTP(S), and mailto are allowed; executable schemes,
protocol-relative links, whitespace/control characters, and backslashes aren't.
Percent-encode spaces in destinations.

## Individual pages

Disable a banner:

```yaml
---
banner: false
---
```

Override the selected banner:

```yaml
---
banner:
  label: Important
  message: This page is moving.
  position: content-top
  color: warning
  link:
    text: Open the replacement
    href: /new-page
---
```

An object overlays the first matching rule, or creates a page-only banner if no
rule matched. A page-only banner needs a message; its ID defaults to `"page"`.
`enabled: false` suppresses the result, without revealing the next rule. A link
override replaces the entire link object and needs both text and href.

Position precedence is page override, rule, global setting, then `"nav-bottom"`.
Role precedence is page override, rule, global setting, then `"status"`.

## Announcement roles

The default `role: "status"` is a polite live region. Set `role: false` for an
ordinary persistent banner that doesn't need live announcements:

```ts
banner: {
  role: false,
  rules: [{ id: "news", message: "Read the documentation." }],
}
```

Use `role: "alert"` only for urgent, time-sensitive messages: it can interrupt
screen readers. In alert mode, the label and message form the alert region; the
icon slot and link remain outside it. Native live regions announce changes, but
assistive technology may not announce content already present on page load.
Test important announcements with the assistive technologies your site supports.

## Positions

- `page-top`: fixed at the top of the viewport, adjusting VitePress's layout-top offset.
- `page-bottom`: fixed at the bottom of the viewport, reserving room below the page.
- `nav-top`: inside the navigation, directly above the navbar, respecting the sidebar.
- `nav-bottom`: inside the navigation, directly beneath the navbar, respecting the sidebar.
- `content-top`: before the page's main content.
- `content-bottom`: after the page's main content.

ResizeObserver tracks the wrapper's height, including consumer padding and borders,
wrapped copy, and translations. Offsets and observers are removed when a banner disappears.
Page-edge banners use `layout-top` or `layout-bottom`; content banners use home/doc/page slots.
VitePress has no slots around the navbar or after home Markdown content, so those positions
use a lifecycle-owned host and Vue Teleport after hydration. The server renders
the banner once in a regular slot; its final position is established on mount.

## Translations

Use VitePress's native locale configuration, not a separate translation registry:

```ts
locales: {
  root: { label: "English", lang: "en" },
  fr: {
    label: "French",
    lang: "fr",
    themeConfig: {
      banner: {
        rules: [{
          id: "release-news",
          label: "Annonce",
          message: "Notre nouvelle version est disponible.",
          link: { text: "En savoir plus", href: "/fr/releases" },
          color: "brand",
        }],
      },
    },
  },
}
```

VitePress inherits unspecified theme settings. A locale's rules array **replaces**
the inherited array; repeat each rule you want in that locale. Page frontmatter
applies afterward. Locale and route switches update the rendered banner.

## Theme

The canonical alert colors are VitePress's `note`, `tip`, `important`, `warning`,
and `caution`. Additional semantic colors are `default`, `brand`, `success`, and
`danger`. All follow native VitePress tokens. `information` aliases `note`;
`vendor` aliases `important`. No nonexistent vendor/information tokens are required.

`soft` uses `--vp-c-<color>-soft`. `solid` uses `--vp-c-<color>-1` with VitePress's
theme-aware `--vp-c-neutral-inverse` foreground, except `default`, which uses
`--vp-c-text-1`. Default-palette text and links are browser-tested at 4.5:1.
Custom palettes should check their own contrast.

### Graded containers

The banner respects the native
[`themeConfig.gradedContainers`](https://vitepress.dev/reference/default-theme-config#gradedcontainers)
setting automatically, including locale overrides:

```ts
themeConfig: {
  gradedContainers: true,
  banner: { rules: [{ id: "warning", message: "Check this change.", color: "warning" }] },
}
```

The default (`false`) matches GitHub alert severity: warning is yellow and caution
is red. With `true`, warning becomes orange and caution becomes yellow; danger
stays red. Both soft and solid variants use these native tokens in light and dark
mode. There is no separate banner-specific severity switch or hard-coded palette.

### Custom colors

Keep custom palettes in consumer stylesheets, not arbitrary `color` config values.
Override these inherited properties globally, on `.VPBanner`, or by rule ID:

```css
.VPBanner {
  --vp-banner-background: var(--vp-c-brand-soft);
  --vp-banner-text: var(--vp-c-text-1);
  --vp-banner-label: var(--vp-c-brand-1);
}

html.dark .VPBanner > .content[data-banner-id="release-news"] {
  --vp-banner-background: #17213a;
  --vp-banner-text: #e6edff;
  --vp-banner-label: #b7caff;
}
```

`.VPBanner` wraps `.content` at every position. The content has simple color,
variant, and position classes, so selectors such as `.VPBanner > .content.page-top` work.
Children use `.icon`, `.label`, `.message`, and `.link`.
The wrapper uses `--vp-nav-home-bg-color` on home layouts and `--vp-nav-bg-color`
on other layouts.

## Consumer-specific resolution

Keep functions in client theme code, not serializable `themeConfig`. Pass a
`resolveRule` prop to `banner.Layout`:

```ts
import { banner, type ResolveBannerRule } from "vitepress-plugin-banner";
import { h } from "vue";

const resolveRule: ResolveBannerRule = (rule, context) => {
  if (rule.id === "preview" && !context.path.startsWith("/preview/")) return false;
  return { ...rule };
};

const Layout = () => h(banner.Layout, { resolveRule });
```

The resolver receives each enabled candidate and `{ page, theme, site, locale,
path, layout }`. Return a copied/updated rule or `false`. Its reactive inputs
update selection and links. Normal filters still apply afterward.

Use this hook for release channels, same-page version links, or other consumer
policy; none of those concepts are built in. `config` can override the locale
configuration for a particular layout instance. `layout` can map a custom layout
to `"home"`, `"doc"`, or `"page"` for both matching and default-theme rendering.

Configuration/context types are available as type-only exports from the same
root. Rendering and resolution helpers are internal, not public entry points.

## Development

```sh
vp install
vp run build       # ESM, declarations, CSS, and TypeScript 6 check
vp run check       # Formatting, type-aware lint, type checking, JSON, and Markdown
vp test
vp exec playwright install chromium
vp run test:browser
```

Alternatively, set `CHROME_PATH` to an existing Chrome executable for browser
tests. The browser test builds and serves a real VitePress fixture, verifies
positions/locales/navigation/contrast, and shuts down its server and browser.

`vp check` runs formatting, Oxlint, and type checking. The full `vp run check`
also runs the JSON/JSONC and Markdown gates; run them individually with
`vp run lint:json` and `vp run lint:markdown`. The staged hook checks JSON and
Markdown before formatting and runs `vp check --fix` on staged files.
Development commands are Vite tasks in `vite.config.ts`; package-manager
`prepare` and `prepublishOnly` lifecycle hooks remain in `package.json`.
The Vite+ `commit-msg` hook checks commit messages against Conventional Commits,
for example `feat: add banner` or `fix(icon): handle paths`.

cssdoc consumes this checkout through a local catalog entry. Build here first,
then run `vp install` in cssdoc to refresh its `file:` dependency before its tests
or docs build. Rebuilding this directory alone doesn't refresh installed copies.
