---
name: Lumina Energy Management
colors:
  surface: '#f7f9fc'
  surface-dim: '#d8dadd'
  surface-bright: '#f7f9fc'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f7'
  surface-container: '#eceef1'
  surface-container-high: '#e6e8eb'
  surface-container-highest: '#e0e3e6'
  on-surface: '#191c1e'
  on-surface-variant: '#414753'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f4'
  outline: '#727785'
  outline-variant: '#c1c6d6'
  surface-tint: '#005cbc'
  primary: '#0057b3'
  on-primary: '#ffffff'
  primary-container: '#0f6fde'
  on-primary-container: '#f7f7ff'
  inverse-primary: '#abc7ff'
  secondary: '#475d92'
  on-secondary: '#ffffff'
  secondary-container: '#adc3ff'
  on-secondary-container: '#394f84'
  tertiary: '#973e00'
  on-tertiary: '#ffffff'
  tertiary-container: '#be5000'
  on-tertiary-container: '#fff6f3'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d7e2ff'
  primary-fixed-dim: '#abc7ff'
  on-primary-fixed: '#001b3f'
  on-primary-fixed-variant: '#004590'
  secondary-fixed: '#dae2ff'
  secondary-fixed-dim: '#b1c5ff'
  on-secondary-fixed: '#001947'
  on-secondary-fixed-variant: '#2f4579'
  tertiary-fixed: '#ffdbcb'
  tertiary-fixed-dim: '#ffb692'
  on-tertiary-fixed: '#341100'
  on-tertiary-fixed-variant: '#793000'
  background: '#f7f9fc'
  on-background: '#191c1e'
  surface-variant: '#e0e3e6'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.05em
  code-md:
    fontFamily: monospace
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 48px
  container-max: 1440px
  gutter: 24px
---

## Brand & Style
The brand personality is authoritative, analytical, and forward-thinking. Designed for an Energy & Carbon Management Center, the visual language must convey reliability and environmental stewardship through a high-precision, enterprise-grade interface. 

The design style is **Corporate Modern** with a focus on data density and clarity. It utilizes a structured layout, purposeful whitespace, and a high-contrast palette to ensure complex carbon metrics are legible and actionable. The aesthetic is "Technical-Clean"—avoiding unnecessary flourish in favor of functional excellence and a robust, trustworthy feel.

## Colors
The palette is rooted in "Energy Blue" to represent technology and efficiency. 

- **Primary & Secondary:** The core brand colors. Secondary (#0A2558) is used for deep backgrounds, navigation sidebars, or header gradients to establish a sense of grounding and depth.
- **Surface:** A neutral Light Gray (#F5F7FA) serves as the primary canvas color, reducing eye strain during long-term monitoring.
- **Typography:** Headlines utilize "Deep Slate" for maximum contrast, while body text uses a "Medium Gray" to maintain hierarchy without being overwhelming.
- **Functional Colors:** High-visibility green, amber, and red are reserved strictly for status indicators and carbon target thresholds.

## Typography
Inter is selected for its exceptional legibility in data-heavy environments. The hierarchy is strictly enforced:
- **Headlines:** Bold and tight-tracked for an industrial, precise feel.
- **Numerical Data:** For carbon metrics and energy readings, use `body-md` or `body-lg` with tabular lining figures if available to ensure column alignment in tables.
- **Labels:** Uppercase labels with slight letter spacing are used for small category tags and table headers to distinguish them from interactive content.

## Layout & Spacing
This design system utilizes a **Fixed Grid** on desktop (12 columns, 1440px max width) and a **Fluid Grid** on mobile devices. 

- **The 4px Scale:** All spacing must be a multiple of 4px. Use 16px (md) for standard padding and 24px (lg) for larger section separation.
- **Data Density:** In complex monitoring dashboards, padding can be reduced to 8px (sm) within data tables to maximize information visible "above the fold."
- **Sidebars:** Navigation sidebars are fixed at 280px to accommodate professional enterprise menu structures.

## Elevation & Depth
To maintain a professional and "flat-plus" aesthetic, depth is communicated through **Tonal Layers** and **Low-Contrast Outlines** rather than heavy shadows.

- **Level 0 (Surface):** Neutral Gray background.
- **Level 1 (Cards/Containers):** Pure white background with a 1px border in a slightly darker gray (#E2E8F0). No shadow.
- **Level 2 (Interaction):** Subtle, highly diffused ambient shadow (0px 4px 12px rgba(0, 0, 0, 0.05)) is used only for active dropdowns, modals, or hovering over interactive cards.
- **Sectioning:** Use secondary color (#0A2558) backgrounds for global navigation to create a clear structural "anchor" for the UI.

## Shapes
A "Rounded" strategy is applied to soften the industrial nature of the data without appearing playful.
- **Standard UI Elements:** Buttons, inputs, and small cards use a **0.5rem (8px)** radius.
- **Large Containers:** Dashboard widgets and main content areas use a **1rem (16px)** radius to create clear visual containment.
- **Icons:** Should follow a geometric, 2px stroke weight with consistent corner rounding to match the UI components.

## Components
- **Buttons:** Primary buttons use the Energy Blue (#0F6FDE) with white text. Secondary buttons use a ghost style with a 1px Energy Blue border. All buttons have a minimum height of 40px for accessibility.
- **Data Cards:** White background, 1px border, 16px padding. These are the workhorses of the system, housing charts and KPIs.
- **Input Fields:** Use a 1px border (#CBD5E0) and 8px roundedness. Active states should use a 2px Energy Blue focus ring with 0% offset.
- **Chips/Badges:** Small, 4px rounded components used for status (e.g., "On Track", "Over Budget"). Use low-saturation background tints of the status colors with high-saturation text.
- **Progress Bars:** Thin, 8px height bars with rounded caps. Use a neutral gray track and Energy Blue for the fill, transitioning to Status Red if targets are exceeded.
- **Tabs:** Underline style for top-level navigation within modules; pill-style for secondary sub-filters.