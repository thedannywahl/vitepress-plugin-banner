# Localization

Use VitePress's native locale configuration rather than a separate translation
registry:

```ts
locales: {
  root: { label: "English", lang: "en" },
  fr: {
    label: "French",
    lang: "fr",
    themeConfig: {
      banner: {
        rules: [
          {
            id: "release-news",
            label: "Annonce",
            message: "Notre nouvelle version est disponible.",
            color: "brand",
            link: { text: "En savoir plus", href: "/fr/releases" },
            dismissible: true,
            dismissLabel: "Fermer cette annonce",
          },
        ],
      },
    },
  },
}
```

VitePress inherits unspecified theme settings. A locale's rules array **replaces**
the inherited array: repeat every rule you want in that locale.
Page frontmatter applies afterward. Locale and route switches update the rendered
banner.

Path filters retain locale prefixes, so use `/fr/guide` for French documentation
even when the site is deployed under a separate base.

Use the same ID across translations to share dismissal state, or distinct IDs to
let visitors dismiss each translation separately.
