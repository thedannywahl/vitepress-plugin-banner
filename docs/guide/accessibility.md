# Accessibility

## Announcement roles

The default `role: "status"` is a polite live region. Use `role: false` for an
ordinary persistent banner. The playground starts with no role so editing does
not constantly announce text changes.

Reserve `role: "alert"` for urgent, time-sensitive messages: it can interrupt
screen readers. In alert mode, label and message form the alert region; icon,
link, and close button remain outside it.

Assistive technology may not announce content already present on page load.
Test important announcements with the assistive technologies your site supports.

## Dismissal labels

Dismissible banners have a close button with an accessible name. Configure
`dismissLabel` for each locale; the default is "Dismiss announcement". See
[dismissal](./rules.md#dismissal) for storage behavior.

## Color and icons

Default-palette text and links are browser-tested at 4.5:1. Check the contrast
of custom palettes. Named icons are decorative; image icons can provide an `alt`
description or use an empty `alt` when decorative. See [appearance](./appearance.md)
for color and icon configuration.
