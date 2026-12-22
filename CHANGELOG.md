# Changelog

Notable changes to this project are documented here.

## 1.1.5

### Changed

- Render banner labels with a neutral `<span>` instead of `<strong>`.

## 1.1.4

### Fixed

- Correct homepage URL in package.json

## 1.1.3

### Added

- Dedicated documentation site with guides, configuration reference, accessibility guidance, and GitHub Pages deployment.
- Interactive banner playground with editable IDs, dismissal controls, copyable configuration, and live CSS customization alongside a syntax-highlighted DOM reference.

### Changed

- Moved detailed usage documentation from the README to the documentation site.
- Added documentation build, preview, and type-checking workflows; the original test fixture is available through `vp run dev:fixture`.

### Fixed

- Vue component module resolution and type checking in the documentation theme.
- Playground action-button states, dismissal handling for edited IDs, and the missing example icon.

## 1.1.2

### Added

- Dev-site guides and sidebar links for all six banner positions.

### Fixed

- Navbar-positioned banners no longer add unwanted spacing above desktop sidebar items.
- `nav-top` banners no longer shift the desktop sidebar logo or its separator.

### Changed

- Updated CSS documentation and refreshed development dependencies.

## 1.1.1

### Changed

- Navbar-positioned banners follow the navbar's responsive background and backdrop states.
- The main navbar divider moves below `nav-bottom` banners, preserving the sidebar divider.

## 1.1.0

### Added

- Optional dismissible banners with per-banner `localStorage` or `sessionStorage` persistence.
- An accessible, localizable close button with RTL-aware placement.
- A no-flash hydration flow: dismissible banners remain hidden until their stored state is checked and their layout placement is ready.
- `vp run dev:site` to build the package and start the VitePress fixture for manual preview and testing.

### Changed

- Updated build and test tasks, migrated CSSDoc to its 1.0 schema, and refreshed toolchain dependencies.

## 1.0.2

### Changed

- Added npm package metadata and refreshed development dependencies.

## 1.0.1

### Added

- CSSDoc documentation and validation for the banner stylesheet.
- Conventional Commit message validation.

### Changed

- Refined banner styles and documentation; improved browser test tooling.

## 1.0.0

### Added

- Initial release of the VitePress 2 default-theme banner plugin, with localized rules, page frontmatter overrides, multiple placements, semantic colors, icons, links, and browser coverage.
