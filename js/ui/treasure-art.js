// The Treasure Island picture hidden under the Voyage's 3x3 tiles (original drawing, as SVG).
export const TREASURE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<defs>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fdcff"/><stop offset=".45" stop-color="#4ab8ef"/><stop offset="1" stop-color="#1f7fc8"/></linearGradient>
<radialGradient id="i" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#ffeaa8"/><stop offset="1" stop-color="#f0c65c"/></radialGradient>
<radialGradient id="g" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#8be07a"/><stop offset="1" stop-color="#3f9e48"/></radialGradient>
</defs>
<rect width="300" height="300" fill="url(#s)"/>
<circle cx="250" cy="50" r="26" fill="#ffd54a"/>
<path d="M20 70 q15-10 30 0 q15-10 30 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>
<path d="M30 250 q12-8 24 0 q12-8 24 0 M200 268 q12-8 24 0 q12-8 24 0 M230 150 q10-7 20 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>
<ellipse cx="150" cy="200" rx="128" ry="62" fill="#bff0ff" opacity=".7"/>
<path d="M40 205 C45 150 110 135 160 140 C215 142 262 165 260 200 C258 238 200 250 150 248 C95 247 36 240 40 205Z" fill="url(#i)"/>
<path d="M75 195 C80 165 120 152 160 155 C200 158 230 175 228 195 C210 205 180 200 150 204 C115 208 90 205 75 195Z" fill="url(#g)"/>
<path d="M96 196 C95 150 100 120 112 92" fill="none" stroke="#8c5a2b" stroke-width="9" stroke-linecap="round"/>
<g fill="#2f9e44"><path d="M112 92 q-40-10-60 15 q30-8 60-15Z"/><path d="M112 92 q-25-35-55-30 q30 5 55 30Z"/><path d="M112 92 q10-40 45-42 q-30 15-45 42Z"/><path d="M112 92 q40-12 58 12 q-30-6-58-12Z"/><path d="M112 92 q5 30 -10 50 q0-28 10-50Z"/></g>
<path d="M196 192 C198 160 205 140 214 124" fill="none" stroke="#8c5a2b" stroke-width="7" stroke-linecap="round"/>
<g fill="#3fb24f"><path d="M214 124 q-32-6-46 14 q24-8 46-14Z"/><path d="M214 124 q-15-28-42-26 q24 6 42 26Z"/><path d="M214 124 q12-30 38-28 q-24 10-38 28Z"/><path d="M214 124 q32-2 42 20 q-22-10-42-20Z"/></g>
<g stroke="#d32f2f" stroke-width="9" stroke-linecap="round"><path d="M135 212 l26 22 M161 212 l-26 22"/></g>
<g transform="translate(150 168)"><rect x="-24" y="-6" width="48" height="26" rx="4" fill="#9a5b22"/><path d="M-24 -6 q24-22 48 0Z" fill="#b8702c"/>
<rect x="-24" y="-2" width="48" height="5" fill="#f4c430"/><rect x="-5" y="-4" width="10" height="12" rx="2" fill="#f4c430"/>
<circle cx="-14" cy="-14" r="5" fill="#ffd54a"/><circle cx="4" cy="-17" r="5" fill="#ffe27a"/><circle cx="16" cy="-12" r="4" fill="#ffd54a"/></g>
<g fill="#fff"><path d="M120 150 l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z"/><path d="M182 150 l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/></g>
<path d="M250 208 l0 -52" stroke="#5a3a1a" stroke-width="4"/><path d="M250 158 l30 8 -30 9Z" fill="#17242c"/><circle cx="262" cy="166" r="3" fill="#fff"/>
</svg>`;
export const TREASURE_URL = 'data:image/svg+xml;utf8,' + encodeURIComponent(TREASURE_SVG);
