# Configuration reference

## Site configuration

`themeConfig.banner` accepts `false` or a `BannerConfig`:

| Field      | Default        | Description                                       |
| ---------- | -------------- | ------------------------------------------------- |
| `position` | `"nav-bottom"` | Global banner position                            |
| `role`     | `"status"`     | Global announcement role                          |
| `rules`    | Required       | Ordered `BannerRule[]`; first eligible match wins |

## Rule fields

| Field                  | Default                  | Description                                       |
| ---------------------- | ------------------------ | ------------------------------------------------- |
| `id`                   | Required                 | Unique string within the configured rules         |
| `message`              | Required                 | Plain text, escaped by Vue                        |
| `icon`                 | None                     | VitePress icon name, themeable image, or `false`  |
| `enabled`              | `true`                   | Disable a rule without deleting it                |
| `label`                | None                     | Bold text followed by a colon                     |
| `link`                 | None                     | `{ text: string, href: string, target?: string }` |
| `color`                | `"default"`              | Semantic color                                    |
| `variant`              | `"soft"`                 | `"soft"` or `"solid"`                             |
| `position`             | Global setting           | Per-rule position                                 |
| `role`                 | Global setting           | `"status"`, `"alert"`, or `false`                 |
| `dismissible`          | `false`                  | Close button with remembered dismissal            |
| `dismissalStorage`     | `"local"`                | `"local"` or `"session"` persistence              |
| `dismissLabel`         | `"Dismiss announcement"` | Close button's accessible name                    |
| `when.layouts`         | All standard layouts     | Array of `"home"`, `"doc"`, or `"page"`           |
| `when.paths`           | Unrestricted             | Exact site-relative paths                         |
| `when.prefixes`        | Unrestricted             | Paths and descendants at segment boundaries       |
| `when.excludePaths`    | None                     | Excluded exact paths                              |
| `when.excludePrefixes` | None                     | Excluded paths and descendants                    |

Colors: `default`, `brand`, `note`, `tip`, `important`, `warning`, `caution`,
`success`, `danger`, `information` (alias of `note`), and `vendor` (alias of `important`).

See [rules](./guide/rules.md) for matching, [page overrides](./guide/page-overrides.md)
for precedence, [appearance](./guide/appearance.md) for positions, icons, and CSS,
and [accessibility](./guide/accessibility.md) for announcement roles.

## Layout props and slots

`banner.Layout` accepts:

| Prop          | Description                                                              |
| ------------- | ------------------------------------------------------------------------ |
| `config`      | Override the theme's banner configuration with `BannerConfig` or `false` |
| `layout`      | Map a custom layout to `home`, `doc`, or `page`                          |
| `resolveRule` | Consumer-side callback to adjust or reject a rule before matching        |

`resolveRule(rule, context)` returns a `BannerRule` or `false`. Its read-only
context includes `page`, `theme`, `site`, `locale`, normalized `path`, and `layout`.

Existing default-theme slots are forwarded. The optional `icon` slot receives
`{ banner }`, where `banner` is the resolved announcement.

## TypeScript exports

The package exports `banner` and the types `BannerConfig`, `BannerContext`,
`BannerLink`, `BannerPosition`, `BannerRule`, `BannerThemeConfig`,
`ResolveBannerRule`, and `ResolvedBanner`.
