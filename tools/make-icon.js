// Sığınak simgesi: sığınak çatısı + kemerli kapı + yapay zekâ kıvılcımı. Ametist paleti.
const { Resvg } = require('@resvg/resvg-js');
const fs = require('fs');
const path = require('path');
const out = process.argv[2];

// Motif 1024'lük tuvalde, merkezde ~560 px (uyarlanabilir simgenin güvenli alanı içinde).
const motif = (ink, door, spark) => `
  <g transform="translate(512 548)">
    <path d="M-250 40 L0 -190 L250 40" fill="none" stroke="${ink}" stroke-width="96"
          stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M-92 230 L-92 110 A92 92 0 0 1 92 110 L92 230 Z" fill="${door}"/>
    <path d="M0 -372 C10 -326 24 -312 70 -302 C24 -292 10 -278 0 -232 C-10 -278 -24 -292 -70 -302 C-24 -312 -10 -326 0 -372 Z"
          fill="${spark}"/>
  </g>`;

const bgDefs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2A1E4D"/>
      <stop offset="1" stop-color="#0E0B1D"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.18" r="0.6">
      <stop offset="0" stop-color="#7B5CE0" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#7B5CE0" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ink" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#E4DEFA"/>
      <stop offset="1" stop-color="#A99BE0"/>
    </linearGradient>
  </defs>`;

const svgs = {
  'icon.png': `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${bgDefs}
    <rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#glow)"/>
    ${motif('url(#ink)', '#FFB547', '#FFFFFF')}</svg>`,
  'android-icon-foreground.png': `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${bgDefs}
    <g transform="translate(512 512) scale(0.78) translate(-512 -512)">${motif('url(#ink)', '#FFB547', '#FFFFFF')}</g></svg>`,
  'android-icon-background.png': `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${bgDefs}
    <rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#glow)"/></svg>`,
  'android-icon-monochrome.png': `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
    <g transform="translate(512 512) scale(0.78) translate(-512 -512)">${motif('#FFFFFF', '#FFFFFF', '#FFFFFF')}</g></svg>`,
  'splash-icon.png': `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${bgDefs}
    ${motif('url(#ink)', '#FFB547', '#FFFFFF')}</svg>`,
};

for (const [name, svg] of Object.entries(svgs)) {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1024 } }).render().asPng();
  fs.writeFileSync(path.join(out, name), png);
  console.log(name, png.length);
}
