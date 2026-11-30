// SPDX-License-Identifier: GPL-2.0-only
// 100 SVG units = 1 inch. Trim, bleed and safety are deliberately different.
export const CARD = Object.freeze({ width: 600, height: 400, bleed: 12.5, safe: 25, dpi: 300 });
export const LIMITS = Object.freeze({ fileBytes: 10 * 1024 * 1024, pixels: 12_000_000, pageCount: 64, projectBytes: 16 * 1024 * 1024, text: 900 });
export const TEMPLATES = Object.freeze([
  { id: 'desert', name: 'Desert dispatch', category: 'Landscape', ink: '#fff5de', accent: '#b75232', caption: 'A slower kind of hello.', location: 'SOMEWHERE WARM · SOMEONE MISSED' },
  { id: 'alpine', name: 'Alpine air', category: 'Landscape', ink: '#fff5de', accent: '#30564b', caption: 'A little closer to the sky.', location: 'FROM THE HIGH COUNTRY' },
  { id: 'coast', name: 'Coastal notes', category: 'Landscape', ink: '#fffaf0', accent: '#225c71', caption: 'Wish you were here.', location: 'SALT AIR & SLOW DAYS' },
  { id: 'night', name: 'After hours', category: 'Landscape', ink: '#ffe7b2', accent: '#263d50', caption: 'Under the same sky.', location: 'A LETTER ACROSS THE MILES' },
  { id: 'botanical', name: 'Botanical letter', category: 'Illustrated', ink: '#274d3a', accent: '#577b57', caption: 'A note, just for you.', location: 'GROWN WITH A LITTLE CARE' },
  { id: 'airmail', name: 'Par avion', category: 'Classic', ink: '#214557', accent: '#b45136', caption: 'From here, with love.', location: 'CORRESPONDENCE / SLOW POST' },
  { id: 'contour', name: 'Contour study', category: 'Illustrated', ink: '#284b3c', accent: '#64816a', caption: 'Take the scenic route.', location: 'ILLUSTRATIVE CONTOURS · NOT A MAP' },
  { id: 'sunprint', name: 'Sunday sun', category: 'Illustrated', ink: '#813a25', accent: '#cd642f', caption: 'Sending a little sunshine.', location: 'A SMALL PIECE OF A GOOD DAY' },
  { id: 'type', name: 'Post script', category: 'Classic', ink: '#efe5ce', accent: '#314f42', caption: 'Something worth keeping.', location: 'PAPER IS A PLACE TO PAUSE' },
  { id: 'blank', name: 'An open canvas', category: 'Classic', ink: '#344b40', accent: '#b75232', caption: 'Make it yours.', location: 'YOUR IMAGE. YOUR WORDS.' },
]);
export const STATES = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY AS GU MP PR VI AA AE AP'.split(' '));
export function escapeXml(value = '') { return String(value).replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]); }
const text = (value, max) => typeof value === 'string' && value.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value);
const finite = (n, lo, hi) => typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi;
export function createProject(template = 'desert') {
  const t = TEMPLATES.find(t => t.id === template) ?? TEMPLATES[0];
  return { schema: 'postcard-forge/1', template: t.id, caption: t.caption, location: t.location, color: t.ink, size: 33, captionX: 32, captionY: 313, image: null, imageName: '', imageSource: '', message: 'A little something from where I am.\n\nThinking of you,\nand wishing you a good day.', recipient: '', street: '', unit: '', city: '', state: '', zip: '', sender: '', stamp: true };
}
export function validateProject(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.schema !== 'postcard-forge/1') throw new Error('Not a Postcard Forge project.');
  const keys = new Set(Object.keys(createProject()));
  if (Object.keys(input).some(key => !keys.has(key)) || Object.keys(input).length !== keys.size) throw new Error('Unexpected or missing project fields.');
  const value = structuredClone(input);
  if (!TEMPLATES.some(t => t.id === value.template) || !/^#[a-f0-9]{6}$/iu.test(value.color) || !finite(value.size, 16, 52) || !finite(value.captionX, 25, 220) || !finite(value.captionY, 80, 340) || typeof value.stamp !== 'boolean') throw new Error('Invalid template, color or caption position.');
  for (const [key, max] of Object.entries({ caption: 76, location: 90, message: 900, imageName: 160, imageSource: 400, recipient: 40, street: 40, unit: 40, city: 28, state: 2, zip: 10, sender: 180 })) if (!text(value[key], max)) throw new Error('Invalid or oversized ' + key + '.');
  if (value.image !== null && (typeof value.image !== 'string' || value.image.length > LIMITS.projectBytes || !/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/u.test(value.image))) throw new Error('Art must be an embedded PNG or JPEG, never an external URL or active SVG.');
  return value;
}
export function addressCheck(p) {
  const missing = ['recipient', 'street', 'city', 'state', 'zip'].filter(k => !String(p[k] ?? '').trim());
  if (missing.length) return { valid: false, title: 'Address incomplete', detail: 'Add ' + missing.join(', ') + '. Nothing has been sent to a carrier.' };
  if (!STATES.has(String(p.state).toUpperCase()) || !/^\d{5}(?:-\d{4})?$/u.test(p.zip)) return { valid: false, title: 'Check state / ZIP format', detail: 'Use a two-letter US state or territory and a five-digit ZIP (optional +4).' };
  return { valid: true, title: 'Format checked · not USPS verified', detail: 'A correctly formatted address is not proof of deliverability. No carrier API or address database was contacted.' };
}
export function retailCard({ length = 6, height = 4, thickness = 0.012 } = {}) {
  const valid = [length, height, thickness].every(Number.isFinite) && length >= 5 && length <= 6 && height >= 3.5 && height <= 4.25 && thickness >= 0.007 && thickness <= 0.016 && length / height >= 1.3 && length / height <= 2.5;
  return { valid, detail: valid ? 'Fits the retail postcard size / thickness window. Paper, flexibility, finish and addressing still need a physical check.' : 'Outside this retail postcard window. Do not apply the postcard rate; ask USPS about the correct class.' };
}
export function eddmCheck({ length = 6, height = 4, thickness = 0.012, weight = 1, quantity = 200 } = {}) {
  const dimensions = [length, height, thickness, weight].every(Number.isFinite) && length >= 5 && length <= 15 && height >= 3.5 && height <= 12 && thickness >= 0.007 && thickness <= 0.75 && (length > 10.5 || height > 6.125 || thickness > 0.25) && weight > 0 && weight <= 3.3;
  const volume = Number.isInteger(quantity) && quantity >= 200 && quantity <= 5000;
  return { valid: dimensions && volume, dimensions, volume, detail: !dimensions ? 'Not a qualifying EDDM Retail flat by this dimensional / weight precheck. A normal 6 × 4 postcard is too small.' : !volume ? 'EDDM Retail generally needs 200–5,000 pieces per day per ZIP. Route-coverage exceptions and preparation require USPS review.' : 'Passes this limited EDDM precheck, not postal certification. Confirm flexibility, uniform thickness, full-route coverage, indicia, bundles and forms with USPS.' };
}
function wrappedLines(value, maxChars, maxLines) {
  const out = [];
  for (const paragraph of String(value).split('\n')) {
    if (!paragraph) { out.push(''); continue; }
    let line = '';
    for (const raw of paragraph.split(/\s+/u)) {
      // Break long tokens as well as words; they must not invade the address half.
      const pieces = raw.match(new RegExp('.{1,' + maxChars + '}', 'gu')) ?? [''];
      for (const word of pieces) {
        if (line && (line + ' ' + word).length > maxChars) { out.push(line); line = ''; }
        line = line ? line + ' ' + word : word;
      }
    }
    out.push(line);
  }
  return out.slice(0, maxLines);
}
export function messageLines(message) { return wrappedLines(message, 31, 12); }
export function messageOverflows(message) {
  return wrappedLines(message, 31, 1000).length > 12;
}
export function senderOverflows(project) {
  return wrappedLines(project.sender, project.stamp ? 33 : 45, 1000).length > 3;
}
export function artwork(id) {
  const base = '<rect x="-12.5" y="-12.5" width="625" height="425"';
  if (id === 'desert') return `${base} fill="#e8b786"/><circle cx="416" cy="111" r="67" fill="#fff1bf"/><path d="M-13 230Q90 146 206 212T613 183V413H-13Z" fill="#cb794d"/><path d="M-13 299Q116 200 247 276T613 218V413H-13Z" fill="#a64b32"/><path d="M-13 351Q140 286 295 340T613 312V413H-13Z" fill="#773d31"/><g stroke="#653b2e" stroke-width="13" stroke-linecap="round" fill="none"><path d="M526 297V190M526 239h-22v-28M526 259h24v-35"/><path d="M86 270v-65M86 240H69v-17"/></g>`;
  if (id === 'alpine') return `${base} fill="#bfd1bd"/><circle cx="460" cy="95" r="55" fill="#eee1aa"/><path d="M-13 280 181 57 381 289 458 150 613 280V413H-13Z" fill="#728e7d"/><path d="m132 114 49-57 65 76-64-24-18 21Z" fill="#ece8d5"/><path d="M-13 331 111 191 289 374 407 246 613 350V413H-13Z" fill="#315c50"/><path d="M-13 375Q161 314 303 364T613 331V413H-13Z" fill="#23443c"/>`;
  if (id === 'coast') return `${base} fill="#bfd3d3"/><circle cx="446" cy="93" r="49" fill="#f2dfb1"/><path d="M-13 174Q94 151 197 177T409 169T613 183V413H-13Z" fill="#6a9b9d"/><path d="M-13 218Q102 183 213 221T423 208T613 224V413H-13Z" fill="#3d7d8a"/><path d="M-13 266Q131 230 255 262T479 250T613 265V413H-13Z" fill="#245f75"/><path d="M-13 374Q105 348 197 383T396 364T613 389V413H-13Z" fill="#dfc89f"/><path d="M25 245Q104 223 171 244M322 302q103-33 203-3" fill="none" stroke="#aecac4" stroke-width="2"/>`;
  if (id === 'night') return `${base} fill="#213747"/><circle cx="440" cy="100" r="49" fill="#e4d5a8"/><circle cx="459" cy="82" r="47" fill="#213747"/><g fill="#eee0bb">${[[45,66],[182,98],[315,40],[512,168],[74,181],[275,134],[551,58],[379,182]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="2"/>`).join('')}</g><path d="M-13 260 114 141 259 304 420 204 613 295V413H-13Z" fill="#36505a"/><path d="M-13 329 148 260 345 350 515 243 613 331V413H-13Z" fill="#162c37"/>`;
  if (id === 'botanical') return `${base} fill="#efe5cc"/><g fill="none" stroke="#80936a" stroke-width="3"><path d="M490 414Q384 240 526 49M18 413Q122 265 50 62"/></g><g fill="#779066">${Array.from({length:7},(_,i) => `<ellipse cx="${493-i*5}" cy="${72+i*43}" rx="15" ry="40" transform="rotate(${i%2?55:-35} ${493-i*5} ${72+i*43})"/>`).join('')}${[60,120,180,240].map(y=>`<ellipse cx="61" cy="${y}" rx="12" ry="30" transform="rotate(-40 61 ${y})"/>`).join('')}</g><circle cx="349" cy="98" r="34" fill="#c86d4a"/>`;
  if (id === 'airmail') return `${base} fill="#f1e8d1"/><g>${Array.from({length:18},(_,i)=>`<path d="M${i*42-25} -13h20l-23 28h-20Z" fill="${i%2?'#31576b':'#ba5944'}"/><path d="M${i*42-25} 385h20l-23 28h-20Z" fill="${i%2?'#31576b':'#ba5944'}"/>`).join('')}</g><circle cx="470" cy="99" r="43" fill="none" stroke="#c5bda9" stroke-width="2"/><path d="m450 100 37-17-11 31-9-11-17-3m17 3 20-20" stroke="#31576b" stroke-width="2" fill="none"/><text x="38" y="82" font-family="monospace" font-size="13" fill="#31576b" letter-spacing="3">PAR AVION / VIA AIR MAIL</text>`;
  if (id === 'contour') return `${base} fill="#d8dfc7"/><g fill="none" stroke="#8ca087" stroke-width="1.5">${Array.from({length:16},(_,i)=>`<ellipse cx="380" cy="95" rx="${40+i*24}" ry="${25+i*19}" transform="rotate(-27 380 95)"/>`).join('')}</g><rect x="22" y="230" width="556" height="130" fill="#d8dfc7" fill-opacity=".87"/>`;
  if (id === 'sunprint') return `${base} fill="#f1d8ac"/><g fill="#ca6c37">${Array.from({length:20},(_,i)=>`<path d="M296 22h8l9 43h-26Z" transform="rotate(${i*18} 300 135)"/>`).join('')}<circle cx="300" cy="135" r="68"/></g><path d="M-13 365q155-55 305 0t321 0v48H-13" fill="#e6bb78"/>`;
  if (id === 'type') return `${base} fill="#314f42"/><text x="30" y="163" fill="#c9b78b" font-family="Georgia,serif" font-size="120" font-style="italic">Post</text><text x="170" y="263" fill="#c9b78b" font-family="Georgia,serif" font-size="120" font-style="italic">script.</text><path d="M33 356h535" stroke="#c9b78b"/>`;
  return `${base} fill="#ece6d6"/><rect x="27" y="27" width="546" height="346" rx="2" fill="none" stroke="#a8b0a0" stroke-width="1"/><path d="m267 154 34-36 32 36m-61 18h56" stroke="#8d9c88" stroke-width="2" fill="none"/>`;
}
export function svgCard(project, { side = 'front', guides = false, bleed = false, preview = false } = {}) {
  const p = validateProject(project), t = TEMPLATES.find(t => t.id === p.template);
  if (!['front', 'back'].includes(side)) throw new Error('Unknown card side.');
  const vb = bleed ? '-12.5 -12.5 625 425' : '0 0 600 400';
  let content;
  if (side === 'front') {
    const art = p.image ? `<image x="-12.5" y="-12.5" width="625" height="425" preserveAspectRatio="xMidYMid slice" href="${escapeXml(p.image)}"/>` : artwork(p.template);
    content = `<g data-layer="art">${art}</g>${p.image?'<rect x="0" y="222" width="600" height="178" fill="#000" fill-opacity=".23"/>':''}<g data-layer="caption"${preview?' data-move="caption" tabindex="0" role="img" aria-label="Caption. Drag to position or use arrow keys."':''}><text x="${p.captionX}" y="${p.captionY}" font-family="Georgia,serif" font-size="${p.size}" fill="${p.color}" textLength="${Math.min(575-p.captionX, p.caption.length*p.size*.5)}" lengthAdjust="spacingAndGlyphs">${escapeXml(p.caption)}</text><text x="${p.captionX}" y="${Math.min(366,p.captionY+34)}" font-family="Arial,sans-serif" font-size="8" letter-spacing="2" fill="${p.color}" textLength="${Math.min(575-p.captionX,p.location.length*5.3)}" lengthAdjust="spacingAndGlyphs">${escapeXml(p.location)}</text></g>`;
  } else {
    const lines = messageLines(p.message);
    const address = [p.recipient,p.street,p.unit,[p.city,p.state.toUpperCase(),p.zip].filter(Boolean).join(' ')].filter(Boolean);
    content = `<rect x="-12.5" y="-12.5" width="625" height="425" fill="#fffdf7"/><path d="M300 36V327" stroke="#c9c5b9" stroke-width=".8"/><text x="30" y="44" font-size="9" letter-spacing="2" font-family="Arial,sans-serif" fill="#667066">A LITTLE NOTE FROM ME TO YOU</text><g data-layer="message" font-family="Georgia,serif" font-size="11" fill="#35483e">${lines.map((l,i)=>`<text x="30" y="${78+i*18}" textLength="${Math.min(240,l.length*5.6)}" lengthAdjust="spacingAndGlyphs">${escapeXml(l)}</text>`).join('')}</g><g data-layer="address" font-family="Arial,sans-serif" font-size="10" fill="#263c30">${address.map((l,i)=>`<text x="326" y="${205+i*20}" textLength="${Math.min(248,l.length*5.3)}" lengthAdjust="spacingAndGlyphs">${escapeXml(l.toUpperCase())}</text>`).join('')}</g><g data-layer="sender" fill="#586556" font-size="8" font-family="Arial,sans-serif">${wrappedLines(p.sender,p.stamp?33:45,3).map((l,i)=>`<text x="326" y="${44+i*12}" textLength="${Math.min(p.stamp?155:248,l.length*4.2)}" lengthAdjust="spacingAndGlyphs">${escapeXml(l)}</text>`).join('')}</g>${p.stamp?'<g data-layer="postage-placeholder"><rect x="493" y="26" width="80" height="92" fill="none" stroke="#afb5a7" stroke-dasharray="3 3"/><text x="533" y="63" text-anchor="middle" fill="#7e8977" font-family="Arial,sans-serif" font-size="8"><tspan x="533">AFFIX VALID</tspan><tspan x="533" dy="13">POSTAGE</tspan><tspan x="533" dy="16" font-size="7">NOT A STAMP</tspan></text></g>':''}<rect data-layer="barcode-clear-zone" x="125" y="337.5" width="475" height="62.5" fill="#fffdf7"/>`;
  }
  const guide = guides ? `<g data-guide="true" fill="none" pointer-events="none"><rect x=".5" y=".5" width="599" height="399" stroke="#ca6d3e" stroke-dasharray="5 4" stroke-width="1"/><rect x="25" y="25" width="550" height="350" stroke="#387e73" stroke-dasharray="3 4" stroke-width=".8"/>${side==='back'?'<rect x="125" y="337.5" width="474.5" height="62" stroke="#ca6d3e" stroke-dasharray="4 4"/><text x="137" y="369" fill="#ca6d3e" stroke="none" font-family="Arial,sans-serif" font-size="8">4¾ × ⅝ in BARCODE CLEAR ZONE · GUIDES DO NOT PRINT</text>':''}</g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${bleed?'6.25':'6'}in" height="${bleed?'4.25':'4'}in" viewBox="${vb}" role="img" aria-label="${escapeXml(t.name+' · '+side)}"><title>${escapeXml(p.caption||t.name)}</title><desc>Original Postcard Forge design. ${side==='back'?'Postage placeholder is not valid postage.':''} 6 by 4 inch trim${bleed?'; 0.125 inch outward bleed':''}.</desc>${content}${guide}</svg>`;
}
export function templatePreview(t) { return svgCard(createProject(t.id)); }
