/* =========================================================================
   minigames.js — Purpose-Built Interactive Islamic Education Mini-Games
   Types: surah_order, asma_memory, pillars_build, constellation,
          sort_blessings, wudu_lab, qibla_prayers, salah_steps,
          charity_scale, prophets_match, seerah_timeline, adab_story,
          adhkar_clock, eco_clean, zellij_star, lantern_melody
   ========================================================================= */

window.IslamicMiniGames = (function () {
  let activeGame = null;
  let onComplete = null;
  let heroNameFn = () => 'بطل';
  let timers = [];
  let animFrames = [];
  let mistakes = 0;

  const $ = id => document.getElementById(id);

  function clearRuntime() {
    timers.forEach(t => clearTimeout(t));
    timers = [];
    animFrames.forEach(id => cancelAnimationFrame(id));
    animFrames = [];
  }

  function later(fn, ms) {
    const id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function fmt(str) {
    return String(str || '').replace(/\{HERO\}/g, heroNameFn());
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function setFeedback(text, kind = '') {
    const el = $('minigame-feedback');
    if (!el) return;
    el.textContent = fmt(text);
    el.className = 'minigame-feedback ' + kind;
  }

  function finish(msg, skipped = false) {
    clearRuntime();
    if (!skipped && window.SoundFX) window.SoundFX.victory();
    setFeedback(msg || `أحسنت يا ${heroNameFn()}! ✨`, 'good');
    const cb = onComplete;
    const bonusStars = skipped ? 1 : (mistakes <= 2 ? 3 : 2);
    later(() => {
      close();
      if (cb) cb({ skipped, mistakes, stars: bonusStars });
    }, skipped ? 350 : 1150);
  }

  function open(gameConfig, opts = {}) {
    clearRuntime();
    activeGame = gameConfig;
    onComplete = opts.onComplete || null;
    if (opts.getHeroName) heroNameFn = opts.getHeroName;
    mistakes = 0;

    const badges = {
      surah_order:     '📖 حديقة القرآن الكريم',
      asma_memory:     '🌺 قناديل أسماء الله الحسنى',
      pillars_build:   '🏛️ بناء أركان الإسلام',
      constellation:   '✨ كوكبة أركان الإيمان',
      sort_blessings:  '🌴 واحة التفكّر والشكر',
      wudu_lab:        '💧 مختبر الوضوء التفاعلي',
      qibla_prayers:   '🧭 بوصلة القبلة والصلوات الخمس',
      salah_steps:     '🕌 سجادة الخشوع وحركات الصلاة',
      charity_scale:   '⚖️ ميزان العدل والتكافل',
      prophets_match:  '⛵ بوابة قصص الأنبياء الكرام',
      seerah_timeline: '🌟 مسار السيرة النبوية والهجرة',
      adab_story:      '💛 مواقف الأخلاق وبرّ الوالدين',
      adhkar_clock:    '🕰️ عجلة الأذكار اليومية',
      eco_clean:       '🌿 مهمة حارس البيئة والرفق',
      zellij_star:     '🤝 فسيفساء جسر الأخوّة',
      lantern_melody:  '👑 لحن قبة النور الذهبي'
    };

    $('minigame-badge').textContent = badges[gameConfig.type] || '🧩 تحدّي النور';
    $('minigame-title').textContent = fmt(gameConfig.title);
    $('minigame-instruction').textContent = fmt(gameConfig.instruction);
    setFeedback('', '');
    const body = $('minigame-body');
    body.innerHTML = '';
    $('overlay-minigame').classList.remove('hidden');

    switch (gameConfig.type) {
      case 'surah_order':     renderSequenceGame(body, gameConfig, 'quran'); break;
      case 'wudu_lab':        renderWuduLab(body, gameConfig); break;
      case 'salah_steps':     renderSalahSteps(body, gameConfig); break;
      case 'seerah_timeline': renderSeerahTimeline(body, gameConfig); break;
      case 'asma_memory':
      case 'prophets_match':  renderPairMatch(body, gameConfig); break;
      case 'pillars_build':   renderPillarsBuild(body, gameConfig); break;
      case 'constellation':   renderConstellation(body, gameConfig); break;
      case 'sort_blessings':  renderSortBlessings(body, gameConfig); break;
      case 'qibla_prayers':   renderQiblaPrayers(body, gameConfig); break;
      case 'charity_scale':   renderCharityScale(body, gameConfig); break;
      case 'adab_story':      renderAdabStory(body, gameConfig); break;
      case 'adhkar_clock':    renderAdhkarClock(body, gameConfig); break;
      case 'eco_clean':       renderEcoClean(body, gameConfig); break;
      case 'zellij_star':     renderZellijStar(body, gameConfig); break;
      case 'lantern_melody':  renderLanternMelody(body, gameConfig); break;
      default:                renderAdabStory(body, gameConfig); break;
    }
  }

  function close() {
    clearRuntime();
    activeGame = null;
    $('overlay-minigame').classList.add('hidden');
  }

  function showHint() {
    if (!activeGame) return;
    if (window.SoundFX) window.SoundFX.hoopoe();
    setFeedback('🐦 هدهد النور: ' + (activeGame.hint || 'خذ وقتك وجرّب بهدوء، أنت قريب جداً من الحل!'), 'try');
  }

  function speakInstruction() {
    if (!activeGame || !window.VoiceReader) return;
    window.VoiceReader.speak(activeGame.title + '. ' + activeGame.instruction, 'khadija');
  }

  function skipForOneStar() {
    if (!activeGame) return;
    if (window.SoundFX) window.SoundFX.click();
    finish('لا بأس يا {HERO}! نتابع الرحلة بنجمة تشجيعية ويمكنك إعادة التحدّي متى شئت! ⭐', true);
  }

  /* ==================== 1. SURAH VERSE ORDER ==================== */
  function renderSequenceGame(body, cfg) {
    const items = cfg.items || [];
    const shuffled = shuffle(items.map((it, idx) => ({ ...it, idx })));
    let nextIdx = 0;

    const slotsEl = document.createElement('div');
    slotsEl.className = 'order-progress-slots';
    const bankEl = document.createElement('div');
    bankEl.className = 'order-bank-grid';
    body.append(slotsEl, bankEl);

    function draw() {
      slotsEl.innerHTML = items.map((it, i) => {
        const filled = i < nextIdx;
        return `<div class="order-slot ${filled ? 'filled' : ''}">
          <span>${i + 1}.</span>
          <span class="${it.isQuran ? 'quran-txt' : ''}">${filled ? it.text : '؟ ...'}</span>
        </div>`;
      }).join('');

      bankEl.innerHTML = '';
      shuffled.forEach(card => {
        const done = card.idx < nextIdx;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'order-card-btn' + (done ? ' done' : '');
        btn.innerHTML = `<span class="order-card-icon">${card.icon || '✨'}</span>
          <span class="${card.isQuran ? 'order-card-quran' : ''}">${card.text}</span>`;
        btn.onclick = () => {
          if (card.idx === nextIdx) {
            if (window.SoundFX) window.SoundFX.success();
            nextIdx++;
            setFeedback(`ممتاز! الآية رقم ${nextIdx} في مكانها الصحيح! ✨`, 'good');
            draw();
            if (nextIdx >= items.length) finish(cfg.successMsg);
          } else {
            mistakes++;
            if (window.SoundFX) window.SoundFX.wrong();
            btn.classList.add('shake');
            later(() => btn.classList.remove('shake'), 380);
            setFeedback('قريب جداً! فكّر ما الآية التي تأتي تالياً في التلاوة ✨', 'try');
          }
        };
        bankEl.appendChild(btn);
      });
    }
    draw();
  }

  /* ==================== 2. INTERACTIVE WUDU LAB ==================== */
  function renderWuduLab(body, cfg) {
    const steps = cfg.steps || [];
    const shuffled = shuffle(steps.map((s, idx) => ({ ...s, idx })));
    let nextIdx = 0;

    const meter = document.createElement('div');
    meter.className = 'wudu-meter-bar';
    const slotsEl = document.createElement('div');
    slotsEl.className = 'order-progress-slots';
    const bankEl = document.createElement('div');
    bankEl.className = 'order-bank-grid';
    body.append(meter, slotsEl, bankEl);

    function draw() {
      meter.innerHTML = `<span>💧 خطوات الوضوء المنجزة: <strong>${nextIdx} / ${steps.length}</strong></span>
        <span>🌿 استهلاك الماء: <strong>مقتصد ومتوازن ✨</strong></span>`;

      slotsEl.innerHTML = steps.map((s, i) => {
        const done = i < nextIdx;
        return `<div class="order-slot ${done ? 'filled' : ''}">
          <span>${i + 1}.</span>
          <span>${done ? `${s.icon} ${s.name}` : '؟'}</span>
        </div>`;
      }).join('');

      bankEl.innerHTML = '';
      shuffled.forEach(s => {
        const done = s.idx < nextIdx;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'order-card-btn' + (done ? ' done' : '');
        btn.innerHTML = `<span class="order-card-icon">${s.icon}</span>
          <span>${s.name}</span>
          <small style="color:#a7f3d0;font-weight:600;font-size:0.78rem">${s.tip}</small>`;
        btn.onclick = () => {
          if (s.idx === nextIdx) {
            if (window.SoundFX) window.SoundFX.water();
            nextIdx++;
            setFeedback(`💧 أحسنت! ${s.name} — ${s.tip}`, 'good');
            draw();
            if (nextIdx >= steps.length) finish(cfg.successMsg);
          } else {
            mistakes++;
            if (window.SoundFX) window.SoundFX.wrong();
            btn.classList.add('shake');
            later(() => btn.classList.remove('shake'), 380);
            setFeedback('انتبه لترتيب الوضوء الصحيح! ما الخطوة التالية الآن؟ 💧', 'try');
          }
        };
        bankEl.appendChild(btn);
      });
    }
    draw();
  }

  /* ==================== 3. SALAH STEPS & DHIKR ==================== */
  function renderSalahSteps(body, cfg) {
    const steps = cfg.steps || [];
    const shuffled = shuffle(steps.map((s, idx) => ({ ...s, idx })));
    let nextIdx = 0;

    const slotsEl = document.createElement('div');
    slotsEl.className = 'order-progress-slots';
    const bankEl = document.createElement('div');
    bankEl.className = 'order-bank-grid';
    body.append(slotsEl, bankEl);

    function draw() {
      slotsEl.innerHTML = steps.map((s, i) => {
        const done = i < nextIdx;
        return `<div class="order-slot ${done ? 'filled' : ''}">
          <span>${i + 1}.</span>
          <span>${done ? `${s.icon} ${s.name}` : '؟'}</span>
        </div>`;
      }).join('');

      bankEl.innerHTML = '';
      shuffled.forEach(s => {
        const done = s.idx < nextIdx;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'order-card-btn' + (done ? ' done' : '');
        btn.innerHTML = `<span class="order-card-icon">${s.icon}</span>
          <strong>${s.name}</strong>
          <small style="color:#ffe384;font-family:var(--font-quran);font-size:0.98rem">${s.dhikr}</small>`;
        btn.onclick = () => {
          if (s.idx === nextIdx) {
            if (window.SoundFX) window.SoundFX.success();
            nextIdx++;
            setFeedback(`🕌 رائع! في «${s.name}» نقول: ${s.dhikr}`, 'good');
            draw();
            if (nextIdx >= steps.length) finish(cfg.successMsg);
          } else {
            mistakes++;
            if (window.SoundFX) window.SoundFX.wrong();
            btn.classList.add('shake');
            later(() => btn.classList.remove('shake'), 380);
            setFeedback('فكّر بهدوء: ماذا نفعل في هذه اللحظة من الركعة؟ 🕌', 'try');
          }
        };
        bankEl.appendChild(btn);
      });
    }
    draw();
  }

  /* ==================== 4. SEERAH TIMELINE ==================== */
  function renderSeerahTimeline(body, cfg) {
    const events = cfg.events || [];
    const shuffled = shuffle(events.map((e, idx) => ({ ...e, idx })));
    let nextIdx = 0;

    const slotsEl = document.createElement('div');
    slotsEl.className = 'order-progress-slots';
    const bankEl = document.createElement('div');
    bankEl.className = 'order-bank-grid';
    body.append(slotsEl, bankEl);

    function draw() {
      slotsEl.innerHTML = events.map((e, i) => {
        const done = i < nextIdx;
        return `<div class="order-slot ${done ? 'filled' : ''}">
          <span>${i + 1}.</span>
          <span>${done ? `${e.icon} ${e.title}` : 'محطة مضيئة...'}</span>
        </div>`;
      }).join('');

      bankEl.innerHTML = '';
      shuffled.forEach(ev => {
        const done = ev.idx < nextIdx;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'order-card-btn' + (done ? ' done' : '');
        btn.innerHTML = `<span class="order-card-icon">${ev.icon}</span>
          <strong>${ev.title}</strong>
          <small style="color:#bfe8ef;font-weight:600;font-size:0.8rem">${ev.desc}</small>`;
        btn.onclick = () => {
          if (ev.idx === nextIdx) {
            if (window.SoundFX) window.SoundFX.star();
            nextIdx++;
            setFeedback(`✨ ممتاز! المحطة ${nextIdx}: ${ev.title}`, 'good');
            draw();
            if (nextIdx >= events.length) finish(cfg.successMsg);
          } else {
            mistakes++;
            if (window.SoundFX) window.SoundFX.wrong();
            btn.classList.add('shake');
            later(() => btn.classList.remove('shake'), 380);
            setFeedback('جرّب تذكّر التسلسل الزمني من المولد الشريف حتى المدينة المنوّرة! 🌟', 'try');
          }
        };
        bankEl.appendChild(btn);
      });
    }
    draw();
  }

  /* ==================== 5. ASMA ALLAH / PROPHETS PAIR MATCH ==================== */
  function renderPairMatch(body, cfg) {
    const pairs = cfg.pairs || [];
    const leftCards = shuffle(pairs.map((p, idx) => ({ pairId: idx, side: 'name', text: p.name })));
    const rightCards = shuffle(pairs.map((p, idx) => ({ pairId: idx, side: 'meaning', text: p.meaning })));
    const matched = new Set();
    let selectedName = null;
    let selectedMeaning = null;

    const wrap = document.createElement('div');
    wrap.style.display = 'grid';
    wrap.style.gridTemplateColumns = '1fr 1fr';
    wrap.style.gap = '12px';

    const colL = document.createElement('div');
    colL.style.display = 'flex';
    colL.style.flexDirection = 'column';
    colL.style.gap = '8px';

    const colR = document.createElement('div');
    colR.style.display = 'flex';
    colR.style.flexDirection = 'column';
    colR.style.gap = '8px';

    wrap.append(colL, colR);
    body.appendChild(wrap);

    function tryMatch() {
      if (selectedName === null || selectedMeaning === null) return;
      if (selectedName === selectedMeaning) {
        if (window.SoundFX) window.SoundFX.star();
        matched.add(selectedName);
        const p = pairs[selectedName];
        setFeedback(`✨ رائع! ${p.name} ← ${p.meaning}`, 'good');
        selectedName = null;
        selectedMeaning = null;
        draw();
        if (matched.size >= pairs.length) finish(cfg.successMsg);
      } else {
        mistakes++;
        if (window.SoundFX) window.SoundFX.wrong();
        setFeedback('اقتربتَ! اقرأ الاسم والمعنى مرة أخرى واختر الثنائي المناسب ✨', 'try');
        selectedName = null;
        selectedMeaning = null;
        later(draw, 220);
      }
    }

    function draw() {
      colL.innerHTML = '<div style="text-align:center;color:#ffd86b;font-weight:800;font-size:0.86rem">✨ اختر من هنا</div>';
      leftCards.forEach(c => {
        const isDone = matched.has(c.pairId);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mem-pair-card' + (isDone ? ' matched' : '') + (selectedName === c.pairId ? ' selected' : '');
        btn.disabled = isDone;
        btn.innerHTML = `<span class="mem-pair-name">${c.text}</span>`;
        btn.onclick = () => {
          if (window.SoundFX) window.SoundFX.click();
          selectedName = c.pairId;
          draw();
          tryMatch();
        };
        colL.appendChild(btn);
      });

      colR.innerHTML = '<div style="text-align:center;color:#9be8cf;font-weight:800;font-size:0.86rem">💡 واربطه بمعناه هنا</div>';
      rightCards.forEach(c => {
        const isDone = matched.has(c.pairId);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mem-pair-card' + (isDone ? ' matched' : '') + (selectedMeaning === c.pairId ? ' selected' : '');
        btn.disabled = isDone;
        btn.innerHTML = `<span>${c.text}</span>`;
        btn.onclick = () => {
          if (window.SoundFX) window.SoundFX.click();
          selectedMeaning = c.pairId;
          draw();
          tryMatch();
        };
        colR.appendChild(btn);
      });
    }
    draw();
  }

  /* ==================== 6. PILLARS OF ISLAM BUILDER ==================== */
  function renderPillarsBuild(body, cfg) {
    const pillars = cfg.pillars || [];
    const shuffled = shuffle(pillars.map((p, idx) => ({ ...p, idx })));
    let nextIdx = 0;

    const visual = document.createElement('div');
    visual.className = 'pillars-visual-row';
    const bank = document.createElement('div');
    bank.className = 'order-bank-grid';
    body.append(visual, bank);

    function draw() {
      visual.innerHTML = pillars.map((p, i) => {
        const built = i < nextIdx;
        return `<div class="pillar-col ${built ? 'built' : ''}">
          <div class="pillar-shaft">
            <span style="font-size:${built ? '1.5rem' : '1.1rem'}">${built ? p.icon : (i + 1)}</span>
            <span>${built ? p.name : 'الركن ' + (i + 1)}</span>
          </div>
        </div>`;
      }).join('');

      bank.innerHTML = '';
      shuffled.forEach(p => {
        const done = p.idx < nextIdx;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'order-card-btn' + (done ? ' done' : '');
        btn.innerHTML = `<span class="order-card-icon">${p.icon}</span>
          <strong>${p.name}</strong>
          <small style="color:#bfe8ef;font-weight:600;font-size:0.78rem">${p.desc}</small>`;
        btn.onclick = () => {
          if (p.idx === nextIdx) {
            if (window.SoundFX) window.SoundFX.lantern();
            nextIdx++;
            setFeedback(`🏛️ ارتفع الركن ${nextIdx}: ${p.name}!`, 'good');
            draw();
            if (nextIdx >= pillars.length) finish(cfg.successMsg);
          } else {
            mistakes++;
            if (window.SoundFX) window.SoundFX.wrong();
            btn.classList.add('shake');
            later(() => btn.classList.remove('shake'), 380);
            setFeedback(`تذكّر ترتيب أركان الإسلام الخمسة! ما الركن رقم ${nextIdx + 1}؟ 🏛️`, 'try');
          }
        };
        bank.appendChild(btn);
      });
    }
    draw();
  }

  /* ==================== 7. IMAN CONSTELLATION SKY ==================== */
  function renderConstellation(body, cfg) {
    const stars = cfg.stars || [];
    let nextNum = 1;

    const sky = document.createElement('div');
    sky.className = 'constellation-sky';
    body.appendChild(sky);

    function draw() {
      let lines = '';
      for (let i = 1; i < nextNum - 1; i++) {
        const a = stars[i - 1], b = stars[i];
        lines += `<line x1="${a.x}%" y1="${a.y}%" x2="${b.x}%" y2="${b.y}%" stroke="#ffd86b" stroke-width="3.5" stroke-linecap="round"/>`;
      }
      if (nextNum > stars.length && stars.length > 2) {
        const first = stars[0], last = stars[stars.length - 1];
        lines += `<line x1="${last.x}%" y1="${last.y}%" x2="${first.x}%" y2="${first.y}%" stroke="#34d399" stroke-width="3.5" stroke-dasharray="6 5"/>`;
      }

      sky.innerHTML = `
        <svg class="constellation-svg">${lines}</svg>
        <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-size:2.4rem;opacity:${nextNum > stars.length ? 1 : 0.25};transition:opacity 0.4s">🌙</div>`;

      stars.forEach(st => {
        const lit = st.num < nextNum;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'star-node-btn' + (lit ? ' lit' : '');
        btn.style.left = st.x + '%';
        btn.style.top = st.y + '%';
        btn.innerHTML = `<span>⭐ ${st.num}</span><span>${st.label}</span>`;
        btn.onclick = () => {
          if (st.num === nextNum) {
            if (window.SoundFX) window.SoundFX.star();
            nextNum++;
            setFeedback(`✨ أضأتَ النجمة (${st.num}): الإيمان ${st.label}!`, 'good');
            draw();
            if (nextNum > stars.length) finish(cfg.successMsg);
          } else if (st.num > nextNum) {
            mistakes++;
            if (window.SoundFX) window.SoundFX.wrong();
            setFeedback(`ابحث أولاً عن النجمة رقم (${nextNum})! ⭐`, 'try');
          }
        };
        sky.appendChild(btn);
      });
    }
    draw();
  }

  /* ==================== 8. SORT BLESSINGS (TAFAKKUR) ==================== */
  function renderSortBlessings(body, cfg) {
    const items = shuffle(cfg.items || []);
    const baskets = cfg.baskets || [];
    let idx = 0;

    const spot = document.createElement('div');
    spot.className = 'sort-card-spotlight';
    const grid = document.createElement('div');
    grid.className = 'sort-baskets-grid';
    body.append(spot, grid);

    function draw() {
      if (idx >= items.length) {
        finish(cfg.successMsg);
        return;
      }
      const cur = items[idx];
      spot.innerHTML = `
        <div style="font-size:0.82rem;color:#0e6b52;font-weight:800;margin-bottom:4px">بطاقة ${idx + 1} من ${items.length}</div>
        <span class="big-ic">${cur.icon}</span>
        <strong>${cur.label}</strong>`;

      grid.innerHTML = '';
      baskets.forEach(b => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sort-basket-btn';
        btn.innerHTML = `<span style="font-size:1.8rem">${b.icon}</span><span>${b.label}</span>`;
        btn.onclick = () => {
          if (b.id === cur.basket) {
            if (window.SoundFX) window.SoundFX.success();
            setFeedback(`✨ أحسنت! «${cur.label}» من ${b.label}!`, 'good');
            idx++;
            draw();
          } else {
            mistakes++;
            if (window.SoundFX) window.SoundFX.wrong();
            setFeedback('فكّر أين نجد هذه النعمة الجميلة في الكون وجرّب سلة أخرى! 🌿', 'try');
          }
        };
        grid.appendChild(btn);
      });
    }
    draw();
  }

  /* ==================== 9. QIBLA COMPASS + 5 PRAYERS ==================== */
  function renderQiblaPrayers(body, cfg) {
    let angle = cfg.startAngle || 120;
    let phase = 1;
    let prayerIdx = 0;
    const prayers = cfg.prayers || [];
    const shuffledPrayers = shuffle(prayers.map((p, i) => ({ ...p, i })));

    function draw() {
      body.innerHTML = '';
      if (phase === 1) {
        const wrap = document.createElement('div');
        wrap.className = 'qibla-stage';
        wrap.innerHTML = `
          <div style="font-weight:800;color:#ffe384">المرحلة 1 من 2: وجّه إبرة البوصلة نحو الكعبة المشرفة 🕋</div>
          <div class="compass-dial-wrap">
            <div class="compass-kaaba-target">🕋</div>
            <div class="compass-needle" style="transform: rotate(${angle}deg)">🧭</div>
          </div>
          <div style="font-size:0.9rem;color:#9be8cf;font-weight:800">الزاوية الحالية: ${((angle % 360) + 360) % 360}°</div>`;

        const ctrls = document.createElement('div');
        ctrls.className = 'compass-controls';

        const bLeft = document.createElement('button');
        bLeft.type = 'button';
        bLeft.className = 'btn btn-indigo';
        bLeft.textContent = '⟲ أدر يساراً (-30°)';
        bLeft.onclick = () => { if (window.SoundFX) window.SoundFX.click(); angle -= 30; draw(); };

        const bRight = document.createElement('button');
        bRight.type = 'button';
        bRight.className = 'btn btn-indigo';
        bRight.textContent = 'أدر يميناً (+30°) ⟳';
        bRight.onclick = () => { if (window.SoundFX) window.SoundFX.click(); angle += 30; draw(); };

        const bCheck = document.createElement('button');
        bCheck.type = 'button';
        bCheck.className = 'btn btn-gold';
        bCheck.textContent = '✨ تأكيد اتجاه القبلة 🕋';
        bCheck.onclick = () => {
          const norm = ((angle % 360) + 360) % 360;
          if (norm === 0) {
            if (window.SoundFX) window.SoundFX.star();
            setFeedback('🕋 ممتاز! ضبطتَ اتجاه القبلة بدقّة! والآن رتّب الصلوات الخمس!', 'good');
            phase = 2;
            draw();
          } else {
            mistakes++;
            if (window.SoundFX) window.SoundFX.wrong();
            setFeedback('أدر الإبرة حتى تصل الزاوية إلى 0° مباشرة نحو الكعبة المشرفة 🕋!', 'try');
          }
        };

        ctrls.append(bLeft, bCheck, bRight);
        wrap.appendChild(ctrls);
        body.appendChild(wrap);
      } else {
        const heading = document.createElement('div');
        heading.style.cssText = 'text-align:center;font-weight:800;color:#ffe384;margin-bottom:10px';
        heading.textContent = 'المرحلة 2 من 2: رتّب الصلوات الخمس من الفجر حتى العشاء!';
        const slots = document.createElement('div');
        slots.className = 'order-progress-slots';
        slots.innerHTML = prayers.map((p, i) => {
          const done = i < prayerIdx;
          return `<div class="order-slot ${done ? 'filled' : ''}">
            <span>${i + 1}.</span>
            <span>${done ? `${p.icon} ${p.name} (${p.rakaat})` : '؟'}</span>
          </div>`;
        }).join('');

        const bank = document.createElement('div');
        bank.className = 'order-bank-grid';
        shuffledPrayers.forEach(p => {
          const done = p.i < prayerIdx;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'order-card-btn' + (done ? ' done' : '');
          btn.innerHTML = `<span class="order-card-icon">${p.icon}</span>
            <strong>${p.name}</strong>
            <small style="color:#ffd86b">${p.rakaat}</small>`;
          btn.onclick = () => {
            if (p.i === prayerIdx) {
              if (window.SoundFX) window.SoundFX.success();
              prayerIdx++;
              setFeedback(`🕌 أحسنت! ${p.name}: ${p.rakaat}`, 'good');
              draw();
              if (prayerIdx >= prayers.length) finish(cfg.successMsg);
            } else {
              mistakes++;
              if (window.SoundFX) window.SoundFX.wrong();
              btn.classList.add('shake');
              later(() => btn.classList.remove('shake'), 380);
              setFeedback('تذكّر ترتيب الصلوات مع حركة الشمس من الفجر حتى العشاء! 🌅', 'try');
            }
          };
          bank.appendChild(btn);
        });
        body.append(heading, slots, bank);
      }
    }
    draw();
  }

  /* ==================== 10. CHARITY & HONEST SCALE ==================== */
  function renderCharityScale(body, cfg) {
    const target = cfg.target || 12;
    const weights = cfg.weights || [];
    const used = weights.map(() => false);

    const stage = document.createElement('div');
    stage.className = 'scale-stage';
    body.appendChild(stage);

    function draw() {
      const current = weights.reduce((sum, w, i) => sum + (used[i] ? w.val : 0), 0);
      const diff = current - target;
      const tilt = Math.max(-14, Math.min(14, diff * 2.1));

      stage.innerHTML = `
        <div class="scale-beam-wrap">
          <div class="scale-beam" style="transform: rotate(${tilt}deg)"></div>
          <div class="scale-pans">
            <div class="scale-pan">
              <small>المطلوب بالعدل</small>
              <strong>⚖️ ${target} وحدة</strong>
            </div>
            <div class="scale-pan" style="border-color:${diff === 0 ? '#34d399' : '#e6a82e'}">
              <small>مجموع كفّتك</small>
              <strong>🧺 ${current} وحدة</strong>
            </div>
          </div>
        </div>
        <div class="weight-buttons" id="mg-scale-btns"></div>`;

      const wWrap = stage.querySelector('#mg-scale-btns');
      weights.forEach((w, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'weight-chip' + (used[i] ? ' used' : '');
        btn.textContent = `${used[i] ? '✓ ' : '+ '}${w.icon} ${w.label} (${w.val})`;
        btn.onclick = () => {
          if (window.SoundFX) window.SoundFX.click();
          used[i] = !used[i];
          draw();
        };
        wWrap.appendChild(btn);
      });

      if (current === target) {
        finish(cfg.successMsg);
      } else if (current > target) {
        setFeedback('الكفّة أثقل قليلاً! أزل عنصراً لتتساوى الكفّتان بالعدل ⚖️', 'try');
      } else {
        setFeedback(`أضف ما يكمل ${target - current} وحدة للوصول إلى ${target}!`, '');
      }
    }
    draw();
  }

  /* ==================== 11. ADAB / BR AL-WALIDAYN STORY SCENARIOS ==================== */
  function renderAdabStory(body, cfg) {
    const scenarios = cfg.scenarios || [];
    let idx = 0;

    function draw() {
      body.innerHTML = '';
      if (idx >= scenarios.length) {
        finish(cfg.successMsg);
        return;
      }
      const sc = scenarios[idx];
      const box = document.createElement('div');
      box.className = 'adhkar-moment-banner';
      box.innerHTML = `
        <div style="font-size:0.84rem;color:#9be8cf;font-weight:800">الموقف ${idx + 1} من ${scenarios.length}</div>
        <div class="moment-ic">${sc.icon || '💛'}</div>
        <h4>${sc.situation}</h4>`;

      const list = document.createElement('div');
      list.className = 'mg-options-list';
      sc.options.forEach((opt, oi) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mg-choice-btn';
        btn.textContent = opt;
        btn.onclick = () => {
          if (oi === sc.answer) {
            if (window.SoundFX) window.SoundFX.success();
            btn.classList.add('correct');
            list.querySelectorAll('button').forEach(b => b.disabled = true);
            setFeedback('💛 ' + sc.feedback, 'good');
            later(() => { idx++; draw(); }, 1250);
          } else {
            mistakes++;
            if (window.SoundFX) window.SoundFX.wrong();
            btn.classList.add('wrong');
            setFeedback('فكّر يا بطل: أي تصرّف يرضي الله ويُفرح قلب والديك؟ 💛', 'try');
          }
        };
        list.appendChild(btn);
      });
      body.append(box, list);
    }
    draw();
  }

  /* ==================== 12. DAILY ADHKAR CLOCK ==================== */
  function renderAdhkarClock(body, cfg) {
    const moments = cfg.moments || [];
    let idx = 0;

    function draw() {
      body.innerHTML = '';
      if (idx >= moments.length) {
        finish(cfg.successMsg);
        return;
      }
      const m = moments[idx];
      const banner = document.createElement('div');
      banner.className = 'adhkar-moment-banner';
      banner.innerHTML = `
        <div style="font-size:0.84rem;color:#9be8cf;font-weight:800">الذكر ${idx + 1} من ${moments.length}</div>
        <div class="moment-ic">${m.icon}</div>
        <h4>${m.moment}</h4>`;

      const list = document.createElement('div');
      list.className = 'mg-options-list';
      m.options.forEach((opt, oi) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mg-choice-btn';
        btn.style.fontFamily = 'var(--font-quran)';
        btn.style.fontSize = '1.16rem';
        btn.textContent = opt;
        btn.onclick = () => {
          if (oi === m.answer) {
            if (window.SoundFX) window.SoundFX.star();
            btn.classList.add('correct');
            list.querySelectorAll('button').forEach(b => b.disabled = true);
            setFeedback(`✨ أحسنت! حفظتَ هذا الذكر الجميل!`, 'good');
            later(() => { idx++; draw(); }, 950);
          } else {
            mistakes++;
            if (window.SoundFX) window.SoundFX.wrong();
            btn.classList.add('wrong');
            setFeedback('حاول اختيار الذكر المناسب لهذه اللحظة من اليوم! 🕰️', 'try');
          }
        };
        list.appendChild(btn);
      });
      body.append(banner, list);
    }
    draw();
  }

  /* ==================== 13. ECO RIVER CLEAN-UP ==================== */
  function renderEcoClean(body, cfg) {
    const goal = cfg.goal || 10;
    let cleaned = 0;
    let done = false;

    const hud = document.createElement('div');
    hud.className = 'eco-hud';
    const arena = document.createElement('div');
    arena.className = 'eco-arena';
    body.append(hud, arena);

    const trashIcons = ['🥤', '🛍️', '🥫', '📄'];
    const animalIcons = ['🦆', '🐟', '🐢'];
    const entities = [];

    function updateHud() {
      hud.innerHTML = `<span>🌿 إماطة الأذى: <strong>${cleaned} / ${goal}</strong></span>
        <span>🦆 احمِ البطّ والأسماك والسلاحف!</span>`;
    }

    function spawn(isTrash, startX) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'eco-item-btn ' + (isTrash ? 'trash' : 'animal');
      const icon = isTrash
        ? trashIcons[Math.floor(Math.random() * trashIcons.length)]
        : animalIcons[Math.floor(Math.random() * animalIcons.length)];
      btn.textContent = icon;
      const ent = {
        el: btn,
        isTrash,
        x: startX !== undefined ? startX : -12,
        y: 22 + Math.random() * 58,
        speed: (isTrash ? 0.16 : 0.12) + Math.random() * 0.12,
        phase: Math.random() * Math.PI * 2,
        alive: true
      };
      btn.onclick = () => {
        if (!ent.alive || done) return;
        if (ent.isTrash) {
          ent.alive = false;
          btn.remove();
          cleaned++;
          if (window.SoundFX) window.SoundFX.water();
          updateHud();
          setFeedback(`🌿 ممتاز! إماطة الأذى صدقة (${cleaned}/${goal})!`, 'good');
          if (cleaned >= goal) {
            done = true;
            finish(cfg.successMsg);
          } else {
            spawn(true, -8);
          }
        } else {
          mistakes++;
          if (window.SoundFX) window.SoundFX.wrong();
          setFeedback('رفقاً بالحيوانات! 🦆 لا تنقر على البطّ والأسماك، بل التقط النفايات فقط!', 'try');
        }
      };
      arena.appendChild(btn);
      entities.push(ent);
    }

    updateHud();
    for (let i = 0; i < 6; i++) spawn(true, 10 + i * 15);
    for (let i = 0; i < 4; i++) spawn(false, 15 + i * 22);

    let last = performance.now();
    function tick(now) {
      if (done || !activeGame) return;
      const dt = Math.min(48, now - last);
      last = now;
      entities.forEach(e => {
        if (!e.alive) return;
        e.x += e.speed * (dt / 16);
        if (e.x > 106) {
          e.x = -10;
          e.y = 22 + Math.random() * 58;
        }
        const bob = Math.sin(now * 0.004 + e.phase) * 3.5;
        e.el.style.left = e.x + '%';
        e.el.style.top = (e.y + bob) + '%';
      });
      animFrames.push(requestAnimationFrame(tick));
    }
    animFrames.push(requestAnimationFrame(tick));
  }

  /* ==================== 14. ZELLIJ BROTHERHOOD MOSAIC ==================== */
  function renderZellijStar(body, cfg) {
    const count = cfg.tiles || 6;
    const virtues = cfg.virtues || [];
    const angles = Array.from({ length: count }, (_, i) => ((i % 3) + 1) * 90);
    const grid = document.createElement('div');
    grid.className = 'zellij-grid';
    grid.style.gridTemplateColumns = `repeat(${count === 6 ? 3 : 2}, auto)`;
    body.appendChild(grid);

    const tileSvg = `
      <svg viewBox="0 0 80 80" width="76" height="76">
        <rect x="4" y="4" width="72" height="72" rx="12" fill="#0f3c4c" stroke="#ffd86b" stroke-width="2.2"/>
        <path d="M40 8 L40 40 L72 40" fill="none" stroke="#22c595" stroke-width="9" stroke-linecap="round"/>
        <path d="M40 8 L40 40 L72 40" fill="none" stroke="#ffe58f" stroke-width="3" stroke-linecap="round"/>
        <polygon points="40,14 47,26 33,26" fill="#ffd86b"/>
        <circle cx="40" cy="40" r="8" fill="#ffd86b"/>
      </svg>`;

    function draw() {
      grid.innerHTML = '';
      let allAligned = true;
      angles.forEach((ang, idx) => {
        const ok = (ang % 360) === 0;
        if (!ok) allAligned = false;
        const wrap = document.createElement('div');
        wrap.style.textAlign = 'center';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'zellij-tile-btn' + (ok ? ' aligned' : '');
        btn.innerHTML = `<div style="transform:rotate(${ang}deg);transition:transform 0.22s ease;display:flex">${tileSvg}</div>`;
        btn.onclick = () => {
          if (window.SoundFX) window.SoundFX.click();
          angles[idx] = (angles[idx] + 90) % 360;
          draw();
        };
        const lbl = document.createElement('div');
        lbl.style.cssText = 'font-size:0.8rem;font-weight:800;margin-top:4px;color:' + (ok ? '#7ef7ca' : '#ffd86b');
        lbl.textContent = virtues[idx] || '';
        wrap.append(btn, lbl);
        grid.appendChild(wrap);
      });
      if (allAligned) finish(cfg.successMsg);
    }
    draw();
  }

  /* ==================== 15. GOLDEN LANTERN MELODY FINALE ==================== */
  function renderLanternMelody(body, cfg) {
    const seq = cfg.sequence || [0, 2, 1, 3, 0];
    const lanterns = [
      { bg: '#d97706', freq: 392.00, icon: '🏮', label: 'التزكية' },
      { bg: '#0d9488', freq: 440.00, icon: '🕌', label: 'العبادة' },
      { bg: '#2563eb', freq: 523.25, icon: '✨', label: 'الاقتداء' },
      { bg: '#9333ea', freq: 587.33, icon: '👑', label: 'الأخلاق' }
    ];
    let step = 0;
    let demoing = true;

    const wrap = document.createElement('div');
    wrap.style.textAlign = 'center';
    const row = document.createElement('div');
    row.className = 'memory-lanterns';
    const btns = [];

    lanterns.forEach((l, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mem-lantern';
      b.style.background = `linear-gradient(180deg, ${l.bg}, #0a2030)`;
      b.style.color = '#fff8dc';
      b.innerHTML = `<span>${l.icon}</span><small style="font-size:0.78rem;font-weight:800">${l.label}</small>`;
      b.onclick = () => {
        if (demoing) return;
        flash(idx);
        if (idx === seq[step]) {
          step++;
          if (step >= seq.length) {
            demoing = true;
            finish(cfg.successMsg);
          } else {
            setFeedback(`✨ ممتاز! (${step} / ${seq.length}) واصل العزف!`, 'good');
          }
        } else {
          mistakes++;
          if (window.SoundFX) window.SoundFX.wrong();
          step = 0;
          setFeedback('راقب لحن الفوانيس مرة أخرى ثم أعد المحاولة! 🏮', 'try');
          later(playDemo, 900);
        }
      };
      btns.push(b);
      row.appendChild(b);
    });

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'btn btn-sm btn-indigo';
    replayBtn.textContent = '🔁 أعد عرض اللحن';
    replayBtn.onclick = () => { if (!demoing) playDemo(); };

    wrap.append(row, replayBtn);
    body.appendChild(wrap);

    function flash(idx) {
      const b = btns[idx];
      if (!b) return;
      b.classList.add('lit');
      if (window.SoundFX) window.SoundFX.note(lanterns[idx].freq);
      later(() => b.classList.remove('lit'), 380);
    }

    function playDemo() {
      demoing = true;
      step = 0;
      setFeedback('👀 راقب الفوانيس الأربعة واستمع للحن النور...', 'try');
      seq.forEach((lIdx, i) => {
        later(() => flash(lIdx), 550 + i * 620);
      });
      later(() => {
        demoing = false;
        setFeedback('✨ دورك الآن! اضغط على الفوانيس بالترتيب نفسه!', 'good');
      }, 650 + seq.length * 620);
    }

    playDemo();
  }

  return { open, close, showHint, speakInstruction, skipForOneStar };
})();
