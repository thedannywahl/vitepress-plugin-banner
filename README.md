# vitepress-plugin-banner

Accessible, localized announcement banners for the **VitePress 2 default theme**. Configure
ordered rules for home, documentation, and plain pages, or override an individual
page via frontmatter.

See [CHANGELOG.md](./CHANGELOG.md) for release history.

Browse the [documentation and live playground](https://iywahl.com/vitepress-plugin-banner/).

![An example vitepress banner underneath the navbar](https://raw.githubusercontent.com/thedannywahl/vitepress-plugin-banner/refs/heads/main/screenshot.png)

Customize with six layout positions, a variety of colors, and configurable icons, labels, and links.

## Setup

```sh
npm add -D vitepress-plugin-banner
```

In `.vitepress/config.ts`, register the Vite integration so the banner and its
VitePress theme imports pass through the SSR build:

```ts
import { defineConfig } from "vitepress";
import { banner, type BannerThemeConfig } from "vitepress-plugin-banner";

export default defineConfig<BannerThemeConfig>({
  vite: { plugins: [banner()] },
  themeConfig: {
    banner: {
      position: "nav-bottom",
      rules: [
        {
          id: "release-news",
          label: "Announcement",
          message: "Our new release is ready.",
          dismissible: true,
          dismissalStorage: "local",
          dismissLabel: "Dismiss announcement",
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

This integration wraps the default theme, to use with a custom theme you need to supply the layout slots by wrapping
`banner.Layout` in your own layout component; its existing slots are forwarded.

## Rules and precedence

`themeConfig.banner` accepts `false` or a `BannerConfig`:

| Field      | Default        | Description                                           |
| ---------- | -------------- | ----------------------------------------------------- |
| `position` | `"nav-bottom"` | Global position                                       |
| `role`     | `"status"`     | Default announcement role for all rules               |
| `rules`    | Required       | Ordered `BannerRule[]`; the first eligible match wins |

Each rule accepts:

| Field                  | Default                  | Description                                           |
| ---------------------- | ------------------------ | ----------------------------------------------------- |
| `id`                   | Required                 | Unique string within the configured rules             |
| `message`              | Required                 | Plain text; Vue escapes authored content              |
| `icon`                 | None                     | VitePress icon name, themeable image, or `false`      |
| `enabled`              | `true`                   | Disable a rule without deleting it                    |
| `dismissible`          | `false`                  | Show a close button and remember dismissal            |
| `dismissalStorage`     | `"local"`                | `"local"` or `"session"` persistence when dismissible |
| `dismissLabel`         | `"Dismiss announcement"` | Accessible name for the close button                  |
| `label`                | None                     | Optional bold label, followed by a colon              |
| `link`                 | None                     | `{ text: string, href: string, target?: string }`     |
| `color`                | `"default"`              | Semantic color below                                  |
| `variant`              | `"soft"`                 | `"soft"` or `"solid"`                                 |
| `position`             | Global setting           | Per-rule position                                     |
| `role`                 | Global setting           | `"status"`, `"alert"`, or `false`                     |
| `when.layouts`         | All standard layouts     | Array of `"home"`, `"doc"`, or `"page"`               |
| `when.paths`           | Unrestricted             | Exact site-relative paths                             |
| `when.prefixes`        | Unrestricted             | Paths and their descendants, at segment boundaries    |
| `when.excludePaths`    | None                     | Excluded exact paths                                  |
| `when.excludePrefixes` | None                     | Excluded paths and descendants                        |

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

Dismissal is opt-in. `dismissalStorage` is per rule and defaults to `"local"`;
choose `"session"` to forget dismissal when the tab's session ends. Dismissal is
stored under a plugin-specific key derived from the banner ID and shared across
locales that use the same ID and storage choice. Give a new announcement a new
ID to show it again.
`dismissLabel` supplies the close button's accessible name; configure it in each
locale's banner rules to localize it. Dismissible banners are server-rendered
hidden with their layout space retained until hydration reads the selected
storage and finishes positioning them, preventing a previously dismissed
announcement from flashing on initial load. Non-dismissible banners remain
visible immediately. If storage is unavailable, the plugin warns and still hides
the banner in memory when the visitor dismisses it, but cannot persist that
dismissal. This storage is independent of VitePress's appearance preference.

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
  dismissible: true
  dismissalStorage: session
  dismissLabel: Dismiss announcement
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
Dismissal options can also be overridden per page.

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
icon slot, link, and optional close button remain outside it. Native live regions
announce changes, but assistive technology may not announce content already
present on page load. Test important announcements with the assistive
technologies your site supports.

## Positions

- `page-top`: fixed at the top of the viewport, adjusting VitePress's layout-top offset.
- `page-bottom`: fixed at the bottom of the viewport, reserving room below the page.
- `nav-top`: inside the navigation, directly above the navbar, without shifting the desktop sidebar logo or items.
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
Navbar-positioned wrappers follow the navbar's background and backdrop across
responsive, home, scroll, and menu states. A `nav-bottom` banner moves the main
navbar divider to its bottom edge while preserving the sidebar divider. Other
wrappers use `--vp-nav-home-bg-color` on home layouts and `--vp-nav-bg-color`
on other layouts.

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

## Contributing

Contributions are welcome, this package leverages [vite+](https://viteplus.dev/),
you'll need the binary installed to build and test. Use Node.js 22.22.1 or later
in the 22.x line, or 24.11.0 or later, for Vite+ hooks and native TypeScript config loading.

```sh
vp install
vpr ready
```

- `vpr ready` runs the build, then check and unit tests, then browser tests for pre-release validation.
- `vpr check` and `vpr test` build the package before running their checks.
- `vpr check` runs formatting, linting, and type checking.
- `vpr lint:cssdoc` checks CSS and cssdoc comments with ESLint.
- `vp test` and `vpr test:browser` run vitest and playwright tests on the banner.
- `vpr docs:dev` builds the package and starts the documentation and live playground. `vp run dev:site` remains available with the same behavior.
- `vp run dev:fixture` starts the browser-test fixture for manual plugin testing.
- `vp run docs:build` builds the package, type-checks Vue components, and produces the static site in `docs/.vitepress/dist`. `vp run docs:preview` serves that build.
- `vp run dev` watches the package build; run it alongside the site to develop plugin changes.
- The Vite+ `commit-msg` hook checks commit messages against Conventional Commits,
  for example `feat: add banner` or `fix(icon): handle paths`.

### Documentation deployment

The site uses VitePress 2.0.0-alpha.21 and this repository's built package, rather
than a separately installed npm release. Its Pantoken VitePress theme uses `honey`.

GitHub Pages is configured for GitHub Actions. The documentation workflow builds
pull requests without deploying; pushes to `main` and manual runs build and
deploy `docs/.vitepress/dist`. The `/vitepress-plugin-banner/` base supports the
project URL, which inherits the account's `iywahl.com` Pages domain. A first
deployment requires these changes to be pushed to GitHub.
