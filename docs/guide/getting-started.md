# Getting started

VitePress Banner adds one announcement at a time to the **VitePress 2 default theme**.

## Install

```sh
npm add -D vitepress@latest vitepress-plugin-banner
```

## Register the integration

In `.vitepress/config.ts`, register the Vite plugin so that the banner's theme
imports pass through the server-side build:

```ts
import { defineConfig } from "vitepress";
import { banner, type BannerThemeConfig } from "vitepress-plugin-banner";

export default defineConfig<BannerThemeConfig>({
  vite: { plugins: [banner()] },
  themeConfig: {
    ...
  },
});
```

The banner config is nested in the `themeConfig` object alongside other config options.

## Wrap the default theme

In `.vitepress/theme/index.ts`:

```ts
import { banner } from "vitepress-plugin-banner";
import DefaultTheme from "vitepress/theme";

export default {
  extends: DefaultTheme,
  Layout: banner.Layout,
};
```

The integration wraps the default layout. If you already have a custom layout,
wrap `banner.Layout` in that component; its existing slots are forwarded.

No banner configuration means no banner. Invalid authored configuration throws
an actionable error rather than rendering a partial announcement.
