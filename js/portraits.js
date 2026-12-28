/* =========================================================================
   portraits.js — Painterly Storybook SVG Character Portraits, Outfits,
   Illuminated Islamic Book Covers & Crescent Lantern Emblem
   ========================================================================= */

window.HERO_OUTFITS = [
  {
    id: 'emerald',
    name: 'الزيّ الأندلسي الأخضر',
    unlockStars: 0,
    swatch: '#158a6a',
    robe: '#158a6a',
    robeAmina: '#0f9678',
    scarf: '#f0b63a',
    trim: '#ffd86b'
  },
  {
    id: 'mosque_white',
    name: 'زيّ المسجد الأبيض النقي',
    unlockStars: 6,
    swatch: '#edf4f7',
    robe: '#e8f1f5',
    robeAmina: '#e6f5f2',
    scarf: '#149674',
    trim: '#e6a82e'
  },
  {
    id: 'sapphire',
    name: 'زيّ فجر القمر الأزرق',
    unlockStars: 16,
    swatch: '#2656b8',
    robe: '#2552b0',
    robeAmina: '#1e669c',
    scarf: '#ffd86b',
    trim: '#93c5fd'
  },
  {
    id: 'noor_gold',
    name: 'رداء حارس النور الذهبي',
    unlockStars: 30,
    swatch: '#d99626',
    robe: '#b87616',
    robeAmina: '#8b459e',
    scarf: '#ffe384',
    trim: '#fff1a8'
  }
];

/* Compatibility shim for mh_loader.js TitleHero3D & GLB outfit tinting */
window.GameArt = {
  getOutfit(id) {
    return window.HERO_OUTFITS.find(o => o.id === id) || window.HERO_OUTFITS[0];
  }
};

