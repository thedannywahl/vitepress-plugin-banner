# Rules

## First eligible match wins

`themeConfig.banner.rules` is an ordered array. The plugin selects the first
eligible rule; it does not stack matching announcements.

```ts
themeConfig: {
  banner: {
    rules: [
      {
        id: "migration",
        message: "These API pages are moving.",
        color: "warning",
        when: {
          layouts: ["doc"],
          prefixes: ["/api"],
          excludePaths: ["/api/stable"],
        },
      },
      {
        id: "general-news",
        message: "Welcome to the documentation.",
        when: { layouts: ["home", "doc"] },
      },
    ],
  },
  ...
}
```

When both `paths` and `prefixes` are supplied, either include match is sufficient.
Exclusions and layout filters must also pass. Prefixes match whole path segments:
`/guide` matches `/guide/install`, but not `/guidelines`. An empty includes array
matches nothing.

Paths omit the deployment `base` but retain locale and version prefixes.
`/guide/`, `/guide/index.md`, and `/guide/index.html` identify the same page.
Matching uses the current URL, including VitePress rewrites. Query strings and
hashes are not filters; do not include an origin.

## Layout behavior

Standard layouts are `home`, `doc`, and `page`. A 404 or `layout: false` never
receives a banner. Unknown custom layouts are not matched unless the consumer
maps them using the layout prop.

`navbar: false` disables navbar positions but leaves page and content positions
available.

## Dismissal

Dismissal is opt-in. Set `dismissible: true` and choose `dismissalStorage`:

- `local` (default): remembers dismissal across visits.
- `session`: remembers dismissal for the tab's session.

Storage is keyed by banner ID, shared across locales using the same ID and storage
choice. Give a new announcement a new ID to show it again. Customize `dismissLabel`
per locale.

Dismissible banners are server-rendered hidden with their space retained until
hydration reads storage and finishes positioning, preventing a dismissed message
from flashing. Non-dismissible banners are visible immediately.

If storage is unavailable, the plugin warns and dismissal still works in memory,
but it cannot persist. This storage is independent of VitePress's appearance
preference.
