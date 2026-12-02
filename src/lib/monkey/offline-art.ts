// Original, deliberately simple SVG symbols. No Appditto assets, external
// images, text glyphs or emoji fonts: rare items must be visible offline too.
const banana = (x: number) => `<path d="M${x} 126q-6 17 10 22q-17 9-21-7q-1-9 11-15z" fill="#fde047" stroke="#a16207" stroke-width="2"/>`;
const MISC_ART: Record<string, string> = {
  flamethrower: `<path d="M43 150q-15 14-18-4" fill="none" stroke="#0f172a" stroke-width="3"/>
    <rect x="36" y="140" width="12" height="24" rx="4" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
    <path d="M22 133h32v10H22zM44 143v11h6v-11" fill="#475569" stroke="#0f172a" stroke-width="2"/>
    <path d="M24 135C16 142 8 132 2 127C8 126 9 119 5 114C15 117 21 122 24 135Z" fill="#f97316" stroke="#ea580c" stroke-width="1"/>
    <path d="M23 135C15 137 13 130 10 126C16 126 20 130 23 135Z" fill="#fef08a"/>`,
  whisky: `<path d="M38 123v-10h10v10l6 9v23H32v-23z" fill="#a16207" stroke="#422006" stroke-width="2"/>
    <rect x="37" y="110" width="12" height="6" rx="1" fill="#fbbf24"/><rect x="34" y="135" width="18" height="12" fill="#fef3c7"/>`,
  'boss-necklace': `<path d="M77 114q23 31 46 0" fill="none" stroke="#fbbf24" stroke-width="4"/>
    <circle cx="100" cy="136" r="10" fill="#f59e0b" stroke="#fef08a" stroke-width="2"/>
    <path d="M96 129v14h5q8-3 0-7q7-4 0-7z" fill="none" stroke="#713f12" stroke-width="2"/>`,
  camera: `<path d="M37 137q-6-22 6-27" fill="none" stroke="#1f2937" stroke-width="2"/>
    <rect x="26" y="136" width="34" height="22" rx="4" fill="#334155" stroke="#cbd5e1" stroke-width="2"/>
    <rect x="30" y="132" width="11" height="5" fill="#cbd5e1"/><circle cx="44" cy="147" r="8" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/>
    <circle cx="54" cy="140" r="2" fill="#f8fafc"/>`,
  club: `<path d="M49 151l-7 3-18-31q-6-13 3-16q8-2 11 10z" fill="#a16207" stroke="#451a03" stroke-width="2"/>
    <path d="M26 115l5 3m-1 6l5 3" stroke="#713f12" stroke-width="2"/>`,
  guitar: `<path d="M41 137l-7-27 6-2 7 28" fill="#92400e" stroke="#451a03" stroke-width="2"/>
    <path d="M39 133q-13-8-16 5q-2 7 3 11q-8 14 5 20q15 4 17-10q8-1 9-9q0-13-13-11z" fill="#f59e0b" stroke="#78350f" stroke-width="2"/>
    <circle cx="38" cy="150" r="5" fill="#451a03"/><path d="M36 115l7 42m-9-41l7 42" stroke="#fef3c7" stroke-width="1"/>`,
  microphone: `<path d="M43 136l9 20" stroke="#1e293b" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="40" cy="129" rx="8" ry="11" transform="rotate(-25 40 129)" fill="#cbd5e1" stroke="#334155" stroke-width="2"/>
    <path d="M34 126l10-4m-9 9l11-4" stroke="#475569" stroke-width="2"/>`,
  'banana-hands': banana(48) + banana(159),
  'banana-right': banana(159),
  bowtie: `<path d="M96 121l-15-9v19l15-6m8-4l15-9v19l-15-6" fill="#ef4444" stroke="#991b1b" stroke-width="2"/>
    <circle cx="100" cy="123" r="5" fill="#f87171"/>`,
  'gloves-white': `<path d="M48 149v-8q0-4 3-3v-3q2-4 4 0q3-5 5 0q5-2 5 4v11q-6 8-17-1zM135 149v-10q0-6 5-4q2-5 5 0q2-4 4 0v3q3-1 3 3v8q-10 9-17 0z" fill="#f8fafc" stroke="#64748b" stroke-width="2"/>`,
  'tie-cyan': `<path d="M94 114h12l-3 8 6 25-9 9-9-9 6-25z" fill="#22d3ee" stroke="#0e7490" stroke-width="2"/>`,
  'tie-pink': `<path d="M94 114h12l-3 8 6 25-9 9-9-9 6-25z" fill="#f472b6" stroke="#9d174d" stroke-width="2"/>`,
};

export function miscAccessorySvg(id: string): string {
  if (!Object.prototype.hasOwnProperty.call(MISC_ART, id)) throw new Error('No independent vector symbol for accessory: ' + id);
  return `<g data-offline-accessory="${id}">${MISC_ART[id]}</g>`;
}