window.GamePortraits = (function () {
  function defs(id, bg1, bg2, skin1 = '#f7d2ae', skin2 = '#c9885b') {
    return `
      <defs>
        <radialGradient id="pbg_${id}" cx="50%" cy="30%" r="70%">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </radialGradient>
        <radialGradient id="pskin_${id}" cx="45%" cy="38%" r="58%">
          <stop offset="0%" stop-color="${skin1}"/>
          <stop offset="100%" stop-color="${skin2}"/>
        </radialGradient>
        <linearGradient id="pgold_${id}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff0a8"/>
          <stop offset="50%" stop-color="#e8ab38"/>
          <stop offset="100%" stop-color="#9e6210"/>
        </linearGradient>
      </defs>`;
  }

  function archBg(id) {
    return `
      <rect width="160" height="160" fill="url(#pbg_${id})"/>
      <path d="M22 160 L22 72 Q22 22 80 18 Q138 22 138 72 L138 160" fill="none" stroke="rgba(255,216,107,0.22)" stroke-width="4.5"/>
      <circle cx="30" cy="36" r="10" fill="#ffd86b" opacity="0.16"/>
      <circle cx="130" cy="44" r="14" fill="#34d399" opacity="0.14"/>`;
  }

  function eyes(cy = 77, iris = '#422512', lashes = false, warmSquint = false) {
    if (warmSquint) {
      return `
        <path d="M56 ${cy} Q64 ${cy - 6} 72 ${cy}" fill="none" stroke="#2a160c" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M88 ${cy} Q96 ${cy - 6} 104 ${cy}" fill="none" stroke="#2a160c" stroke-width="2.6" stroke-linecap="round"/>`;
    }
    return `
      <ellipse cx="64" cy="${cy}" rx="8" ry="5.5" fill="#fffaf4"/>
      <ellipse cx="96" cy="${cy}" rx="8" ry="5.5" fill="#fffaf4"/>
      <circle cx="64.5" cy="${cy + 0.4}" r="4.4" fill="${iris}"/>
      <circle cx="95.5" cy="${cy + 0.4}" r="4.4" fill="${iris}"/>
      <circle cx="64.5" cy="${cy + 0.4}" r="2.2" fill="#120905"/>
      <circle cx="95.5" cy="${cy + 0.4}" r="2.2" fill="#120905"/>
      <circle cx="62.8" cy="${cy - 1.2}" r="1.4" fill="#fff"/>
      <circle cx="93.8" cy="${cy - 1.2}" r="1.4" fill="#fff"/>
      <path d="M55.5 ${cy - 0.6} Q64 ${cy - 7} 72.5 ${cy - 0.6}" fill="none" stroke="#26140b" stroke-width="${lashes ? 2.6 : 2}" stroke-linecap="round"/>
      <path d="M87.5 ${cy - 0.6} Q96 ${cy - 7} 104.5 ${cy - 0.6}" fill="none" stroke="#26140b" stroke-width="${lashes ? 2.6 : 2}" stroke-linecap="round"/>`;
  }

  function faceBase(id, opts = {}) {
    const robe = opts.robe || '#158a6a';
    const trim = opts.trim || '#ffd86b';
    const hair = opts.hair || '#26170e';
    const brows = opts.brows || hair;
    return `
      <!-- Shoulders & Robe -->
      <path d="M26 160 Q32 122 80 120 Q128 122 134 160 Z" fill="${robe}"/>
      <path d="M68 120 L80 144 L92 120" fill="none" stroke="${trim}" stroke-width="3.5" stroke-linejoin="round"/>
      <line x1="80" y1="142" x2="80" y2="160" stroke="${trim}" stroke-width="3"/>
      <!-- Neck -->
      <rect x="69" y="106" width="22" height="20" rx="8" fill="url(#pskin_${id})"/>
      <!-- Ears -->
      <ellipse cx="44" cy="80" rx="6" ry="9" fill="url(#pskin_${id})"/>
      <ellipse cx="116" cy="80" rx="6" ry="9" fill="url(#pskin_${id})"/>
      <!-- Face -->
      <ellipse cx="80" cy="78" rx="35" ry="40" fill="url(#pskin_${id})"/>
      <!-- Cheeks -->
      <ellipse cx="56" cy="89" rx="7" ry="4" fill="#e87a6a" opacity="0.22"/>
      <ellipse cx="104" cy="89" rx="7" ry="4" fill="#e87a6a" opacity="0.22"/>
      <!-- Brows -->
      <path d="M55 66 Q64 62 73 66" fill="none" stroke="${brows}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M87 66 Q96 62 105 66" fill="none" stroke="${brows}" stroke-width="2.6" stroke-linecap="round"/>
      ${eyes(77, opts.iris || '#422512', !!opts.lashes, !!opts.squint)}
      <!-- Nose & Smile -->
      <path d="M79 81 Q82 88 78 91" fill="none" stroke="#a66842" stroke-width="2" stroke-linecap="round"/>
      <path d="M68 98 Q80 ${opts.wideSmile === false ? 105 : 109} 92 98" fill="none" stroke="#8a3d34" stroke-width="2.8" stroke-linecap="round"/>`;
  }

  function svgWrap(inner) {
    return `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  }

  function get(key, outfitId = 'emerald') {
    const o = window.GameArt.getOutfit(outfitId);
    switch (key) {
      case 'youssef':
        return svgWrap(`
          ${defs('y', '#1b5a69', '#0b2232')}
          ${archBg('y')}
          ${faceBase('y', { robe: o.robe, trim: o.trim })}
          <!-- Hair & Kufi Cap -->
          <path d="M45 64 Q48 36 80 34 Q112 36 115 64 Q98 52 80 52 Q62 52 45 64 Z" fill="#23160f"/>
          <path d="M50 52 Q52 28 80 26 Q108 28 110 52 Z" fill="${o.scarf}" stroke="${o.trim}" stroke-width="2.5"/>
          <path d="M53 46 L107 46" stroke="#fff4cc" stroke-width="2" stroke-dasharray="5 4" opacity="0.7"/>
        `);

      case 'amina':
        return svgWrap(`
          ${defs('a', '#1d5e57', '#0a252d')}
          ${archBg('a')}
          <!-- Hijab Back Drape -->
          <path d="M36 156 Q34 62 46 42 Q80 18 114 42 Q126 62 124 156 Z" fill="${o.scarf}"/>
          ${faceBase('a', { robe: o.robeAmina, trim: o.trim, lashes: true })}
          <!-- Hijab Front Frame -->
          <path d="M44 74 Q44 34 80 32 Q116 34 116 74 Q114 112 80 122 Q46 112 44 74 Z" fill="none" stroke="${o.scarf}" stroke-width="10"/>
          <path d="M48 48 Q80 34 112 48" fill="none" stroke="${o.trim}" stroke-width="2.5" stroke-dasharray="4 4"/>
        `);

      case 'hoopoe':
        return svgWrap(`
          ${defs('hp', '#255c54', '#0b222e')}
          ${archBg('hp')}
          <!-- Glowing Halo -->
          <circle cx="80" cy="84" r="50" fill="#ffd86b" opacity="0.16"/>
          <!-- Iconic Crown Crest Feathers (Hoopoe) -->
          <g stroke="#2a190c" stroke-width="1.5">
            <path d="M74 52 L54 20 L65 26 Z" fill="#e8943a"/>
            <path d="M78 48 L67 14 L77 22 Z" fill="#f3a948"/>
            <path d="M84 48 L84 12 L92 22 Z" fill="#f7be58"/>
            <path d="M90 50 L102 18 L106 28 Z" fill="#e8943a"/>
            <path d="M95 55 L116 28 L114 38 Z" fill="#d97f2a"/>
            <!-- Black & White Feather Tips -->
            <circle cx="56" cy="22" r="3.5" fill="#1f140d"/>
            <circle cx="69" cy="16" r="3.5" fill="#1f140d"/>
            <circle cx="85" cy="14" r="3.8" fill="#1f140d"/>
            <circle cx="102" cy="20" r="3.5" fill="#1f140d"/>
            <circle cx="115" cy="30" r="3.2" fill="#1f140d"/>
          </g>
          <!-- Body & Striped Wings -->
          <ellipse cx="82" cy="116" rx="34" ry="30" fill="#e59746"/>
          <path d="M52 110 Q74 96 106 118 Q84 134 52 126 Z" fill="#231914"/>
          <path d="M56 114 L98 118 M58 121 L92 124" stroke="#fff6e0" stroke-width="3.2" stroke-linecap="round"/>
          <!-- Head -->
          <circle cx="80" cy="76" r="27" fill="#f2a852"/>
          <!-- Expressive Eyes -->
          <circle cx="69" cy="73" r="6.5" fill="#fff"/>
          <circle cx="91" cy="73" r="6.5" fill="#fff"/>
          <circle cx="70" cy="73" r="3.6" fill="#1b1109"/>
          <circle cx="90" cy="73" r="3.6" fill="#1b1109"/>
          <circle cx="68.5" cy="71.5" r="1.4" fill="#fff"/>
          <circle cx="88.5" cy="71.5" r="1.4" fill="#fff"/>
          <!-- Slender Curved Beak -->
          <path d="M75 82 Q80 96 85 82 Q80 85 75 82 Z" fill="#3a281d"/>
          <path d="M80 85 L80 96" stroke="#22160f" stroke-width="2.4" stroke-linecap="round"/>
          <!-- Tiny Star Sparkles -->
          <text x="26" y="54" font-size="16">✨</text>
          <text x="118" y="64" font-size="14">🌟</text>
        `);

      case 'grandpa':
        return svgWrap(`
          ${defs('gp', '#2a4d66', '#0c2030', '#efc69e', '#b97e52')}
          ${archBg('gp')}
          ${faceBase('gp', { robe: '#f2e8cf', trim: '#c78c24', hair: '#e2e6eb', brows: '#d7dce3', squint: true })}
          <!-- White Turban -->
          <ellipse cx="80" cy="40" rx="39" ry="20" fill="#fbf7eb" stroke="#d9c69e" stroke-width="2"/>
          <path d="M44 44 Q80 30 116 44" fill="none" stroke="#e3d3b1" stroke-width="3"/>
          <!-- Kind Silver Beard -->
          <path d="M48 86 Q50 128 80 132 Q110 128 112 86 Q104 106 80 108 Q56 106 48 86 Z" fill="#e8ecef"/>
          <path d="M68 96 Q80 104 92 96" fill="none" stroke="#8a3d34" stroke-width="2.5" stroke-linecap="round"/>
        `);

      case 'khadija':
        return svgWrap(`
          ${defs('kh', '#1b5a55', '#0b2430')}
          ${archBg('kh')}
          <path d="M34 158 Q34 58 48 38 Q80 16 112 38 Q126 58 126 158 Z" fill="#177867"/>
          ${faceBase('kh', { robe: '#1d4c73', trim: '#ffd86b', lashes: true })}
          <path d="M44 74 Q44 34 80 32 Q116 34 116 74 Q112 114 80 123 Q48 114 44 74 Z" fill="none" stroke="#177867" stroke-width="11"/>
          <!-- Kind Round Spectacles -->
          <circle cx="64" cy="77" r="11" fill="none" stroke="#ffd86b" stroke-width="2.4"/>
          <circle cx="96" cy="77" r="11" fill="none" stroke="#ffd86b" stroke-width="2.4"/>
          <line x1="75" y1="77" x2="85" y2="77" stroke="#ffd86b" stroke-width="2.4"/>
        `);

      case 'bilal':
        return svgWrap(`
          ${defs('bl', '#2c4d70', '#0c1f33', '#d6996c', '#945b36')}
          ${archBg('bl')}
          ${faceBase('bl', { robe: '#26538d', trim: '#ffd86b', hair: '#1d130e' })}
          <!-- Woven Kufi -->
          <path d="M48 52 Q50 28 80 26 Q110 28 112 52 Z" fill="#f7eed7" stroke="#cfa144" stroke-width="2.5"/>
          <!-- Short Neat Beard -->
          <path d="M51 88 Q54 118 80 120 Q106 118 109 88 Q98 106 80 106 Q62 106 51 88 Z" fill="#231610" opacity="0.88"/>
          <path d="M68 97 Q80 106 92 97" fill="none" stroke="#fff3e6" stroke-width="2.4" stroke-linecap="round"/>
        `);

      case 'zaynab':
        return svgWrap(`
          ${defs('zn', '#5e3c54', '#1d162c', '#efc69f', '#b87c52')}
          ${archBg('zn')}
          <path d="M34 158 Q34 56 48 36 Q80 16 112 36 Q126 56 126 158 Z" fill="#9c3f58"/>
          ${faceBase('zn', { robe: '#7a2e4a', trim: '#ffe08a', squint: true, brows: '#d0d0d0' })}
          <path d="M44 74 Q44 34 80 32 Q116 34 116 74 Q112 114 80 123 Q48 114 44 74 Z" fill="none" stroke="#9c3f58" stroke-width="11"/>
          <path d="M50 44 Q80 32 110 44" fill="none" stroke="#ffe08a" stroke-width="3" stroke-dasharray="5 4"/>
        `);

      case 'salim':
        return svgWrap(`
          ${defs('sl', '#66481f', '#21180b', '#e4b386', '#ab7144')}
          ${archBg('sl')}
          ${faceBase('sl', { robe: '#c47b1e', trim: '#fff1b8', hair: '#2a1b12' })}
          <!-- Traditional Fez / Cap -->
          <path d="M52 50 L58 26 L102 26 L108 50 Z" fill="#a82828" stroke="#ffd86b" stroke-width="2"/>
          <path d="M55 92 Q80 116 105 92 Q80 104 55 92 Z" fill="#2b1c13"/>
        `);

      case 'anas':
        return svgWrap(`
          ${defs('an', '#1c5e42', '#0b241c')}
          ${archBg('an')}
          ${faceBase('an', { robe: '#238257', trim: '#d9f99d', hair: '#2c1a0f' })}
          <path d="M45 64 Q48 34 80 32 Q112 34 115 64 Q100 48 80 50 Q60 48 45 64 Z" fill="#2c1a0f"/>
          <text x="112" y="42" font-size="22">🌿</text>
        `);

      case 'keeper':
        return svgWrap(`
          ${defs('kp', '#24356e', '#081229')}
          ${archBg('kp')}
          <!-- Mysterious Hooded Cloak & Glowing Lantern -->
          <path d="M22 160 Q28 74 44 42 Q80 14 116 42 Q132 74 138 160 Z" fill="#132347" stroke="#ffd86b" stroke-width="3"/>
          <ellipse cx="80" cy="78" rx="28" ry="34" fill="#091329"/>
          <!-- Glowing Kind Crescent Eyes -->
          <circle cx="69" cy="76" r="4" fill="#ffd86b"/>
          <circle cx="91" cy="76" r="4" fill="#ffd86b"/>
          <!-- Golden Lantern Glow -->
          <circle cx="80" cy="126" r="22" fill="#ffd86b" opacity="0.28"/>
          <text x="66" y="136" font-size="28">🏮</text>
        `);

      case 'nooruddin':
        return svgWrap(`
          ${defs('nr', '#4a3d14', '#161b2e', '#f2c89e', '#ba8256')}
          ${archBg('nr')}
          ${faceBase('nr', { robe: '#1a5f53', trim: '#ffd86b', hair: '#e5e7eb', brows: '#e5e7eb', squint: true })}
          <ellipse cx="80" cy="40" rx="39" ry="19" fill="#ffe9a8" stroke="#c98c24" stroke-width="2.5"/>
          <path d="M50 88 Q54 126 80 130 Q106 126 110 88 Q98 106 80 107 Q62 106 50 88 Z" fill="#edf1f5"/>
          <text x="114" y="46" font-size="22">✨</text>
        `);

      default:
        return get('hoopoe', outfitId);
    }
  }

  function emblemSVG() {
    return `
      <svg viewBox="0 0 120 130" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="emGlow" cx="50%" cy="52%" r="50%">
            <stop offset="0%" stop-color="#fff8c4"/>
            <stop offset="55%" stop-color="#ffd54f" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="#14a37f" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="emGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff4b8"/>
            <stop offset="50%" stop-color="#f2b838"/>
            <stop offset="100%" stop-color="#a66612"/>
          </linearGradient>
        </defs>
        <circle cx="60" cy="68" r="54" fill="url(#emGlow)"/>
        <!-- 8-Point Islamic Star -->
        <g transform="translate(60 66)">
          <rect x="-26" y="-26" width="52" height="52" rx="4" fill="#10494c" stroke="url(#emGold)" stroke-width="3.2"/>
          <rect x="-26" y="-26" width="52" height="52" rx="4" transform="rotate(45)" fill="#13695d" stroke="url(#emGold)" stroke-width="3.2"/>
          <circle cx="0" cy="0" r="20" fill="#0b2838" stroke="#ffe58f" stroke-width="2"/>
          <!-- Golden Crescent -->
          <path d="M6 -11 A12 12 0 1 0 6 11 A9.5 9.5 0 1 1 6 -11 Z" fill="url(#emGold)"/>
          <polygon points="8,-5 10,-1 14,-1 11,1.5 12,5.5 8,3 4,5.5 5,1.5 2,-1 6,-1" fill="#fff6cf"/>
        </g>
      </svg>`;
  }

  function bookCoverSVG(bookNum) {
    const palettes = {
      1: { bg1: '#0f5c4e', bg2: '#072b2c', accent: '#ffd86b', icon: '🌳', sub: 'الكتاب الأول', title: 'بوابة الإيمان والقرآن' },
      2: { bg1: '#1d4d8f', bg2: '#0b2245', accent: '#7dd3fc', icon: '🕌', sub: 'الكتاب الثاني', title: 'مفتاح العبادات والأنبياء' },
      3: { bg1: '#6e348a', bg2: '#231340', accent: '#ffe08a', icon: '👑', sub: 'الكتاب الثالث', title: 'تاج الأخلاق والأذكار' }
    };
    const p = palettes[bookNum] || palettes[1];
    return `
      <svg viewBox="0 0 240 320" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="bk_${bookNum}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${p.bg1}"/>
            <stop offset="100%" stop-color="${p.bg2}"/>
          </linearGradient>
        </defs>
        <!-- Book Spine & Cover -->
        <rect x="12" y="8" width="218" height="304" rx="18" fill="url(#bk_${bookNum})" stroke="#ffd86b" stroke-width="4"/>
        <rect x="206" y="10" width="22" height="300" rx="6" fill="rgba(0,0,0,0.28)"/>
        <!-- Ornamental Arch Frame -->
        <path d="M36 286 L36 100 Q36 34 114 30 Q192 34 192 100 L192 286 Z" fill="none" stroke="${p.accent}" stroke-width="2.5" opacity="0.72"/>
        <path d="M44 278 L44 104 Q44 46 114 42 Q184 46 184 104 L184 278 Z" fill="rgba(255,255,255,0.05)" stroke="#ffd86b" stroke-width="1.2" stroke-dasharray="4 4"/>
        <!-- Center Medallion -->
        <circle cx="114" cy="134" r="44" fill="rgba(7,23,34,0.58)" stroke="#ffd86b" stroke-width="3"/>
        <text x="114" y="149" text-anchor="middle" font-size="42">${p.icon}</text>
        <!-- Sub & Title -->
        <text x="114" y="74" text-anchor="middle" fill="${p.accent}" font-family="Cairo, sans-serif" font-size="14" font-weight="800">${p.sub}</text>
        <text x="114" y="218" text-anchor="middle" fill="#fff7d6" font-family="Cairo, sans-serif" font-size="17" font-weight="900">${p.title}</text>
        <text x="114" y="252" text-anchor="middle" fill="#bcebe0" font-family="Amiri, serif" font-size="15">ثلاثية حديقة النور</text>
      </svg>`;
  }

  return { get, emblemSVG, bookCoverSVG };
})();
