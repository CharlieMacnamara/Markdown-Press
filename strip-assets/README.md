# Strip logo assets

Logos used by `markdowncv build --strips`. Each file is embedded into the
generated HTML/PDF as a base64 data URL, so the output is self-contained.

| File | Brand | Format | Source | Notes |
|---|---|---|---|---|
| `elux.svg` | Elux | SVG | <https://www.eluxtech.com/assets/images/logo_black.svg> | Official wordmark, fill set to pure black for print contrast. |
| `firerose.svg` | Firerose | SVG | <https://www.firerosetech.com/assets/images/logo.svg> | Official white wordmark, fill swapped to black for the white strip. Derived, not an official black file. |
| `bar-liq.png` | Bar Liq | PNG | <https://zeusjuice.uk/wp-content/uploads/2017/06/ZJ-Bar-Liq-Logo-Sqr-WebRes.webp> | Typeset fallback in Arial Black on transparency. The official lockup is white-on-black and could not be cleanly extracted, so this keeps the shelf strip consistent and unbroken. Replace with the brand's vector wordmark for production. |
| `fumot.png` | Fumot | PNG | <https://szfumotvape.com/wp-content/uploads/2023/08/Fumot-Logo.png> | Official monogram + wordmark, converted to solid black and trimmed; transparent background. |
| `higo.png` | Higo | PNG | <https://www.higovape.com/wp-content/uploads/2025/09/logo.png> | Official script wordmark, converted to solid black and trimmed; transparent background. |
| `bar-juice.png` | Bar Juice | PNG | <https://barjuicevape.com/cdn/shop/files/Bar-Juice-Logo-1.png> | Official icon + wordmark lockup, converted to solid black and trimmed; transparent background. |

## Trademark note

These marks identify genuine stock the shop sells. They are used descriptively
on a shelf label, with no alteration beyond trimming/scaling and, where the
table notes it, a black-on-transparent adaptation for the white strip. All six marks are set in solid black for consistent, high-contrast shelf printing. They
remain the property of their owners, and the adaptation is not an official
brand file. For a production run, ask each brand's UK trade contact for the
official vector/POS pack and sign-off.

## Replacing an asset

Drop a file into this folder and point the brand at it in `data-strips.md`:

```markdown
## Elux
logo: elux.svg
```

If the file is missing, the builder falls back to a text wordmark for that
brand, so the sheet still prints. Accepted formats: SVG, PNG, WebP, JPEG.

The filename is matched to the brand slug when `logo:` is omitted, so
`bar-juice.png` also works for `## Bar Juice` without an explicit `logo:` line.
