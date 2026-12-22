// The picture hidden under the Voyage's 3x3 tiles (original drawing, as SVG): Rio's bay with its
// rounded peaks, a beach, and the sneaky Cobra Baddy coiled by a bush with the coral necklace.
export const TREASURE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<defs>
<linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc8ff"/><stop offset="1" stop-color="#dff3ff"/></linearGradient>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5bbcef"/><stop offset="1" stop-color="#1f7fc8"/></linearGradient>
</defs>
<rect width="300" height="130" fill="url(#k)"/>
<circle cx="60" cy="40" r="20" fill="#ffd54a"/>
<path d="M0 130 C30 100 90 105 135 130Z" fill="#a9c9a0"/>
<path d="M150 130 C165 40 205 35 216 130Z" fill="#6f9e7a"/>
<path d="M204 130 C216 70 258 66 276 130Z" fill="#88b08f"/>
<rect y="130" width="300" height="170" fill="url(#s)"/>
<path d="M30 175 q10-7 20 0 q10-7 20 0 M60 230 q10-7 20 0 q10-7 20 0 M20 270 q10-7 20 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
<path d="M120 300 Q150 185 300 168 L300 300Z" fill="#f3dc9b"/>
<g fill="#3fae4c"><circle cx="275" cy="190" r="26"/><circle cx="252" cy="200" r="20"/><circle cx="292" cy="210" r="22"/></g>
<g stroke-linecap="round" fill="none">
<ellipse cx="200" cy="250" rx="40" ry="12" stroke="#2a7333" stroke-width="15"/>
<ellipse cx="200" cy="250" rx="40" ry="12" stroke="#3f9e48" stroke-width="11"/>
<path d="M222 244 Q226 215 210 200" stroke="#3f9e48" stroke-width="11"/>
</g>
<ellipse cx="208" cy="190" rx="20" ry="22" fill="#3f9e48"/><ellipse cx="208" cy="194" rx="9" ry="14" fill="#f2d36b"/>
<ellipse cx="208" cy="183" rx="11" ry="9" fill="#2a7333"/>
<rect x="198" y="178" width="8" height="3" fill="#17242c"/><rect x="210" y="178" width="8" height="3" fill="#17242c"/>
<g fill="#ff6f61"><circle cx="190" cy="212" r="4"/><circle cx="196" cy="218" r="4"/><circle cx="204" cy="221" r="4"/><circle cx="212" cy="221" r="4"/><circle cx="220" cy="218" r="4"/><circle cx="226" cy="212" r="4"/></g>
<path d="M208 218 c10 4 10 16 0 20 c-10-4-10-16 0-20Z" fill="#f4c430"/><ellipse cx="208" cy="228" rx="4" ry="6" fill="#ff6f61"/>
<text x="240" y="170" font-size="22" fill="#ff5c8a">♥</text>
<g fill="#fff"><path d="M228 226 l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/></g>
</svg>`;
export const TREASURE_URL = 'data:image/svg+xml;utf8,' + encodeURIComponent(TREASURE_SVG);
