# What is VitePress Banner?

VitePress Banner adds configurable announcement banners to the VitePress 2 default
theme. Use it to share release news, maintenance notices, or page-specific
information without repeating the same content across your documentation.

[Get started](./getting-started.md) or [try the playground](../playground.md).

## How it works

Configure an ordered list of banner rules in your VitePress theme settings. On
each page, the first eligible rule supplies the announcement; matching banners
are not stacked. Rules can target paths and layouts, and page frontmatter can
override or disable the selected banner.

The integration wraps the default theme layout and supports its existing slots.
A site without banner configuration does not display a banner.

## What you can do

- [Target pages with rules](./rules.md) and make [page-specific overrides](./page-overrides.md).
- [Localize announcements](./localization.md) using VitePress locales.
- [Choose positions, colors, and icons](./appearance.md) to fit your site.
- [Configure accessible announcements](./accessibility.md), including roles and dismissal labels.

See the [configuration reference](../reference.md) for all available fields.
