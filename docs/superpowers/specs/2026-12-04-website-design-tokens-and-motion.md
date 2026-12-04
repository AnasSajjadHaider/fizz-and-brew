# Fizz & Brew Website — Design System Tokens & Motion Reference

Extracted from the user's Framer template, Design System screenshots, Figma link, and `CoffeeMotion.tsx`.

## 1. Reference URLs
- **Remixed Framer Site:** https://resilient-enthusiasm-529685.framer.app/
- **Original Framer Template:** https://coffee-gr8r.framer.website/
- **Figma File:** https://www.figma.com/design/qXjCmAHAonbz9vrTWCaTk3/Coffee---Cafe-Shop-%E2%80%93-Restaurant---Food-Website-Template--Figma---Framer---Community-?node-id=1-2&t=YmEXcl8cBheAhJEk-1

## 2. Pages (Confirmed Scope)
- **Include:** `Home` (`/`), `/about`, `/menu`, `/contact`, `/checkout`, `/track/[orderNumber]`, `/legal`, `/404`
- **Exclude (v1):** `/blog`, `/branch`

## 3. Colors
| Token | Hex | RGB | Usage |
| :--- | :--- | :--- | :--- |
| Primary Color | `#F5BD03` | `245, 189, 3` | Main Button, CTA, Submit (the only accent) |
| Text Color (on Dark) | `#FEEBB4` | `254, 235, 180` | Hero title, dark-section headings, nav links, button hover fill |
| Dark Brown | `#46291D` | `70, 41, 29` | Navbar, dark sections, footer, default headings & body on light |
| Deep Earthy Brown | `#381D12` | `56, 29, 18` | Choose Card surface (a step darker than Dark Brown) |
| Warm White | `#F8F5F1` | `248, 245, 241` | Card & FAQ surfaces |
| White | `#FFFFFF` | `255, 255, 255` | Light page/section background |
| Hairline | `#E4DFDD` | — | `1px solid` border on light cards, FAQ, etc. |

## 4. Typography (Google Fonts)
- **Headings (`H1`, `H3`):** `Boldonse` (Regular 400) — uppercase/display headings
- **Titles, Labels, Buttons, Nav (`H5`, `Body 20/16/18 Bayon`):** `Bayon` (Regular 400)
- **Paragraphs (`Body 18`):** `Cabin Condensed` (Regular 400)

## 5. Layout, Breakpoints, Corners & Depth
- **Breakpoints:**
  - Desktop: `1440px` and up (section padding `100px` top/bottom, `30px` sides)
  - Tablet: `810px – 1439px` (section padding `80px` top/bottom, `30px` sides)
  - Phone: `< 810px` (section padding `60px` top/bottom, `20px` sides)
- **Column Widths:** `1280px` (content column), `960px` (text/image blocks), `820px` (FAQ list), `580px` (section heading blocks)
- **Spacing Scale:** `8, 10, 16, 24, 32, 40, 48, 56, 64 px`
- **Corners & Depth:**
  - Cards, images, Choose Cards: `16px`
  - Pill buttons (Main, Submit, CTA): `100px`
  - FAQ rows: `8px`
  - **No Drop Shadows:** Depth comes from Warm White (`#F8F5F1`) surfaces and `1px solid #E4DFDD` hairlines.

## 6. Motion Specifications
- **Section Headings:** Per letter · fade + `10px` rise + `10px` blur · spring `0.4s` · `0.05s` stagger (scroll-triggered, plays once)
- **Hero Title:** Per word · fade + `10px` rise + `10px` blur · spring `400/100` · `0.6s` delay (on page load)
- **Block Reveal:** Fade + `24 / 32 / 40px` rise · spring `150/40/1` · `0–0.5s` delays in `0.1s` steps (threshold `50%`)
- **Button Hover:** Fill Primary Color → Text Color · spring `0.4s`
- **Card Hover:** Image opacity `1 → 0.8` · spring `150/40/1`
- **Nav Link Hover:** `1px` Text Color underline grows `0 → 100%` · linear `0.6s`
- **FAQ:** Answer opens/closes · `cubic-bezier(0.44, 0, 0.56, 1)` · `0.4s`
- **Smooth Scroll:** Active on every page
- **Custom Motion Layer (`CoffeeMotion`):** Port `photoReveal`, `pillReveal`, `photoSettle`, `heroCups`, `textScrub`, `cupHover`, and `cupFrame` (pure DOM/WAAPI + IntersectionObserver + rAF; respects `prefers-reduced-motion` and removes Framer `RenderTarget` check).
- **Hero Ribbon Ticker (`HeroRibbonTicker`):** Live SVG curved drink ticker (`viewBox="-3000 0 8880 925"`, `preserveAspectRatio="xMidYMid slice"`, `bandColor: "#3D180A"`, `textColor: "#FFE7AD"`, `fontSize: 71`, `letterSpacing: 1.2`, `thickness: 135`, `baselineShift: 25`, `speed: 70`, `direction: "right"`). Ported by removing Framer's `addPropertyControls` / `RenderTarget` and keeping the exact SVG `PATH` + `requestAnimationFrame` `startOffset` loop.
  - Exact SVG `PATH`: `M-1105.7 1623.1 L16.0 966.0 C32.0 956.6 72.0 934.7 112.0 909.7 C152.0 884.7 216.0 843.2 256.0 816.0 C296.0 788.8 320.0 767.1 352.0 746.6 C384.0 726.1 416.0 709.3 448.0 693.2 C480.0 677.1 512.0 662.4 544.0 649.8 C576.0 637.1 608.0 626.1 640.0 617.1 C672.0 608.2 704.0 601.0 736.0 595.8 C768.0 590.6 800.0 587.3 832.0 586.0 C864.0 584.8 896.0 585.6 928.0 588.3 C960.0 591.1 992.0 596.0 1024.0 602.6 C1056.0 609.1 1088.0 617.8 1120.0 627.7 C1152.0 637.5 1184.0 649.4 1216.0 661.6 C1248.0 673.8 1280.0 687.5 1312.0 700.9 C1344.0 714.3 1376.0 728.7 1408.0 741.9 C1440.0 755.1 1472.0 768.5 1504.0 780.1 C1536.0 791.8 1568.0 802.7 1600.0 811.8 C1632.0 820.9 1664.0 828.7 1696.0 834.5 C1728.0 840.3 1760.0 844.3 1792.0 846.6 C1824.0 848.8 1856.0 849.2 1888.0 847.9 C1920.0 846.7 1952.0 843.5 1984.0 839.1 C2016.0 834.6 2048.0 828.5 2080.0 821.2 C2112.0 814.0 2144.0 805.3 2176.0 795.6 C2208.0 785.8 2240.0 774.7 2272.0 762.6 C2304.0 750.6 2336.0 737.3 2368.0 723.1 C2400.0 708.9 2432.0 693.6 2464.0 677.5 C2496.0 661.3 2528.0 644.2 2560.0 626.2 C2592.0 608.2 2624.0 589.1 2656.0 569.4 C2688.0 549.7 2720.0 524.8 2752.0 508.1 C2784.0 491.4 2832.0 475.6 2848.0 469.0 L4052.2 -20.7`

