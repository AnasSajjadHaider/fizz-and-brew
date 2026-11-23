// Beverage Placeholders & Vector Artworks for Fizz & Brew
// Provides aesthetic drink imagery and watermarks for all 8 categories

export interface CategoryArt {
  iconSvg: string;
  watermarkSvg: string;
  defaultPlaceholder: string;
}

// Inline high-quality SVG data URIs for isolated drink illustrations
const svgToUri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

// 1. Hot Coffee (Latte Art in Ceramic Cup)
export const HOT_COFFEE_SVG = svgToUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <ellipse cx="80" cy="125" rx="55" ry="14" fill="#E4E0D7" opacity="0.6"/>
  <ellipse cx="80" cy="85" rx="50" ry="42" fill="#EAE5DC" stroke="#C2B8A8" stroke-width="2"/>
  <path d="M125 70 C145 70 145 100 125 105" fill="none" stroke="#C2B8A8" stroke-width="6" stroke-linecap="round"/>
  <ellipse cx="80" cy="72" rx="42" ry="24" fill="#4A2E18"/>
  <ellipse cx="80" cy="72" rx="38" ry="20" fill="#6F4E37"/>
  <path d="M80 62 C70 65 70 78 80 84 C90 78 90 65 80 62 Z" fill="#FDFBF7"/>
  <path d="M80 60 C80 84 80 86 80 86" stroke="#4A2E18" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="75" cy="70" r="3" fill="#FDFBF7"/>
  <circle cx="85" cy="70" r="3" fill="#FDFBF7"/>
</svg>
`);

// 2. Iced Coffee (Tall Iced Latte Glass with Floating Ice)
export const ICED_COFFEE_SVG = svgToUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <ellipse cx="80" cy="142" rx="35" ry="8" fill="#E4E0D7" opacity="0.6"/>
  <path d="M52 38 L60 135 C60 140 100 140 100 135 L108 38 Z" fill="#FBF9F5" stroke="#D1C7B7" stroke-width="2"/>
  <!-- Coffee Layers -->
  <path d="M58 100 L61 134 C63 138 97 138 99 134 L102 100 Z" fill="#F3E5AB" opacity="0.9"/>
  <path d="M54 58 L58 100 L102 100 L106 58 Z" fill="#5C3A21"/>
  <path d="M52 38 L54 58 L106 58 L108 38 Z" fill="#D4A373"/>
  <!-- Ice Cubes -->
  <rect x="68" y="46" width="16" height="16" rx="3" fill="#FFFFFF" opacity="0.75" transform="rotate(12 68 46)"/>
  <rect x="78" y="68" width="18" height="18" rx="3" fill="#FFFFFF" opacity="0.75" transform="rotate(-15 78 68)"/>
  <!-- Straw -->
  <line x1="90" y1="20" x2="80" y2="135" stroke="#111111" stroke-width="4" stroke-linecap="round"/>
</svg>
`);

// 3. Frappes (Blended Cream with Drizzle & Dome)
export const FRAPPE_SVG = svgToUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <ellipse cx="80" cy="144" rx="38" ry="8" fill="#E4E0D7" opacity="0.6"/>
  <!-- Cup -->
  <path d="M54 55 L62 136 C63 140 97 140 98 136 L106 55 Z" fill="#EFE8DE" stroke="#D1C7B7" stroke-width="2"/>
  <!-- Blended Mocha Fill -->
  <path d="M56 65 L62 135 C63 138 97 138 98 135 L104 65 Z" fill="#7B4E2D"/>
  <!-- Whipped Cream Swirl -->
  <path d="M56 55 C56 35 72 26 80 26 C88 26 104 35 104 55 Z" fill="#FFFBF5"/>
  <path d="M72 40 C75 30 85 30 88 40" stroke="#C59B27" stroke-width="3" stroke-linecap="round"/>
  <!-- Caramel Drizzle -->
  <path d="M64 52 Q80 48 96 54" stroke="#B87333" stroke-width="2.5" stroke-linecap="round"/>
  <!-- Straw -->
  <line x1="92" y1="12" x2="84" y2="70" stroke="#107C41" stroke-width="4.5" stroke-linecap="round"/>
