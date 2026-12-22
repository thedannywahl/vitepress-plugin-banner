# Appearance

## Positions

| Position         | Placement                                                            |
| ---------------- | -------------------------------------------------------------------- |
| `page-top`       | Fixed at the viewport top; adjusts the layout-top offset             |
| `page-bottom`    | Fixed at the viewport bottom; reserves space below the page          |
| `nav-top`        | Above the navbar, without shifting the desktop sidebar logo or items |
| `nav-bottom`     | Below the navbar, respecting the sidebar                             |
| `content-top`    | Before the page's main content                                       |
| `content-bottom` | After the page's main content                                        |

A ResizeObserver tracks height changes from wrapping, translations, consumer
padding, and borders. Offsets and observers are removed when the banner disappears.

Page-edge and content banners use layout slots. Navbar positions and home
content-bottom require a lifecycle-owned host and Vue Teleport after hydration,
because VitePress does not provide those slots. The server renders one banner in
a regular slot, then establishes its final position on mount.

## Colors and variants

Native alert colors are `note`, `tip`, `important`, `warning`, and `caution`.
Additional semantic colors are `default`, `brand`, `success`, and `danger`.
`information` aliases `note`; `vendor` aliases `important`.

`soft` uses `--vp-c-<color>-soft`. `solid` uses `--vp-c-<color>-1` with
`--vp-c-neutral-inverse` text, except `default`, which uses `--vp-c-text-1`.
Default-palette text and links are browser-tested at 4.5:1. Custom palettes should
check their own contrast.

The banner follows VitePress's native `themeConfig.gradedContainers`, including
locale overrides. With the default `false`, warning is yellow and caution is red.
With `true`, warning is orange and caution is yellow; danger stays red.

## Custom CSS

Keep custom palettes in a consumer stylesheet, not arbitrary `color` values:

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

`.VPBanner` wraps `.content` at every position. Content has color, variant, and
position classes; children use `.icon`, `.label`, `.message`, and `.link`.
Navbar wrappers follow the navbar background and backdrop across responsive,
home, scroll, and menu states. `nav-bottom` moves the main navbar divider to its
bottom edge while preserving the sidebar divider.

## Icons

Use a VitePress icon name or image path:

```ts
icon: "simple-icons:github";
icon: "/icons/notice.svg";
```

Named icons use `VPIcon` and are decorative. Additional Iconify collections must
be installed as `@iconify-json/<collection>` in your project.

For theme-aware images, use VitePress's native `DefaultTheme.ThemeableImage`:

```ts
icon: {
  light: "/icons/notice-light.svg",
  dark: "/icons/notice-dark.svg",
  alt: "Release status",
}
```

For one image in both modes, use `{ src: "/icons/notice.svg", alt: "Release status" }`.
Images use `VPImage`, including base handling and native light/dark switching.
Image paths may be relative or HTTP(S); executable/data schemes, protocol-relative
URLs, and unescaped whitespace are not accepted. Omit `alt` or use `""` for
decorative images. Set `icon: false` in frontmatter to disable an inherited icon.

## Announcement roles

See [accessibility](./accessibility.md) for announcement roles and guidance on
making banners accessible.

## Links and plain text

Messages are plain text escaped by Vue, not HTML or Markdown. Links use VitePress's
public `VPLink`, with base-path handling and external-link behavior.

Relative links, HTTP(S), and mailto destinations are accepted. Executable schemes,
protocol-relative links, whitespace/control characters, and backslashes are not;
percent-encode spaces. Set `target: "_blank"` for a new tab; otherwise VitePress's
default behavior applies.
