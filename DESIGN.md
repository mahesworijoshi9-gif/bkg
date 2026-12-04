# Design notes

Baje Khaja Ghar’s internal order workspace. Warm spice-clay primary, toasted cream background, deep brown ink.
Georgia for headings, system sans for dense operational screens. Lucide icons at stroke width 2.

All colour, type, radius and spacing tokens live in `src/app/theme.css`; components use the tokens rather than
hard-coded values. `src/components/ui` holds the shadcn/Radix primitives.

Layout: persistent desktop side rail + compact mobile header. The guest QR page is mobile-first.
Print views (`/print/*`) hide app chrome with the `no-print` class.