</svg>
`);

// 4. Fizz & Mocktail Sodas (Sparkling Mojito with Lime & Mint)
export const MOCKTAIL_SVG = svgToUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <ellipse cx="80" cy="142" rx="35" ry="8" fill="#E4E0D7" opacity="0.6"/>
  <path d="M56 35 L62 134 C63 138 97 138 98 134 L104 35 Z" fill="#F4F9F4" stroke="#BFD8C4" stroke-width="2"/>
  <path d="M57 52 L62 134 C63 137 97 137 98 134 L103 52 Z" fill="#A7D7C5" opacity="0.7"/>
  <!-- Bubbles -->
  <circle cx="75" cy="115" r="3" fill="#FFFFFF" opacity="0.8"/>
  <circle cx="85" cy="98" r="4" fill="#FFFFFF" opacity="0.8"/>
  <circle cx="72" cy="75" r="2.5" fill="#FFFFFF" opacity="0.8"/>
  <circle cx="88" cy="65" r="3.5" fill="#FFFFFF" opacity="0.8"/>
  <!-- Lime Wheel -->
  <circle cx="62" cy="38" r="14" fill="#C5E86C" stroke="#89B824" stroke-width="2"/>
  <circle cx="62" cy="38" r="11" fill="#E2F699"/>
  <!-- Mint Leaf -->
  <path d="M85 32 C95 24 105 32 98 42 C92 38 88 34 85 32 Z" fill="#388E3C"/>
</svg>
`);

// 5. Gelato & Ice Cream (Crisp Waffle Cone with Scoops)
export const GELATO_SVG = svgToUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <ellipse cx="80" cy="146" rx="25" ry="6" fill="#E4E0D7" opacity="0.6"/>
  <!-- Waffle Cone -->
  <path d="M62 82 L80 142 L98 82 Z" fill="#D4A373" stroke="#B87D4B" stroke-width="2"/>
  <path d="M68 95 L92 95 M72 110 L88 110 M76 125 L84 125" stroke="#9C663B" stroke-width="1.5"/>
  <!-- Scoop 1 (Belgian Dark Chocolate) -->
  <circle cx="74" cy="74" r="22" fill="#4E342E"/>
  <!-- Scoop 2 (Pistachio Cream) -->
  <circle cx="88" cy="70" r="20" fill="#C5E1A5"/>
  <!-- Top Strawberry Scoop -->
  <circle cx="80" cy="50" r="18" fill="#F48FB1"/>
  <!-- Drizzle & Sprinkles -->
  <circle cx="78" cy="45" r="2" fill="#D81B60"/>
  <circle cx="84" cy="48" r="2" fill="#3E2723"/>
</svg>
`);

// 6. Shakes (Lotus / Oreo Gourmet Milkshake)
export const SHAKE_SVG = svgToUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <ellipse cx="80" cy="144" rx="36" ry="8" fill="#E4E0D7" opacity="0.6"/>
  <!-- Shake Glass Jar -->
  <path d="M55 48 L58 136 C59 140 101 140 102 136 L105 48 Z" fill="#F8F4EE" stroke="#D3C9BD" stroke-width="2"/>
  <!-- Cream Shake Body -->
  <path d="M57 60 L59 135 C60 138 100 138 101 135 L103 60 Z" fill="#D7CCC8"/>
  <!-- Lotus Biscoff Crumbles -->
  <ellipse cx="80" cy="60" rx="22" ry="6" fill="#8D6E63"/>
  <!-- Swirled Top -->
  <path d="M60 48 Q80 28 100 48 Z" fill="#FFFFFF"/>
  <circle cx="80" cy="38" r="7" fill="#5D4037"/>
  <!-- Striped Straw -->
  <line x1="88" y1="14" x2="78" y2="72" stroke="#D32F2F" stroke-width="4" stroke-linecap="round"/>
</svg>
`);

// 7. Falooda (Royal Layered Falooda Glass)
export const FALOODA_SVG = svgToUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <ellipse cx="80" cy="145" rx="32" ry="7" fill="#E4E0D7" opacity="0.6"/>
  <!-- Parfait Glass -->
  <path d="M58 35 L66 122 C67 132 93 132 94 122 L102 35 Z" fill="#FCF9F7" stroke="#D9CFC4" stroke-width="2"/>
  <!-- Layer 1: Rose Syrup (Bottom) -->
  <path d="M66 108 L67 122 C68 128 92 128 93 122 L94 108 Z" fill="#E91E63"/>
  <!-- Layer 2: Sev Noodles -->
  <path d="M64 88 L66 108 L94 108 L96 88 Z" fill="#FFF9C4"/>
  <!-- Layer 3: Basil Seeds / Rabri -->
  <path d="M61 62 L64 88 L96 88 L99 62 Z" fill="#FFE082"/>
  <!-- Layer 4: Kulfi / Ice Cream Scoop -->
  <circle cx="80" cy="48" r="18" fill="#FFF8E1" stroke="#FFE082" stroke-width="1.5"/>
  <circle cx="80" cy="35" r="4" fill="#C2185B"/>
