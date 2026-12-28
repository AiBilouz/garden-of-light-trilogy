/* =========================================================================
   world3d.js — True 3D WebGL Islamic Courtyard Engine (Three.js r147)
   - Procedural Islamic Zellij Tile Textures, Arched Colonnades, Fountains,
     Palms/Cypress Trees, Glowing Brass Lanterns with real PointLights
   - MakeHuman GLB Skinned Avatars + Procedural Articulated 3D Fallback
   - Animated 3D Golden Hoopoe Companion («هُدهُد النور»)
   - Interactive Stars, Lanterns, Kindness Deed, Mentor NPC & Tap-to-Walk
   - Automatic 2.5D Canvas Fallback if WebGL is unavailable
   ========================================================================= */

window.IslamicWorld3D = (function () {
  let canvas3d = null;
  let canvas2d = null;
  let ctx2d = null;
  let useWebGL = false;
  let lowGfx = false;
  let active = false;
  let rafId = null;

  // Three.js core
  let renderer = null;
  let scene = null;
  let camera = null;
  let raycaster = null;
  let groundPlane = null;
  let stageRoot = null;
  let hemiLight = null;
  let sunLight = null;
  let heroLight = null;

  // World bounds (-8..8 in X, -6..6 in Z)
  const BOUND_X = 7.4;
  const BOUND_Z = 5.4;

  // Camera & Atmosphere
  let camMode = 0; // 0 = Hero 3D, 1 = Diagonal 3/4, 2 = Panorama
  const CAM_LABELS = ['منظور البطل 3D', 'زاوية 3/4', 'بانوراما 3D'];
  let camZoom = 1.0;
  let atmosIdx = 0; // 0 = stage default, 1 = morning, 2 = sunset, 3 = night
  const ATMOS_ICONS = ['✨', '☀️', '🌅', '🌙'];

  // Current stage & gameplay state
  let currentStage = null;
  let callbacks = {};
  let heroType = 'youssef';
  let outfitId = 'emerald';

  let hero = { x: 0, z: 3.8, yaw: Math.PI, speed: 0, greetTimer: 0, pulseTimer: 0 };
  let hoopoe = { x: 0.9, z: 4.2, y: 1.5 };
  let moveTarget = null;
  let joyVec = { x: 0, z: 0 };
  const keys = Object.create(null);

  let stars = [];
  let lanterns = [];
  let deedObj = null;
  let mentorObj = null;
  let particles = [];
  let tapRingMesh = null;
  let pulseMesh = null;
  let fountainDrops = [];
  let heroMesh = null;
  let heroIsMH = false;
  let hoopoeMesh = null;
  let mentorMesh = null;
  let mentorIsMH = false;
  let skyObjects = [];
  let lastTime = 0;
  let stepSoundAccum = 0;

  // Procedural Zellij Texture Cache
  const texCache = Object.create(null);

  const THEME_PALETTES = {
    mosque_courtyard: { floor1: '#efe3c6', floor2: '#158a6a', accent: '#ffd86b', wall: '#f3e7ce', sky: 0x2b7cb3, fog: 0x3b86b0, trees: 'cypress', fountain: true },
    garden_springs:   { floor1: '#dff0da', floor2: '#169672', accent: '#ffd86b', wall: '#efe2c4', sky: 0x2f94b5, fog: 0x4ca3b8, trees: 'palm',    fountain: true },
    minaret_plaza:    { floor1: '#f0dfbe', floor2: '#23519e', accent: '#f5b833', wall: '#ead5ae', sky: 0x2b75b8, fog: 0x4888bf, trees: 'cypress', fountain: false, minaret: true },
    star_observatory: { floor1: '#152d4f', floor2: '#25569c', accent: '#ffd86b', wall: '#1f3d69', sky: 0x09162e, fog: 0x0d1f3d, trees: 'cypress', fountain: false, dome: true },
    quran_library:    { floor1: '#e6d0ab', floor2: '#0f735c', accent: '#e8ab38', wall: '#d9bc8c', sky: 0x243b5e, fog: 0x304769, trees: 'cypress', fountain: false, arches: true },
    oasis_palms:      { floor1: '#efd29b', floor2: '#149674', accent: '#f5b833', wall: '#dfba7e', sky: 0xd97942, fog: 0xc97b4c, trees: 'palm',    fountain: true },
    ablution_fountain:{ floor1: '#e5f2f5', floor2: '#0e8599', accent: '#ffd86b', wall: '#eef4f5', sky: 0x2e9bc2, fog: 0x4fa9c9, trees: 'cypress', fountain: true },
    minaret_terrace:  { floor1: '#edd4ab', floor2: '#1d568a', accent: '#ffd86b', wall: '#e0c091', sky: 0xcf6a3c, fog: 0xbd6e4a, trees: 'palm',    fountain: false, minaret: true },
    prayer_hall:      { floor1: '#146e56', floor2: '#0f5241', accent: '#ffd86b', wall: '#f0e4cc', sky: 0x1a4d66, fog: 0x245870, trees: 'cypress', fountain: false, arches: true },
    ramadan_courtyard:{ floor1: '#1c3259', floor2: '#156e68', accent: '#ffd86b', wall: '#28406b', sky: 0x091530, fog: 0x0f2042, trees: 'palm',    fountain: true, dome: true },
    prophets_harbor:  { floor1: '#e6d3ad', floor2: '#147b96', accent: '#ffd86b', wall: '#d8be8f', sky: 0xcf7b44, fog: 0xc28056, trees: 'palm',    fountain: true },
    madinah_trail:    { floor1: '#23364f', floor2: '#136b53', accent: '#34d399', wall: '#2e475c', sky: 0x091b2e, fog: 0x0f2840, trees: 'palm',    fountain: false, dome: true, greenDome: true },
    grandma_riad:     { floor1: '#f5e4c4', floor2: '#b34639', accent: '#ffd86b', wall: '#f2dec0', sky: 0x3b8ec2, fog: 0x5da2cc, trees: 'orange',  fountain: true },
    blue_dome_clock:  { floor1: '#dbeeff', floor2: '#2563c2', accent: '#ffd86b', wall: '#c7e2ff', sky: 0x2c89cc, fog: 0x4da0db, trees: 'cypress', fountain: true, dome: true },
    honest_souk:      { floor1: '#e8cfa3', floor2: '#b8681f', accent: '#ffd86b', wall: '#dbb884', sky: 0xd4783f, fog: 0xc77d50, trees: 'palm',    fountain: false, arches: true },
    eco_oasis:        { floor1: '#d8edd2', floor2: '#158f74', accent: '#6ee7b7', wall: '#c2dfb8', sky: 0x3498c7, fog: 0x52a8cf, trees: 'palm',    fountain: true },
    madrasa_court:    { floor1: '#f0e2c6', floor2: '#128068', accent: '#ffd86b', wall: '#e8d4b0', sky: 0x2c83bf, fog: 0x4c97c9, trees: 'orange',  fountain: true, arches: true },
    grand_dome:       { floor1: '#192a4d', floor2: '#11695b', accent: '#ffd86b', wall: '#243c66', sky: 0x071229, fog: 0x0c1b3b, trees: 'cypress', fountain: true, dome: true }
  };

  function makeZellijTexture(c1, c2, accent) {
    const key = c1 + '|' + c2 + '|' + accent;
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = c1;
    g.fillRect(0, 0, 256, 256);

    // Subtle tile grout grid
    g.strokeStyle = 'rgba(0,0,0,0.12)';
    g.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }

    // 8-point Islamic geometric star medallions
    function drawStar(cx, cy, r, fill, stroke) {
      g.save();
      g.translate(cx, cy);
      g.fillStyle = fill;
      g.strokeStyle = stroke;
      g.lineWidth = 2.5;
      for (let k = 0; k < 2; k++) {
        g.save();
        g.rotate(k * Math.PI / 4);
        g.beginPath();
        g.rect(-r, -r, r * 2, r * 2);
        g.fill();
        g.stroke();
        g.restore();
      }
      g.beginPath();
      g.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      g.fillStyle = accent;
      g.fill();
      g.restore();
    }

    drawStar(64, 64, 20, c2, accent);
    drawStar(192, 64, 20, c2, accent);
    drawStar(64, 192, 20, c2, accent);
    drawStar(192, 192, 20, c2, accent);
    drawStar(128, 128, 16, accent, c2);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(7, 5);
    texCache[key] = tex;
    return tex;
  }

  /* ==================== PROCEDURAL 3D HERO & NPC FALLBACK ==================== */
  function buildProceduralPerson(opts = {}) {
    const g = new THREE.Group();
    const robeCol = opts.robeColor || 0x158a6a;
    const headCol = opts.headColor || 0xf0b63a;
    const trimCol = opts.trimColor || 0xffd86b;
    const skinCol = opts.skinColor || 0xe8b58a;
    const scale = opts.scale || 1.0;

    const robeMat = new THREE.MeshStandardMaterial({ color: robeCol, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: trimCol, metalness: 0.55, roughness: 0.3 });
    const skinMat = new THREE.MeshStandardMaterial({ color: skinCol, roughness: 0.65 });
    const headMat = new THREE.MeshStandardMaterial({ color: headCol, roughness: 0.65 });

    // Body / Djellaba
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.92, 12), robeMat);
    body.position.y = 0.62;
    body.castShadow = true;
    g.add(body);

    // Gold Chest Embroidery Strip
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.04), trimMat);
    strip.position.set(0, 0.72, 0.24);
    g.add(strip);

    // Feet
    const footMat = new THREE.MeshStandardMaterial({ color: 0xc47b1e, roughness: 0.55 });
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.18), footMat);
    legL.position.set(-0.11, 0.11, 0.03);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.18), footMat);
    legR.position.set(0.11, 0.11, 0.03);
    g.add(legL, legR);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), skinMat);
    head.position.y = 1.24;
    head.castShadow = true;
    g.add(head);

    // Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1009 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), eyeMat);
    eyeL.position.set(-0.075, 1.26, 0.19);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), eyeMat);
    eyeR.position.set(0.075, 1.26, 0.19);
    g.add(eyeL, eyeR);

    // Headwear (Hijab / Turban / Kufi)
    if (opts.headwear === 'hijab') {
      const scarf = new THREE.Mesh(new THREE.SphereGeometry(0.245, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.72), headMat);
      scarf.position.set(0, 1.24, -0.02);
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.28, 0.34, 12), headMat);
      drape.position.set(0, 1.02, -0.03);
      g.add(scarf, drape);
    } else if (opts.headwear === 'turban') {
      const turb = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.09, 10, 18), headMat);
      turb.rotation.x = Math.PI / 2;
      turb.position.y = 1.38;
      g.add(turb);
      if (opts.beard) {
        const beard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.8 }));
        beard.rotation.x = Math.PI;
        beard.position.set(0, 1.07, 0.14);
        g.add(beard);
      }
    } else {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.13, 12), headMat);
      cap.position.y = 1.40;
      g.add(cap);
    }

    // Arms
    const armL = new THREE.Group();
    armL.position.set(-0.27, 0.96, 0);
    const armLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.44, 8), robeMat);
    armLMesh.position.y = -0.18;
    armL.add(armLMesh);

    const armR = new THREE.Group();
    armR.position.set(0.27, 0.96, 0);
    const armRMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.44, 8), robeMat);
    armRMesh.position.y = -0.18;
    armR.add(armRMesh);

    // Handheld glowing lantern for Hero
    if (opts.holdLantern) {
      const lant = new THREE.Group();
      lant.position.set(0, -0.44, 0.16);
      const cage = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 0.18, 6),
        new THREE.MeshStandardMaterial({ color: 0xfff0a0, emissive: 0xffb703, emissiveIntensity: 1.5 })
      );
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.09, 6), trimMat);
      cap.position.y = 0.12;
      lant.add(cage, cap);
      armR.add(lant);
    }

    g.add(armL, armR);
    g.scale.setScalar(scale);
    g.userData = { legL, legR, armL, armR, body, head, procedural: true };
    return g;
  }

  /* ==================== ANIMATED 3D GOLDEN HOOPOE COMPANION ==================== */
  function buildHoopoe3D() {
    const g = new THREE.Group();
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xea9640, roughness: 0.55 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e140e, roughness: 0.6 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfff8e8, roughness: 0.5 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), orangeMat);
    body.scale.set(0.9, 0.85, 1.35);
    g.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), orangeMat);
    head.position.set(0, 0.11, 0.16);
    g.add(head);

    // Slender beak
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.18, 6), darkMat);
    beak.rotation.x = Math.PI / 2 + 0.18;
    beak.position.set(0, 0.09, 0.30);
    g.add(beak);

    // Iconic Hoopoe Fan Crest!
    for (let i = -2; i <= 2; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.14, 5), orangeMat);
      f.position.set(0, 0.22, 0.12 - i * 0.035);
      f.rotation.x = -0.35 - i * 0.22;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), darkMat);
      tip.position.y = 0.07;
      f.add(tip);
      g.add(f);
    }

    // Flapping Striped Wings
    const wingL = new THREE.Group();
    wingL.position.set(-0.14, 0.02, 0);
    const wLM = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.16), darkMat);
    wLM.position.x = -0.13;
    const wLS = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.045), whiteMat);
    wLS.position.x = -0.13;
    wingL.add(wLM, wLS);

    const wingR = new THREE.Group();
    wingR.position.set(0.14, 0.02, 0);
    const wRM = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.16), darkMat);
    wRM.position.x = 0.13;
    const wRS = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.045), whiteMat);
    wRS.position.x = 0.13;
    wingR.add(wRM, wRS);

    g.add(wingL, wingR);
    g.userData = { wingL, wingR };
    return g;
  }

  /* ==================== ISLAMIC ARCHITECTURAL PROPS ==================== */
  function buildArchway(x, z, rotY, wallColor, accentColor) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.78 });
    const goldMat = new THREE.MeshStandardMaterial({ color: accentColor, metalness: 0.65, roughness: 0.28 });

    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.7, 0.45), wallMat);
    pL.position.set(-1.1, 1.35, 0);
    pL.castShadow = true;
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.7, 0.45), wallMat);
    pR.position.set(1.1, 1.35, 0);
    pR.castShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.52), wallMat);
    top.position.set(0, 2.85, 0);
    top.castShadow = true;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 8, 18, Math.PI), goldMat);
    arch.position.set(0, 1.85, 0);
    g.add(pL, pR, top, arch);
    return g;
  }

  function buildTree(x, z, kind = 'cypress') {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: kind === 'palm' ? 0x1e8a52 : 0x176b48, roughness: 0.75 });

    if (kind === 'palm') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.5, 8), trunkMat);
      trunk.position.y = 1.25;
      trunk.castShadow = true;
      g.add(trunk);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.5, 5), leafMat);
        frond.position.set(Math.cos(ang) * 0.55, 2.48, Math.sin(ang) * 0.55);
        frond.rotation.z = -Math.cos(ang) * 1.15;
        frond.rotation.x = Math.sin(ang) * 1.15;
        g.add(frond);
      }
    } else if (kind === 'orange') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.3, 8), trunkMat);
      trunk.position.y = 0.65;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 1), leafMat);
      crown.position.y = 1.75;
      crown.castShadow = true;
      const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const fr = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), orangeMat);
        fr.position.set(Math.cos(a) * 0.68, 1.65 + (i % 2) * 0.25, Math.sin(a) * 0.68);
        g.add(fr);
      }
      g.add(trunk, crown);
    } else {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.9, 8), trunkMat);
      trunk.position.y = 0.45;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.5, 10), leafMat);
      cone.position.y = 1.9;
      cone.castShadow = true;
      g.add(trunk, cone);
    }
    return g;
  }

  function buildFountain(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const marble = new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.35 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0e7490, emissiveIntensity: 0.35, roughness: 0.15, transparent: true, opacity: 0.85 });

    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.5, 0.45, 8), marble);
    basin.position.y = 0.22;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.08, 8), waterMat);
    water.position.y = 0.43;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.05, 8), marble);
    spire.position.y = 0.75;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.22, 0.18, 8), marble);
    bowl.position.y = 1.22;
    g.add(basin, water, spire, bowl);

    // Animated Water Droplets
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
    for (let i = 0; i < 10; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), dropMat);
      d.userData = { angle: (i / 10) * Math.PI * 2, phase: (i / 10) };
      g.add(d);
      fountainDrops.push(d);
    }
    return g;
  }

  function buildDomeOrMinaret(pal) {
    const g = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd86b, metalness: 0.78, roughness: 0.22 });
    const domeCol = pal.greenDome ? 0x10966c : 0x165e6b;
    const domeMat = new THREE.MeshStandardMaterial({ color: domeCol, roughness: 0.38, metalness: 0.25 });

    if (pal.minaret) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.7, 5.4, 1.7), wallMat);
      tower.position.set(6.2, 2.7, -5.8);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
      cap.position.set(6.2, 5.4, -5.8);
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), goldMat);
      finial.position.set(6.2, 6.4, -5.8);
      g.add(tower, cap, finial);
    }

    if (pal.dome) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 2.2, 16), wallMat);
      base.position.set(0, 1.1, -6.5);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.35, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
      dome.position.set(0, 2.2, -6.5);
      const cres = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 18, Math.PI * 1.45), goldMat);
      cres.position.set(0, 4.95, -6.5);
      cres.rotation.z = 0.6;
      g.add(base, dome, cres);
    }
    return g;
  }

  function buildStar3D(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0.95, z);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffd86b, emissive: 0xf59e0b, emissiveIntensity: 0.9, metalness: 0.65, roughness: 0.2 });
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.03, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffe89e, transparent: true, opacity: 0.65 }));
    ring.rotation.x = Math.PI / 2;
    g.add(mesh, ring);
    return g;
  }

  function buildLanternPedestal(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.72, 8), new THREE.MeshStandardMaterial({ color: 0xd9c59e, roughness: 0.7 }));
    ped.position.y = 0.36;
    const brass = new THREE.MeshStandardMaterial({ color: 0xd4942a, metalness: 0.75, roughness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.25 });
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.42, 6), glassMat);
    glass.position.y = 0.98;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 6), brass);
    cap.position.y = 1.28;
    const light = new THREE.PointLight(0xffb703, 0, 5.5);
    light.position.y = 1.05;
    g.add(ped, glass, cap, light);
    g.userData = { glassMat, light };
    return g;
  }

  function buildDeedSpot(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.055, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    const orb = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.85 })
    );
    orb.position.y = 0.78;
    g.add(ring, orb);
    g.userData = { ring, orb };
    return g;
  }

  function spawnBurst(x, y, z, colorHex = 0xffd86b, count = 14) {
    if (!useWebGL || !stageRoot) return;
    const geo = new THREE.OctahedronGeometry(0.08);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.2;
      m.userData = { vx: Math.cos(a) * spd, vy: 1.8 + Math.random() * 2.2, vz: Math.sin(a) * spd, life: 0.85 };
      stageRoot.add(m);
      particles.push(m);
    }
  }

  function buildHeroNode() {
    if (!stageRoot) return;
    if (heroMesh) stageRoot.remove(heroMesh);
    const o = window.GameArt.getOutfit(outfitId);
    const mhKey = heroType === 'amina' ? 'girl' : 'boy';

    if (window.MHLoader && window.MHLoader.hasArchetype && window.MHLoader.hasArchetype(mhKey)) {
      heroMesh = window.MHLoader.buildCharacter({
        isHero: true,
        mhArchetype: mhKey,
        gender: mhKey,
        castShadow: !lowGfx,
        scale: 1.05,
        robeColor: new THREE.Color(heroType === 'amina' ? o.robeAmina : o.robe),
        trimColor: new THREE.Color(o.trim),
        headColor: new THREE.Color(o.scarf),
        headwear: heroType === 'amina' ? 'hijab' : 'fez',
        lashes: heroType === 'amina',
        holdLantern: true
      });
      heroIsMH = !!heroMesh;
    } else {
      heroIsMH = false;
      heroMesh = null;
    }

    if (!heroMesh) {
      heroMesh = buildProceduralPerson({
        robeColor: heroType === 'amina' ? o.robeAmina : o.robe,
        headColor: o.scarf,
        trimColor: o.trim,
        headwear: heroType === 'amina' ? 'hijab' : 'kufi',
        holdLantern: true,
        scale: 0.96
      });
    }
    heroMesh.position.set(hero.x, 0, hero.z);
    heroMesh.rotation.y = hero.yaw;
    stageRoot.add(heroMesh);
  }

  function buildMentorNode(mentorKey) {
    if (!stageRoot) return;
    if (mentorMesh) stageRoot.remove(mentorMesh);
    const sp = window.ISLAMIC_SPEAKERS[mentorKey] || window.ISLAMIC_SPEAKERS.grandpa;
    const mhArch = sp.mh || 'elder';
    const colors = {
      grandpa:   { robe: '#f2e8cf', head: '#fbf7eb', hw: 'turban', beard: true },
      khadija:   { robe: '#1d4c73', head: '#177867', hw: 'hijab' },
      bilal:     { robe: '#26538d', head: '#f7eed7', hw: 'kufi' },
      zaynab:    { robe: '#7a2e4a', head: '#9c3f58', hw: 'hijab' },
      salim:     { robe: '#c47b1e', head: '#a82828', hw: 'kufi' },
      anas:      { robe: '#238257', head: '#238257', hw: 'kufi' },
      nooruddin: { robe: '#1a5f53', head: '#ffe9a8', hw: 'turban', beard: true }
    }[mentorKey] || { robe: '#f2e8cf', head: '#fbf7eb', hw: 'turban', beard: true };

    if (window.MHLoader && window.MHLoader.hasArchetype && window.MHLoader.hasArchetype(mhArch)) {
      mentorMesh = window.MHLoader.buildCharacter({
        isHero: false,
        mhArchetype: mhArch,
        gender: mhArch === 'woman' ? 'girl' : 'boy',
        castShadow: !lowGfx,
        scale: 1.08,
        robeColor: new THREE.Color(colors.robe),
        trimColor: new THREE.Color('#ffd86b'),
        headColor: new THREE.Color(colors.head),
        headwear: colors.hw === 'hijab' ? 'hijab' : 'turban'
      });
      mentorIsMH = !!mentorMesh;
    } else {
      mentorIsMH = false;
      mentorMesh = null;
    }

    if (!mentorMesh) {
      mentorMesh = buildProceduralPerson({
        robeColor: colors.robe,
        headColor: colors.head,
        headwear: colors.hw,
        beard: colors.beard,
        scale: 1.02
      });
    }

    // Floating Golden Speech Beacon above Mentor
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd86b })
    );
    beacon.position.y = 2.05;
    beacon.name = 'mentorBeacon';
    mentorMesh.add(beacon);

    mentorMesh.position.set(mentorObj.x, 0, mentorObj.z);
    mentorMesh.rotation.y = 0;
    stageRoot.add(mentorMesh);
  }

  function applyAtmosphere() {
    if (!useWebGL || !scene || !currentStage) return;
    const pal = THEME_PALETTES[currentStage.theme] || THEME_PALETTES.mosque_courtyard;
    const mode = atmosIdx === 0 ? (currentStage.sky || 'morning') : ['', 'morning', 'sunset', 'night'][atmosIdx];

    if (mode === 'night') {
      scene.background = new THREE.Color(0x071529);
      scene.fog = new THREE.FogExp2(0x0a1c36, 0.022);
      hemiLight.color.setHex(0x6fa8dc);
      hemiLight.groundColor.setHex(0x1b2a44);
      hemiLight.intensity = 0.65;
      sunLight.color.setHex(0xcbe8ff);
      sunLight.intensity = 0.62;
    } else if (mode === 'sunset') {
      scene.background = new THREE.Color(0xc96c3e);
      scene.fog = new THREE.FogExp2(0xb86d49, 0.018);
      hemiLight.color.setHex(0xffd2a1);
      hemiLight.groundColor.setHex(0x5c3621);
      hemiLight.intensity = 0.92;
      sunLight.color.setHex(0xffb86b);
      sunLight.intensity = 1.15;
    } else {
      scene.background = new THREE.Color(pal.sky);
      scene.fog = new THREE.FogExp2(pal.fog, 0.015);
      hemiLight.color.setHex(0xe0f2fe);
      hemiLight.groundColor.setHex(0x78593c);
      hemiLight.intensity = 1.05;
      sunLight.color.setHex(0xfff5db);
      sunLight.intensity = 1.18;
    }
  }

  function initWebGL() {
    if (typeof THREE === 'undefined' || !canvas3d) return false;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: !lowGfx, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowGfx ? 1 : 1.5));
      renderer.shadowMap.enabled = !lowGfx;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(44, 16 / 10, 0.2, 90);
      raycaster = new THREE.Raycaster();
      groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

      hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x5c3a1d, 1.0);
      scene.add(hemiLight);

      sunLight = new THREE.DirectionalLight(0xfff3d1, 1.15);
      sunLight.position.set(10, 16, 8);
      sunLight.castShadow = !lowGfx;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.left = -12;
      sunLight.shadow.camera.right = 12;
      sunLight.shadow.camera.top = 10;
      sunLight.shadow.camera.bottom = -10;
      scene.add(sunLight);

      heroLight = new THREE.PointLight(0xffd27a, 1.1, 6.5);
      scene.add(heroLight);

      // Preload MakeHuman GLB avatars silently if available
      if (window.MHLoader && window.MHLoader.preloadAll) {
        window.MHLoader.preloadAll(() => {
          if (currentStage && stageRoot) {
            if (!heroIsMH) buildHeroNode();
            if (!mentorIsMH && mentorObj) buildMentorNode(currentStage.mentor);
          }
        });
      }

      return true;
    } catch {
      return false;
    }
  }

  function init(c3d, c2d, cbs = {}) {
    canvas3d = c3d;
    canvas2d = c2d;
    callbacks = cbs;
    useWebGL = initWebGL();
    if (!useWebGL && canvas2d) {
      if (canvas3d) canvas3d.style.display = 'none';
      canvas2d.style.display = 'block';
      ctx2d = canvas2d.getContext('2d');
    }

    // Tap / Click to walk on canvas
    const targetCanvas = useWebGL ? canvas3d : canvas2d;
    if (targetCanvas) {
      targetCanvas.addEventListener('pointerdown', e => {
        if (!active || !currentStage) return;
        const rect = targetCanvas.getBoundingClientRect();
        if (useWebGL && camera && raycaster) {
          const ndc = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
          );
          raycaster.setFromCamera(ndc, camera);
          const hit = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(groundPlane, hit)) {
            moveTarget = {
              x: Math.max(-BOUND_X, Math.min(BOUND_X, hit.x)),
              z: Math.max(-BOUND_Z, Math.min(BOUND_Z, hit.z))
            };
            if (tapRingMesh) {
              tapRingMesh.position.set(moveTarget.x, 0.04, moveTarget.z);
              tapRingMesh.visible = true;
              tapRingMesh.scale.setScalar(0.5);
            }
            if (window.SoundFX) window.SoundFX.click();
          }
        } else {
          // 2.5D fallback map tap
          const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2 * BOUND_X;
          const nz = ((e.clientY - rect.top) / rect.height - 0.5) * 2 * BOUND_Z;
          moveTarget = { x: Math.max(-BOUND_X, Math.min(BOUND_X, nx)), z: Math.max(-BOUND_Z, Math.min(BOUND_Z, nz)) };
        }
      });
    }

    // Keyboard Controls
    window.addEventListener('keydown', e => {
      if (!active) return;
      if (document.querySelector('.modal-overlay:not(.hidden)')) return;
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (k === ' ' || k === 'enter') { e.preventDefault(); triggerAction(); }
      else if (k === 'c') cycleCamera();
      else if (k === 'l') cycleAtmosphere();
      else if (k === 'g') triggerGreet();
      else if (k === 'h' && callbacks.onHint) callbacks.onHint();
    });
    window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  }

  function loadStage(stage, hType, oId) {
    currentStage = stage;
    heroType = hType || 'youssef';
    outfitId = oId || 'emerald';
    atmosIdx = 0;

    hero = { x: 0, z: 3.9, yaw: Math.PI, speed: 0, greetTimer: 0, pulseTimer: 0 };
    hoopoe = { x: 0.9, z: 4.3, y: 1.5 };
    moveTarget = null;
    particles = [];
    fountainDrops = [];
    skyObjects = [];

    // Deterministic stage layout seeded by stage.num
    const s = stage.num || 1;
    const alt = s % 2 === 0 ? 1 : -1;
    stars = [
      { x: -4.8 * alt, z: 2.2,  collected: false, mesh: null },
      { x:  4.9 * alt, z: 1.5,  collected: false, mesh: null },
      { x: -2.8 * alt, z: -2.6, collected: false, mesh: null }
    ];
    lanterns = [
      { x: -5.4, z: -1.4, lit: false, mesh: null },
      { x:  5.4, z: -1.4, lit: false, mesh: null },
      { x:  0.0, z:  0.9, lit: false, mesh: null }
    ];
    deedObj = {
      x: 3.6 * alt,
      z: -2.4,
      done: false,
      icon: stage.deed ? stage.deed.icon : '💛',
      label: stage.deed ? stage.deed.label : 'عمل خير',
      mesh: null
    };
    mentorObj = { x: 0, z: -3.55, talked: false };

    if (useWebGL && scene) {
      if (stageRoot) scene.remove(stageRoot);
      stageRoot = new THREE.Group();
      scene.add(stageRoot);

      const pal = THEME_PALETTES[stage.theme] || THEME_PALETTES.mosque_courtyard;

      // Ground Courtyard Floor with Procedural Zellij Tile Texture
      const floorGeo = new THREE.PlaneGeometry(20, 16);
      const floorMat = new THREE.MeshStandardMaterial({
        map: makeZellijTexture(pal.floor1, pal.floor2, pal.accent),
        roughness: 0.62,
        metalness: 0.08
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      stageRoot.add(floor);

      // Decorative Courtyard Border Walls & Horseshoe Arches
      const wallMat = new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.8 });
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(19, 1.3, 0.5), wallMat);
      backWall.position.set(0, 0.65, -6.2);
      stageRoot.add(backWall);

      stageRoot.add(buildArchway(0, -5.0, 0, pal.wall, pal.accent));
      stageRoot.add(buildArchway(-4.4, -5.2, 0.12, pal.wall, pal.accent));
      stageRoot.add(buildArchway(4.4, -5.2, -0.12, pal.wall, pal.accent));
      stageRoot.add(buildArchway(-8.2, 0, Math.PI / 2, pal.wall, pal.accent));
      stageRoot.add(buildArchway(8.2, 0, -Math.PI / 2, pal.wall, pal.accent));

      // Trees around corners
      [[-6.8, 4.2], [6.8, 4.2], [-6.8, -4.2], [6.8, -4.2]].forEach(([tx, tz]) => {
        stageRoot.add(buildTree(tx, tz, pal.trees));
      });

      // Central Fountain (offset slightly if needed)
      if (pal.fountain) {
        stageRoot.add(buildFountain(0, -0.6));
        lanterns[2].x = 0; lanterns[2].z = 1.65;
      }

      // Background Dome / Minaret
      stageRoot.add(buildDomeOrMinaret(pal));

      // Floating Decorative Starry Crescent in Sky
      const moonMat = new THREE.MeshBasicMaterial({ color: 0xffe484 });
      const moon = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.18, 8, 22, Math.PI * 1.45), moonMat);
      moon.position.set(-6.5, 9.5, -14);
      moon.rotation.z = 0.55;
      stageRoot.add(moon);
      skyObjects.push(moon);

      // Interactive Stars
      stars.forEach(st => {
        st.mesh = buildStar3D(st.x, st.z);
        stageRoot.add(st.mesh);
      });

      // Interactive Lanterns
      lanterns.forEach(l => {
        l.mesh = buildLanternPedestal(l.x, l.z);
        stageRoot.add(l.mesh);
      });

      // Kindness Deed Spot
      deedObj.mesh = buildDeedSpot(deedObj.x, deedObj.z);
      stageRoot.add(deedObj.mesh);

      // Tap-to-walk Indicator & Light Pulse Ring
      tapRingMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.35, 0.04, 6, 20),
        new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.85 })
      );
      tapRingMesh.rotation.x = Math.PI / 2;
      tapRingMesh.visible = false;
      stageRoot.add(tapRingMesh);

      pulseMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.07, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xffe89e, transparent: true, opacity: 0 })
      );
      pulseMesh.rotation.x = Math.PI / 2;
      pulseMesh.position.y = 0.25;
      stageRoot.add(pulseMesh);

      // Characters
      buildHeroNode();
      buildMentorNode(stage.mentor);
      hoopoeMesh = buildHoopoe3D();
      hoopoeMesh.position.set(hoopoe.x, hoopoe.y, hoopoe.z);
      stageRoot.add(hoopoeMesh);

      applyAtmosphere();
    }

    reportMetrics();
  }

  function reportMetrics() {
    if (!callbacks.onMetrics) return;
    const starCount = stars.filter(s => s.collected).length;
    const lantCount = lanterns.filter(l => l.lit).length;
    const deedDone = deedObj && deedObj.done ? 1 : 0;
    callbacks.onMetrics({ stars: starCount, lanterns: lantCount, deed: deedDone });
  }

  function getNearestInteractable() {
    if (!currentStage) return null;
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    if (mentorObj && dist(hero, mentorObj) < 2.2) return { type: 'mentor' };
    if (deedObj && !deedObj.done && dist(hero, deedObj) < 1.9) return { type: 'deed', obj: deedObj };
    const unlit = lanterns.find(l => !l.lit && dist(hero, l) < 2.1);
    if (unlit) return { type: 'lantern', obj: unlit };
    return null;
  }

  function triggerAction() {
    if (!currentStage) return;
    hero.pulseTimer = 0.7;
    if (window.SoundFX) window.SoundFX.lantern();

    // Light any nearby unlit lanterns within generous radius
    let litAny = false;
    lanterns.forEach(l => {
      if (!l.lit && Math.hypot(hero.x - l.x, hero.z - l.z) < 2.8) {
        l.lit = true;
        litAny = true;
        if (l.mesh && l.mesh.userData) {
          l.mesh.userData.glassMat.color.setHex(0xfff4b0);
          l.mesh.userData.glassMat.emissive.setHex(0xffb703);
          l.mesh.userData.glassMat.emissiveIntensity = 1.65;
          l.mesh.userData.light.intensity = 1.6;
        }
        spawnBurst(l.x, 1.1, l.z, 0xffd86b, 14);
      }
    });
    if (litAny) {
      reportMetrics();
      const litCount = lanterns.filter(l => l.lit).length;
      if (callbacks.onToast) {
        callbacks.onToast(litCount >= lanterns.length ? '✨ ما شاء الله! أضاءت جميع فوانيس الساحة!' : '🏮 أحسنت! أضأت فانوساً من فوانيس النور!');
      }
    }

    // Complete kindness deed if nearby
    if (deedObj && !deedObj.done && Math.hypot(hero.x - deedObj.x, hero.z - deedObj.z) < 2.3) {
      deedObj.done = true;
      if (deedObj.mesh) deedObj.mesh.visible = false;
      spawnBurst(deedObj.x, 0.8, deedObj.z, 0x34d399, 18);
      if (window.SoundFX) window.SoundFX.deed();
      reportMetrics();
      if (callbacks.onDeedDone) callbacks.onDeedDone(currentStage);
      return;
    }

    // Talk to Mentor NPC if nearby
    if (mentorObj && Math.hypot(hero.x - mentorObj.x, hero.z - mentorObj.z) < 2.5) {
      if (callbacks.onTalkMentor) callbacks.onTalkMentor(currentStage);
    }
  }

  function triggerGreet() {
    hero.greetTimer = 1.3;
    if (window.SoundFX) window.SoundFX.greet();
    if (callbacks.onToast) callbacks.onToast('👋 السلام عليكم ورحمة الله وبركاته!');
  }

  function cycleCamera() {
    camMode = (camMode + 1) % CAM_LABELS.length;
    if (window.SoundFX) window.SoundFX.click();
    return CAM_LABELS[camMode];
  }

  function adjustZoom(delta) {
    camZoom = Math.max(0.65, Math.min(1.45, camZoom + delta));
    if (window.SoundFX) window.SoundFX.click();
  }

  function cycleAtmosphere() {
    atmosIdx = (atmosIdx + 1) % ATMOS_ICONS.length;
    applyAtmosphere();
    if (window.SoundFX) window.SoundFX.click();
    return ATMOS_ICONS[atmosIdx];
  }

  function setJoystick(x, z) {
    joyVec.x = x;
    joyVec.z = z;
    if (Math.abs(x) > 0.08 || Math.abs(z) > 0.08) moveTarget = null;
  }

  function updatePhysics(dt, t) {
    let dx = joyVec.x;
    let dz = joyVec.z;
    if (keys['arrowleft'] || keys['a']) dx -= 1;
    if (keys['arrowright'] || keys['d']) dx += 1;
    if (keys['arrowup'] || keys['w']) dz -= 1;
    if (keys['arrowdown'] || keys['s']) dz += 1;

    if (Math.abs(dx) > 0.05 || Math.abs(dz) > 0.05) {
      moveTarget = null;
    } else if (moveTarget) {
      const tx = moveTarget.x - hero.x;
      const tz = moveTarget.z - hero.z;
      const d = Math.hypot(tx, tz);
      if (d < 0.22) {
        moveTarget = null;
        if (tapRingMesh) tapRingMesh.visible = false;
      } else {
        dx = tx / d;
        dz = tz / d;
      }
    }

    const mag = Math.hypot(dx, dz);
    const speed = 4.2;
    if (mag > 0.05) {
      const nx = dx / Math.max(1, mag);
      const nz = dz / Math.max(1, mag);
      hero.x = Math.max(-BOUND_X, Math.min(BOUND_X, hero.x + nx * speed * dt));
      hero.z = Math.max(-BOUND_Z, Math.min(BOUND_Z, hero.z + nz * speed * dt));
      hero.yaw = Math.atan2(nx, nz);
      hero.speed = Math.min(1, mag);
      stepSoundAccum += dt;
      if (stepSoundAccum > 0.34) {
        stepSoundAccum = 0;
        if (window.SoundFX) window.SoundFX.step();
      }
    } else {
      hero.speed *= 0.8;
    }

    // Hoopoe companion smoothly follows hero
    const targetHx = hero.x - Math.sin(hero.yaw) * 0.9 + Math.cos(t * 1.4) * 0.35;
    const targetHz = hero.z - Math.cos(hero.yaw) * 0.9 + Math.sin(t * 1.4) * 0.35;
    hoopoe.x += (targetHx - hoopoe.x) * Math.min(1, dt * 3.4);
    hoopoe.z += (targetHz - hoopoe.z) * Math.min(1, dt * 3.4);
    hoopoe.y = 1.48 + Math.sin(t * 3.8) * 0.14;

    // Auto-collect Stars on touch
    stars.forEach(st => {
      if (!st.collected && Math.hypot(hero.x - st.x, hero.z - st.z) < 1.05) {
        st.collected = true;
        if (st.mesh) st.mesh.visible = false;
        spawnBurst(st.x, 1.0, st.z, 0xffd86b, 16);
        if (window.SoundFX) window.SoundFX.star();
        reportMetrics();
        if (callbacks.onToast) callbacks.onToast('⭐ ما شاء الله! جمعت نجمة ذهبية!');
      }
    });

    // Update nearby contextual prompt pill
    if (callbacks.onNearPrompt) {
      const near = getNearestInteractable();
      if (!near) callbacks.onNearPrompt(null);
      else if (near.type === 'mentor') callbacks.onNearPrompt('💬 اضغط للتحدث وبدء التحدّي!');
      else if (near.type === 'deed') callbacks.onNearPrompt(`${deedObj.icon} اضغط لعمل الخير: ${deedObj.label}`);
      else if (near.type === 'lantern') callbacks.onNearPrompt('🏮 اضغط لإشعال فانوس النور!');
    }
  }

  function renderWebGL(dt, t) {
    if (!renderer || !scene || !camera) return;

    // Resize smoothly
    const w = canvas3d.clientWidth || 800;
    const h = canvas3d.clientHeight || 480;
    const pr = renderer.getPixelRatio();
    if (canvas3d.width !== Math.round(w * pr) || canvas3d.height !== Math.round(h * pr)) {
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }

    // Animate Hero
    if (heroMesh) {
      heroMesh.position.set(hero.x, 0, hero.z);
      heroMesh.rotation.y = hero.yaw;
      if (hero.greetTimer > 0) hero.greetTimer = Math.max(0, hero.greetTimer - dt);
      if (heroIsMH && window.MHLoader) {
        window.MHLoader.animateCharacter(heroMesh, t, hero.speed, {
          seed: 0,
          heroGreet: hero.greetTimer > 0
        });
      } else if (heroMesh.userData && heroMesh.userData.procedural) {
        const u = heroMesh.userData;
        const swing = Math.sin(t * 9) * 0.48 * hero.speed;
        u.armL.rotation.x = swing;
        u.armR.rotation.x = hero.greetTimer > 0 ? -2.2 + Math.sin(t * 12) * 0.35 : -swing * 0.7;
        u.legL.position.z = 0.03 + swing * 0.14;
        u.legR.position.z = 0.03 - swing * 0.14;
      }
    }

    if (heroLight) heroLight.position.set(hero.x, 1.35, hero.z);

    // Animate Mentor NPC
    if (mentorMesh) {
      if (mentorIsMH && window.MHLoader) {
        window.MHLoader.animateCharacter(mentorMesh, t, 0, { seed: 2.1 });
      }
      const beacon = mentorMesh.getObjectByName('mentorBeacon');
      if (beacon) {
        beacon.rotation.y = t * 2.2;
        beacon.position.y = 2.05 + Math.sin(t * 3.2) * 0.12;
      }
    }

    // Animate Hoopoe
    if (hoopoeMesh) {
      hoopoeMesh.position.set(hoopoe.x, hoopoe.y, hoopoe.z);
      hoopoeMesh.lookAt(hero.x, 1.2, hero.z);
      const flap = Math.sin(t * 14) * 0.65;
      hoopoeMesh.userData.wingL.rotation.z = flap;
      hoopoeMesh.userData.wingR.rotation.z = -flap;
    }

    // Animate Stars, Deed & Tap Ring
    stars.forEach((st, i) => {
      if (!st.collected && st.mesh) {
        st.mesh.rotation.y = t * 2.1 + i;
        st.mesh.position.y = 0.95 + Math.sin(t * 3 + i) * 0.14;
      }
    });
    if (deedObj && !deedObj.done && deedObj.mesh) {
      deedObj.mesh.userData.orb.rotation.y = t * 2.4;
      deedObj.mesh.userData.orb.position.y = 0.78 + Math.sin(t * 3.5) * 0.12;
    }
    if (tapRingMesh && tapRingMesh.visible) {
      const s = 0.8 + Math.sin(t * 8) * 0.2;
      tapRingMesh.scale.setScalar(s);
    }

    // Lantern Pulse Ring
    if (pulseMesh) {
      if (hero.pulseTimer > 0) {
        hero.pulseTimer = Math.max(0, hero.pulseTimer - dt);
        const prog = 1 - hero.pulseTimer / 0.7;
        pulseMesh.position.set(hero.x, 0.25, hero.z);
        pulseMesh.scale.setScalar(1 + prog * 5.2);
        pulseMesh.material.opacity = (1 - prog) * 0.85;
      } else {
        pulseMesh.material.opacity = 0;
      }
    }

    // Animate Fountain Droplets
    fountainDrops.forEach(d => {
      const p = (t * 0.9 + d.userData.phase) % 1;
      const r = p * 0.88;
      const a = d.userData.angle;
      d.position.set(Math.cos(a) * r, 1.3 + Math.sin(p * Math.PI) * 0.72 - p * 0.82, Math.sin(a) * r);
    });

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.userData.life -= dt;
      if (p.userData.life <= 0) {
        stageRoot.remove(p);
        particles.splice(i, 1);
      } else {
        p.position.x += p.userData.vx * dt;
        p.position.y += p.userData.vy * dt;
        p.position.z += p.userData.vz * dt;
        p.userData.vy -= 5.2 * dt;
        p.scale.setScalar(Math.max(0.01, p.userData.life));
      }
    }

    // Smooth Camera Positioning
    const zf = camZoom;
    let cx = hero.x * 0.7, cy = 6.2 * zf, cz = hero.z + 7.2 * zf;
    let lx = hero.x * 0.65, ly = 0.8, lz = hero.z - 1.2;
    if (camMode === 1) {
      cx = hero.x * 0.6 + 5.8 * zf; cy = 7.4 * zf; cz = hero.z + 6.4 * zf;
      lx = hero.x * 0.5; lz = hero.z - 0.8;
    } else if (camMode === 2) {
      cx = 0; cy = 11.8 * zf; cz = 9.4 * zf;
      lx = 0; ly = 0; lz = -0.6;
    }
    camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 6));
    camera.lookAt(lx, ly, lz);

    renderer.render(scene, camera);
  }

  function renderFallback2D(t) {
    if (!ctx2d || !canvas2d || !currentStage) return;
    const w = canvas2d.width, h = canvas2d.height;
    const g = ctx2d;
    const pal = THEME_PALETTES[currentStage.theme] || THEME_PALETTES.mosque_courtyard;

    g.fillStyle = pal.floor1;
    g.fillRect(0, 0, w, h);

    // Subtle tile lines
    g.strokeStyle = 'rgba(0,0,0,0.08)';
    for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }

    const toScreen = (x, z) => ({
      sx: w * 0.5 + (x / BOUND_X) * (w * 0.42),
      sy: h * 0.52 + (z / BOUND_Z) * (h * 0.38)
    });

    g.textAlign = 'center';
    g.textBaseline = 'middle';

    // Mentor
    const mp = toScreen(mentorObj.x, mentorObj.z);
    g.font = '44px serif';
    g.fillText('👳', mp.sx, mp.sy);
    g.font = 'bold 16px Cairo, sans-serif';
    g.fillStyle = '#0e6b52';
    g.fillText('💬 المرشد', mp.sx, mp.sy - 34);

    // Deed
    if (deedObj && !deedObj.done) {
      const dp = toScreen(deedObj.x, deedObj.z);
      g.font = '34px serif';
      g.fillText(deedObj.icon, dp.sx, dp.sy + Math.sin(t * 4) * 4);
    }

    // Lanterns
    lanterns.forEach(l => {
      const lp = toScreen(l.x, l.z);
      g.font = '34px serif';
      g.fillText(l.lit ? '🏮' : '🕯️', lp.sx, lp.sy);
    });

    // Stars
    stars.forEach(st => {
      if (st.collected) return;
      const sp = toScreen(st.x, st.z);
      g.font = '30px serif';
      g.fillText('⭐', sp.sx, sp.sy + Math.sin(t * 4) * 5);
    });

    // Hero & Hoopoe
    const hp = toScreen(hero.x, hero.z);
    g.font = '42px serif';
    g.fillText(heroType === 'amina' ? '👧' : '👦', hp.sx, hp.sy);
    const bp = toScreen(hoopoe.x, hoopoe.z);
    g.font = '26px serif';
    g.fillText('🐦', bp.sx, bp.sy - 16);
  }

  function loop(now) {
    if (!active) { rafId = null; return; }
    const dt = Math.min(0.05, (now - lastTime) * 0.001 || 0.016);
    lastTime = now;
    const t = now * 0.001;

    if (!document.querySelector('.modal-overlay:not(.hidden)')) {
      updatePhysics(dt, t);
    }
    if (useWebGL) renderWebGL(dt, t);
    else renderFallback2D(t);

    rafId = requestAnimationFrame(loop);
  }

  return {
    init,
    loadStage,
    setActive(on) {
      active = !!on;
      if (active && !rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      } else if (!active && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    setHeroAppearance(hType, oId) {
      heroType = hType || heroType;
      outfitId = oId || outfitId;
      if (currentStage && useWebGL && stageRoot) buildHeroNode();
    },
    setLowGfx(on) {
      lowGfx = !!on;
      if (renderer) renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowGfx ? 1 : 1.5));
    },
    setJoystick,
    triggerAction,
    triggerGreet,
    cycleCamera,
    adjustZoom,
    cycleAtmosphere,
    getMetrics() {
      return {
        stars: stars.filter(s => s.collected).length,
        lanterns: lanterns.filter(l => l.lit).length,
        deed: deedObj && deedObj.done ? 1 : 0
      };
    }
  };
})();