</svg>
`);

// 8. Add-ons (Espresso Shot / Syrup)
export const ADDON_SVG = svgToUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <ellipse cx="80" cy="130" rx="34" ry="8" fill="#E4E0D7" opacity="0.6"/>
  <!-- Demitasse Cup -->
  <path d="M60 80 L64 120 C65 125 95 125 96 120 L100 80 Z" fill="#FFFFFF" stroke="#CFC5B8" stroke-width="2"/>
  <path d="M100 88 C110 88 110 108 100 110" fill="none" stroke="#CFC5B8" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="80" cy="84" rx="19" ry="8" fill="#3E2723"/>
  <ellipse cx="80" cy="84" rx="16" ry="6" fill="#8D6E63" opacity="0.8"/>
  <!-- Star Sparkle -->
  <path d="M80 40 L83 50 L93 53 L83 56 L80 66 L77 56 L67 53 L77 50 Z" fill="#E65100"/>
</svg>
`);

// Category Watermark SVGs (Low-opacity line art for Category Hero Cards)
export const WATERMARK_SVGS: Record<string, string> = {
  coffee: `
    <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" class="w-24 h-24">
      <path d="M30 60 C30 90 90 90 90 60 Z" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      <path d="M90 65 C102 65 102 80 90 82" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      <path d="M45 45 C45 35 55 35 55 25" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      <path d="M60 45 C60 35 70 35 70 25" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      <path d="M75 45 C75 35 85 35 85 25" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `,
  tea: `
    <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" class="w-24 h-24">
      <path d="M35 60 C35 88 85 88 85 60 Z" stroke="currentColor" stroke-width="4"/>
      <path d="M85 66 C95 66 95 78 85 80" stroke="currentColor" stroke-width="4"/>
      <path d="M60 25 C75 25 75 45 60 45 C45 45 45 25 60 25 Z" stroke="currentColor" stroke-width="3"/>
    </svg>
  `,
  frappe: `
    <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" class="w-24 h-24">
      <path d="M40 45 L48 100 C48 105 72 105 72 100 L80 45 Z" stroke="currentColor" stroke-width="4"/>
      <path d="M40 45 C40 30 55 25 60 25 C65 25 80 30 80 45 Z" stroke="currentColor" stroke-width="3"/>
      <line x1="72" y1="15" x2="65" y2="50" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
    </svg>
  `,
  fizz: `
    <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" class="w-24 h-24">
      <path d="M42 35 L50 102 C50 106 70 106 70 102 L78 35 Z" stroke="currentColor" stroke-width="4"/>
      <circle cx="56" cy="70" r="3" fill="currentColor"/>
      <circle cx="64" cy="55" r="4" fill="currentColor"/>
      <circle cx="58" cy="85" r="2.5" fill="currentColor"/>
    </svg>
  `,
  icecream: `
    <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" class="w-24 h-24">
      <path d="M45 55 L60 105 L75 55 Z" stroke="currentColor" stroke-width="4"/>
      <circle cx="60" cy="45" r="18" stroke="currentColor" stroke-width="4"/>
    </svg>
  `,
  generic: `
    <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" class="w-24 h-24">
      <circle cx="60" cy="60" r="35" stroke="currentColor" stroke-width="4"/>
      <path d="M60 35 L60 60 L78 70" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
    </svg>
  `,
};

/**
 * Returns the appropriate image for a product.
 * If user uploaded a custom image (`customUrl`), uses it.
 * Otherwise, returns the aesthetic category cutout.
 */
export function getProductImage(productName: string, categoryName: string, customUrl?: string | null): string {
  if (customUrl && customUrl.trim().length > 0) {
    return customUrl;
  }

  const p = (productName || '').toLowerCase();
  const c = (categoryName || '').toLowerCase();

  if (c.includes('falooda') || p.includes('falooda')) return FALOODA_SVG;
  if (c.includes('shake') || p.includes('shake')) return SHAKE_SVG;
  if (c.includes('gelato') || c.includes('ice cream') || p.includes('gelato')) return GELATO_SVG;
  if (c.includes('fizz') || c.includes('mocktail') || c.includes('soda') || p.includes('mojito')) return MOCKTAIL_SVG;
  if (c.includes('frappe') || p.includes('frappe')) return FRAPPE_SVG;
  if (c.includes('iced') || p.includes('cold brew') || p.includes('iced')) return ICED_COFFEE_SVG;
  if (c.includes('add') || p.includes('extra') || p.includes('shot')) return ADDON_SVG;
  
  // Default Hot Coffee
  return HOT_COFFEE_SVG;
}

/**
 * Returns the watermark SVG key for category cards.
 */
export function getCategoryWatermarkKey(categoryName: string): string {
  const c = (categoryName || '').toLowerCase();
  if (c.includes('coffee') || c.includes('hot')) return 'coffee';
  if (c.includes('tea') || c.includes('chai')) return 'tea';
  if (c.includes('frappe') || c.includes('shake')) return 'frappe';
  if (c.includes('fizz') || c.includes('mocktail') || c.includes('soda')) return 'fizz';
  if (c.includes('gelato') || c.includes('ice cream') || c.includes('falooda')) return 'icecream';
  return 'generic';
}

