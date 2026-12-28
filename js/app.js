/* =========================================================================
   app.js — «ثلاثية حديقة النور» Master UI, Persistence, Story Theatre,
   Trilogy Hub, Journey Map, Journal & Certificate, Quiz Arena & Controls
   ========================================================================= */

(function () {
  const SAVE_KEY = 'garden_of_light_islamic_v1';

  const defaultSave = () => ({
    hero: 'youssef',
    heroName: '',
    outfit: 'emerald',
    completed: [],
    stars: {},
    deeds: 0,
    deedStages: [],
    quizBest: 0,
    teacherUnlock: false,
    autoRead: false,
    lowGfx: false,
    badgesUnlocked: []
  });

  let state = loadSave();
  let activeScreen = 'title';
  let mapBookId = 1;
  let selectedStageId = 'b1-s1';
  let currentStage = null;
  let dailyWisdomIdx = Math.floor(Math.random() * window.DAILY_WISDOMS.length);

  // Dialogue state
  let dlgLines = [];
  let dlgIdx = 0;
  let dlgDoneCb = null;

  // Quiz state
  let quizCat = 'all';
  let quizRound = [];
  let quizIdx = 0;
  let quizScore = 0;

  // Timers
  let toastTimer = null;
  let bannerTimer = null;
  let arrivalTimer = null;

  const $ = id => document.getElementById(id);

  /* ==================== PERSISTENCE ==================== */
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      return {
        ...defaultSave(),
        ...parsed,
        completed: Array.isArray(parsed.completed) ? parsed.completed : [],
        stars: parsed.stars || {},
        deedStages: Array.isArray(parsed.deedStages) ? parsed.deedStages : [],
        badgesUnlocked: Array.isArray(parsed.badgesUnlocked) ? parsed.badgesUnlocked : []
      };
    } catch {
      return defaultSave();
    }
  }

  function saveState() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
  }

  function getHeroName() {
    const clean = (state.heroName || '').trim();
    if (clean) return clean;
    return state.hero === 'amina' ? 'مريم' : 'يوسف';
  }

  function fmt(str) {
    return String(str || '').replace(/\{HERO\}/g, getHeroName());
  }

  function totalStars() {
    return Object.values(state.stars || {}).reduce((a, b) => a + b, 0);
  }

  function getRank() {
    const done = state.completed.length;
    if (done >= 18) return 'حارس حديقة النور الأكبر 👑';
    if (done >= 12) return 'فارس الأخلاق والعبادة 🧭';
    if (done >= 6)  return 'حافظ شجرة الإيمان 🌳';
    if (done >= 2)  return 'مستكشف أنوار القرآن ✨';
    return 'طالب نور صغير 🌙';
  }

  function isStageUnlocked(stage) {
    if (state.teacherUnlock) return true;
    const idx = window.ALL_STAGES.findIndex(s => s.id === stage.id);
    if (idx <= 0) return true;
    const prev = window.ALL_STAGES[idx - 1];
    return state.completed.includes(prev.id);
  }

  function isBookUnlocked(bookId) {
    if (state.teacherUnlock || bookId === 1) return true;
    const prevBook = window.ISLAMIC_BOOKS.find(b => b.id === bookId - 1);
    if (!prevBook) return true;
    return prevBook.stages.every(st => state.completed.includes(st.id));
  }

  function getNextPlayableStage() {
    const firstUnfinished = window.ALL_STAGES.find(st => !state.completed.includes(st.id));
    return firstUnfinished || window.ALL_STAGES[window.ALL_STAGES.length - 1];
  }

  /* ==================== STARRY BACKDROP ==================== */
  function drawStarryBackdrop() {
    const c = $('bg-stars-canvas');
    if (!c) return;
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    const count = Math.min(130, Math.floor((c.width * c.height) / 11000));
    for (let i = 0; i < count; i++) {
      const x = Math.random() * c.width;
      const y = Math.random() * c.height;
      const r = 0.6 + Math.random() * 1.8;
      g.fillStyle = i % 5 === 0 ? 'rgba(255, 224, 130, 0.72)' : 'rgba(220, 248, 255, 0.45)';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  function showAchievement(msg) {
    const el = $('achievement-banner');
    if (!el) return;
    el.textContent = fmt(msg);
    el.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => el.classList.remove('show'), 3600);
  }

  function showGameToast(msg) {
    const el = $('game-toast');
    if (!el) return;
    el.textContent = fmt(msg);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function checkNewBadges() {
    let newlyEarned = null;
    window.ISLAMIC_BADGES.forEach(b => {
      if (b.check(state) && !state.badgesUnlocked.includes(b.id)) {
        state.badgesUnlocked.push(b.id);
        newlyEarned = b;
      }
    });
    if (newlyEarned) {
      saveState();
      showAchievement(`🏆 وسام جديد مفتوح: ${newlyEarned.icon} ${newlyEarned.title}!`);
    }
  }

  /* ==================== SCREEN NAVIGATION ==================== */
  function showScreen(name) {
    activeScreen = name;
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('screen-active'));
    const target = $('screen-' + name);
    if (target) target.classList.add('screen-active');

    document.querySelectorAll('.topbar-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.nav === name);
    });

    if (window.TitleHero3D) window.TitleHero3D.setActive(name === 'title');
    if (window.IslamicWorld3D) window.IslamicWorld3D.setActive(name === 'game');

    if (name === 'title') {
      if (window.SoundFX) window.SoundFX.setMusicMode('title');
      renderTitle();
    } else if (name === 'trilogy') {
      if (window.SoundFX) window.SoundFX.setMusicMode('title');
      renderTrilogy();
    } else if (name === 'map') {
      if (window.SoundFX) window.SoundFX.setMusicMode('courtyard');
      renderMap();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  /* ==================== SCREEN 1: TITLE DASHBOARD ==================== */
  function renderOutfitsInto(containerId) {
    const wrap = $(containerId);
    if (!wrap) return;
    const earnedStars = totalStars();
    wrap.innerHTML = '';
    window.HERO_OUTFITS.forEach(o => {
      const unlocked = state.teacherUnlock || earnedStars >= o.unlockStars;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'outfit-btn' + (state.outfit === o.id ? ' selected' : '') + (!unlocked ? ' locked' : '');
      btn.innerHTML = `
        <span class="outfit-swatch" style="background:${o.swatch}"></span>
        <div>
          <div>${o.name}</div>
          <small style="color:#9be8cf;font-size:0.74rem">${unlocked ? (state.outfit === o.id ? '✓ مختار' : 'متاح') : `🔒 ${o.unlockStars} نجمة`}</small>
        </div>`;
      btn.onclick = () => {
        if (window.SoundFX) window.SoundFX.unlock();
        if (!unlocked) {
          if (window.SoundFX) window.SoundFX.wrong();
          showAchievement(`⭐ اجمع ${o.unlockStars} نجمة لفتح «${o.name}»!`);
          return;
        }
        if (window.SoundFX) window.SoundFX.click();
        state.outfit = o.id;
        saveState();
        syncHeroVisuals();
        renderOutfitsInto('outfit-picker');
        renderOutfitsInto('pause-outfit-picker');
      };
      wrap.appendChild(btn);
    });
  }

  function syncHeroVisuals() {
    const hName = getHeroName();
    $('hero-name-preview').textContent = `مرحباً يا ${hName}! 🌟`;
    $('title-active-avatar').innerHTML = window.GamePortraits.get(state.hero, state.outfit);
    $('title-avatar-youssef').innerHTML = window.GamePortraits.get('youssef', state.outfit);
    $('title-avatar-amina').innerHTML = window.GamePortraits.get('amina', state.outfit);
    $('map-hero-mini').innerHTML = window.GamePortraits.get(state.hero, state.outfit);
    $('map-hero-name').textContent = hName;

    document.querySelectorAll('.hero-card').forEach(c => {
      c.classList.toggle('selected', c.dataset.hero === state.hero);
    });
    document.querySelectorAll('.name-chip').forEach(ch => {
      ch.classList.toggle('active', ch.dataset.name === state.heroName);
    });

    if (window.TitleHero3D) window.TitleHero3D.setHero(state.hero, state.outfit);
    if (window.IslamicWorld3D) window.IslamicWorld3D.setHeroAppearance(state.hero, state.outfit);
  }

  function renderDailyWisdom() {
    const w = window.DAILY_WISDOMS[dailyWisdomIdx % window.DAILY_WISDOMS.length];
    $('daily-wisdom-text').textContent = w.ar;
    $('daily-wisdom-meaning').textContent = w.meaning;
    $('daily-wisdom-source').textContent = w.src;
  }

  function renderTitle() {
    $('title-emblem-slot').innerHTML = window.GamePortraits.emblemSVG();
    $('title-avatar-hoopoe').innerHTML = window.GamePortraits.get('hoopoe');
    $('input-hero-name').value = state.heroName || '';

    const done = state.completed.length;
    const stars = totalStars();
    $('title-progress-summary').textContent = `🕌 ${done}/18 مرحلة مكتملة • ⭐ ${stars}/54 نجمة • 💛 ${state.deeds || 0} عمل خير`;

    if (done > 0) {
      $('btn-play-label').textContent = `تابع مغامرتك يا ${getHeroName()}! ✨`;
      const nextSt = getNextPlayableStage();
      $('btn-quick-resume').classList.remove('hidden');
      $('quick-resume-label').textContent = `⚡ العب مباشرة: المرحلة ${nextSt.num} (${nextSt.title})`;
    } else {
      $('btn-play-label').textContent = 'بسم الله! ابدأ المغامرة!';
      $('btn-quick-resume').classList.add('hidden');
    }

    syncHeroVisuals();
    renderOutfitsInto('outfit-picker');
    renderDailyWisdom();
  }

  /* ==================== SCREEN 2: TRILOGY BOOKSHELF ==================== */
  function renderTrilogy() {
    const relicsBar = $('trilogy-relics-bar');
    relicsBar.innerHTML = window.ISLAMIC_BOOKS.map(b => {
      const doneCount = b.stages.filter(st => state.completed.includes(st.id)).length;
      const awakened = doneCount >= b.stages.length;
      return `
        <div class="relic-slot ${awakened ? 'awakened' : ''}">
          <span class="relic-icon-big">${b.relicIcon}</span>
          <div class="relic-meta">
            <strong>${b.relicName}</strong>
            <small>${awakened ? '✨ أثر مستيقظ ومضيء!' : `أكمل الكتاب ${b.id} (${doneCount}/${b.stages.length})`}</small>
          </div>
        </div>`;
    }).join('');

    const grid = $('trilogy-books-grid');
    grid.innerHTML = '';
    window.ISLAMIC_BOOKS.forEach(b => {
      const open = isBookUnlocked(b.id);
      const doneCount = b.stages.filter(st => state.completed.includes(st.id)).length;
      const pct = Math.round((doneCount / b.stages.length) * 100);
      const card = document.createElement('article');
      card.className = 'book-shelf-card' + (open ? '' : ' locked');
      card.innerHTML = `
        <div class="book-cover-stage" style="background:${b.accent.replace('90deg', '135deg')}22">
          <span class="book-status-badge">${doneCount >= b.stages.length ? '✅ مكتمل' : (open ? `📖 مفتوح (${doneCount}/${b.stages.length})` : '🔒 أكمل الكتاب السابق')}</span>
          <div class="book-cover-svg-wrap">${window.GamePortraits.bookCoverSVG(b.id)}</div>
        </div>
        <div class="book-card-body">
          <h3>الكتاب ${b.id}: ${b.title}</h3>
          <p class="book-card-desc">${fmt(b.desc)}</p>
          <ul class="book-highlights">${b.highlights.map(h => `<li>${h}</li>`).join('')}</ul>
          <div class="book-progress-bar-wrap">
            <div class="book-progress-track"><div class="book-progress-fill" style="width:${pct}%"></div></div>
            <span>${doneCount}/${b.stages.length}</span>
          </div>
          <button type="button" class="btn ${open ? 'btn-gold' : 'btn-subtle'} full-width" data-open-book="${b.id}">
            ${open ? (doneCount > 0 ? '✨ تابع هذا الكتاب' : '📖 افتح الكتاب وابدأ!') : '🔒 أكمل الكتاب السابق (أو فعّل وضع المعلّم)'}
          </button>
        </div>`;

      card.querySelector('[data-open-book]').onclick = () => {
        if (window.SoundFX) window.SoundFX.unlock();
        if (!open) {
          if (window.SoundFX) window.SoundFX.wrong();
          showAchievement('🔒 أكمل الكتاب السابق أو فعّل «فتح كل المراحل» من ركن الآباء والمعلّمين!');
          return;
        }
        if (window.SoundFX) window.SoundFX.click();
        mapBookId = b.id;
        const firstInBook = b.stages.find(st => !state.completed.includes(st.id)) || b.stages[0];
        selectedStageId = firstInBook.id;
        showScreen('map');
      };
      grid.appendChild(card);
    });
  }

  /* ==================== SCREEN 3: JOURNEY MAP ==================== */
  function renderMap() {
    $('map-hero-mini').innerHTML = window.GamePortraits.get(state.hero, state.outfit);
    $('map-hero-name').textContent = getHeroName();
    $('map-hero-rank').textContent = getRank();
    $('map-pearls-count').textContent = state.completed.length;
    $('map-stars-count').textContent = totalStars();
    $('map-deeds-count').textContent = state.deeds || 0;
    $('map-badges-count').textContent = window.ISLAMIC_BADGES.filter(b => b.check(state)).length;

    const btnUnlock = $('btn-toggle-teacher-unlock');
    btnUnlock.textContent = state.teacherUnlock ? '🔓 كل المراحل مفتوحة' : '🔓 فتح كل المراحل';

    document.querySelectorAll('.book-tab').forEach(t => {
      t.classList.toggle('active', Number(t.dataset.book) === mapBookId);
    });

    const book = window.ISLAMIC_BOOKS.find(b => b.id === mapBookId) || window.ISLAMIC_BOOKS[0];
    const doneInBook = book.stages.filter(st => state.completed.includes(st.id)).length;
    $('map-book-badge').textContent = `الكتاب ${book.id} • ${book.relicIcon} ${book.relicName}`;
    $('map-book-title').textContent = book.title;
    $('map-book-progress').textContent = `${doneInBook} / ${book.stages.length} مراحل`;

    // Ensure selected stage belongs to current map book
    if (!book.stages.some(st => st.id === selectedStageId)) {
      selectedStageId = (book.stages.find(st => !state.completed.includes(st.id)) || book.stages[0]).id;
    }

    const wrap = $('journey-path-wrap');
    wrap.innerHTML = '';
    book.stages.forEach(st => {
      const unlocked = isStageUnlocked(st);
      const done = state.completed.includes(st.id);
      const stStars = state.stars[st.id] || 0;
      const starStr = '⭐'.repeat(stStars) + '☆'.repeat(3 - stStars);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'journey-node-card'
        + (st.id === selectedStageId ? ' selected' : '')
        + (done ? ' done' : '')
        + (!unlocked ? ' locked' : '');
      card.innerHTML = `
        <div class="node-disc">
          <span class="node-num">${st.num}</span>
          <span>${unlocked ? st.icon : '🔒'}</span>
        </div>
        <div class="node-meta">
          <strong>${st.title}</strong>
          <small>${st.place}</small>
          <div class="node-stars">${done ? starStr : (unlocked ? '✨ جاهزة للعب' : '🔒 مغلقة')}</div>
        </div>`;
      card.onclick = () => {
        if (window.SoundFX) window.SoundFX.click();
        selectedStageId = st.id;
        renderMap();
      };
      wrap.appendChild(card);
    });

    renderStagePreview(window.ALL_STAGES.find(s => s.id === selectedStageId) || book.stages[0]);
  }

  function renderStagePreview(stage) {
    const unlocked = isStageUnlocked(stage);
    const stStars = state.stars[stage.id] || 0;
    $('preview-stage-num').textContent = `المرحلة ${stage.num} من 18`;
    $('preview-stage-stars').textContent = '⭐'.repeat(stStars) + '☆'.repeat(3 - stStars);
    $('preview-domain-pill').textContent = stage.domain;
    $('preview-stage-title').textContent = stage.title;
    $('preview-stage-place').textContent = '📍 ' + stage.place;
    $('preview-stage-desc').textContent = fmt(stage.desc);
    $('preview-lesson-topic').textContent = stage.lessonTopic;
    $('preview-game-topic').textContent = stage.gameTopic;

    const btn = $('btn-enter-stage');
    btn.disabled = !unlocked;
    $('btn-enter-stage-text').textContent = unlocked ? 'انطلق في هذه المرحلة! 🕌' : 'أكمل المرحلة السابقة أولاً 🔒';
    btn.onclick = () => {
      if (!unlocked) return;
      if (window.SoundFX) window.SoundFX.unlock();
      startStage(stage);
    };
  }

  /* ==================== SCREEN 4: 3D STAGE GAMEPLAY ==================== */
  function startStage(stage) {
    currentStage = stage;
    selectedStageId = stage.id;
    mapBookId = stage.bookId;

    $('hud-stage-name').textContent = `${stage.num}. ${stage.title}`;
    $('hud-stage-objective').textContent = `اجمع النجوم، أشعل الفوانيس، وتحدّث مع المرشد لبدء «${stage.gameTopic}»!`;
    $('hud-hoopoe-avatar').innerHTML = window.GamePortraits.get('hoopoe');
    $('hoopoe-bubble').classList.add('hidden');
    $('hud-deed-pill').classList.remove('done');

    showScreen('game');
    if (window.SoundFX) window.SoundFX.setMusicMode(stage.music || 'courtyard');
    window.IslamicWorld3D.loadStage(stage, state.hero, state.outfit);

    // Arrival Banner
    const arr = $('stage-arrival-banner');
    arr.textContent = `${stage.icon} ${stage.place} — ${stage.title}`;
    arr.classList.add('show');
    clearTimeout(arrivalTimer);
    arrivalTimer = setTimeout(() => arr.classList.remove('show'), 3200);

    // Show intro story dialogue smoothly on stage entry
    openDialogue(stage.intro, () => {
      showGameToast(`✨ تجوّل في الساحة يا ${getHeroName()} ثم تحدّث مع المرشد أو اضغط «✨ التحدّي»!`);
    }, '📖 بداية المغامرة');
  }

  function updateStageHud(metrics) {
    $('hud-stars').textContent = `${metrics.stars}/3`;
    $('hud-lanterns').textContent = `${metrics.lanterns}/3`;
    $('hud-deed').textContent = `${metrics.deed}/1`;
    $('hud-deed-pill').classList.toggle('done', metrics.deed > 0);
    const pct = Math.round(((metrics.stars + metrics.lanterns + metrics.deed) / 7) * 100);
    $('hud-progress-fill').style.width = pct + '%';
  }

  function openStageChallenge(stage) {
    if (!stage) return;
    window.IslamicMiniGames.open(stage.game, {
      getHeroName,
      onComplete: result => {
        onStageVictory(stage, result);
      }
    });
  }

  function onStageVictory(stage, result) {
    const metrics = window.IslamicWorld3D.getMetrics();
    let earnedStars = result.skipped ? 1 : result.stars;
    if (!result.skipped && (metrics.stars >= 2 || metrics.lanterns >= 2 || metrics.deed >= 1)) {
      earnedStars = 3;
    }

    if (!state.completed.includes(stage.id)) state.completed.push(stage.id);
    state.stars[stage.id] = Math.max(state.stars[stage.id] || 0, earnedStars);
    saveState();
    checkNewBadges();

    // Play Win Dialogue first, then open Victory & Wisdom Card!
    openDialogue(stage.win || [], () => {
      showVictoryModal(stage, earnedStars);
    }, '🌟 إضاءة اللؤلؤة');
  }

  function showVictoryModal(stage, earnedStars) {
    const praises = [
      `بارك الله فيك يا ${getHeroName()}! الحمد لله! 🌟`,
      `ما شاء الله يا ${getHeroName()}! قلبك مليء بالعلم والنور! ✨`,
      `أحسنت جداً يا ${getHeroName()}! زادت حديقة النور إشراقاً بك! 🌙`
    ];
    $('victory-praise').textContent = praises[stage.num % praises.length];
    $('victory-title').textContent = `أُضيئت اللؤلؤة #${stage.num}: ${stage.title}!`;
    $('victory-stars').textContent = '⭐'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars);

    $('victory-pearl-ar').textContent = stage.pearl.ar;
    $('victory-pearl-meaning').textContent = stage.pearl.meaning;
    $('victory-pearl-src').textContent = stage.pearl.src;
    $('victory-practice-text').textContent = fmt(stage.practice);
    $('victory-dua-word').textContent = '🤲 ' + stage.dua.word;
    $('victory-dua-example').textContent = stage.dua.example;
    $('victory-clue-text').textContent = fmt(stage.clue);

    const idx = window.ALL_STAGES.findIndex(s => s.id === stage.id);
    const nextStage = window.ALL_STAGES[idx + 1] || null;
    const nextBtn = $('btn-victory-next');
    if (nextStage) {
      nextBtn.textContent = `✨ إلى المرحلة ${nextStage.num}: ${nextStage.title}`;
      nextBtn.onclick = () => {
        $('overlay-victory').classList.add('hidden');
        if (window.VoiceReader) window.VoiceReader.stop();
        startStage(nextStage);
      };
    } else {
      nextBtn.textContent = '🏆 اعرض شهادتك في دفتر النور!';
      nextBtn.onclick = () => {
        $('overlay-victory').classList.add('hidden');
        if (window.VoiceReader) window.VoiceReader.stop();
        showScreen('trilogy');
        openJournal('badges');
      };
    }

    $('btn-victory-speak-pearl').onclick = () => {
      if (window.VoiceReader) window.VoiceReader.speak(stage.pearl.ar + '. ' + stage.pearl.meaning, 'grandpa');
    };

    $('overlay-victory').classList.remove('hidden');
    launchVictoryConfetti();
  }

  function launchVictoryConfetti() {
    const c = $('victory-confetti-canvas');
    if (!c) return;
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    const g = c.getContext('2d');
    const cols = ['#ffd86b', '#34d399', '#38bdf8', '#f59e0b', '#c084fc', '#fff6cf'];
    const bits = Array.from({ length: 70 }, () => ({
      x: Math.random() * c.width,
      y: -20 - Math.random() * 140,
      vx: (Math.random() - 0.5) * 3.5,
      vy: 2.5 + Math.random() * 4,
      size: 6 + Math.random() * 6,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.2,
      col: cols[Math.floor(Math.random() * cols.length)]
    }));
    let frames = 0;
    function step() {
      if ($('overlay-victory').classList.contains('hidden') || frames++ > 150) {
        g.clearRect(0, 0, c.width, c.height);
        return;
      }
      g.clearRect(0, 0, c.width, c.height);
      bits.forEach(b => {
        b.x += b.vx; b.y += b.vy; b.rot += b.vr;
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.rot);
        g.fillStyle = b.col;
        g.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * 0.6);
        g.restore();
      });
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ==================== STORY DIALOGUE THEATRE ==================== */
  function openDialogue(lines, onDone, badge = '📖 حكاية النور') {
    if (!lines || !lines.length) {
      if (onDone) onDone();
      return;
    }
    dlgLines = lines;
    dlgIdx = 0;
    dlgDoneCb = onDone;
    $('dialogue-badge').textContent = badge;
    $('overlay-dialogue').classList.remove('hidden');
    renderDialogueLine();
  }

  function renderDialogueLine() {
    const [spKey, rawText] = dlgLines[dlgIdx];
    const sp = window.ISLAMIC_SPEAKERS[spKey] || window.ISLAMIC_SPEAKERS.grandpa;
    const portraitKey = sp.portrait === 'hero' ? state.hero : sp.portrait;
    const text = fmt(rawText);

    $('dialogue-portrait').innerHTML = window.GamePortraits.get(portraitKey, state.outfit);
    $('dialogue-speaker-name').textContent = fmt(sp.name);
    $('dialogue-text').textContent = text;
    $('dialogue-progress').textContent = `${dlgIdx + 1} / ${dlgLines.length}`;
    $('btn-dialogue-next').textContent = dlgIdx >= dlgLines.length - 1 ? 'متابعة ✨' : 'التالي ◀';

    if (state.autoRead && window.VoiceReader) {
      window.VoiceReader.speak(text, spKey === 'hero' ? state.hero : spKey);
    }
  }

  function closeDialogue() {
    $('overlay-dialogue').classList.add('hidden');
    if (window.VoiceReader) window.VoiceReader.stop();
    const cb = dlgDoneCb;
    dlgDoneCb = null;
    if (cb) cb();
  }

  /* ==================== JOURNAL & VISUAL ISLAMIC GUIDE ==================== */
  function openJournal(tab = 'pearls') {
    $('overlay-journal').classList.remove('hidden');
    const done = state.completed.length;
    const stars = totalStars();
    const earnedBadges = window.ISLAMIC_BADGES.filter(b => b.check(state)).length;
    $('journal-stats-strip').innerHTML = `
      <span class="stat-pill">💎 ${done} / 18 لؤلؤة</span>
      <span class="stat-pill">⭐ ${stars} / 54 نجمة</span>
      <span class="stat-pill">💛 ${state.deeds || 0} عمل خير</span>
      <span class="stat-pill">🏆 ${earnedBadges} / ${window.ISLAMIC_BADGES.length} وسام</span>`;
    renderJournalTab(tab);
  }

  function renderJournalTab(tab) {
    document.querySelectorAll('.journal-tab').forEach(b => b.classList.toggle('active', b.dataset.jtab === tab));
    const host = $('journal-content');
    host.innerHTML = '';

    if (tab === 'pearls') {
      const grid = document.createElement('div');
      grid.className = 'journal-grid';
      window.ALL_STAGES.forEach(st => {
        const unlocked = state.teacherUnlock || state.completed.includes(st.id);
        const card = document.createElement('div');
        card.className = 'j-card ' + (unlocked ? 'parch' : 'locked');
        card.innerHTML = unlocked ? `
          <div class="j-card-top">
            <strong style="color:#0e6b52">${st.icon} ${st.num}. ${st.title}</strong>
            <button type="button" class="btn btn-xs btn-emerald" data-speak-pearl="${st.id}">🔊</button>
          </div>
          <p class="quran-verse" style="font-size:1.12rem">${st.pearl.ar}</p>
          <p style="margin:0;font-size:0.86rem;color:#473322">${st.pearl.meaning}</p>
          <small class="pearl-source">${st.pearl.src}</small>`
          : `<strong>🔒 اللؤلؤة #${st.num} — ${st.title}</strong><small style="color:#9ec0cc">أكمل هذه المرحلة لتفتح لؤلؤتها من القرآن والسنّة!</small>`;
        grid.appendChild(card);
      });
      host.appendChild(grid);
      host.querySelectorAll('[data-speak-pearl]').forEach(btn => {
        btn.onclick = () => {
          const st = window.ALL_STAGES.find(s => s.id === btn.dataset.speakPearl);
          if (st && window.VoiceReader) window.VoiceReader.speak(st.pearl.ar + '. ' + st.pearl.meaning, 'grandpa');
        };
      });
    } else if (tab === 'adhkar') {
      const grid = document.createElement('div');
      grid.className = 'journal-grid';
      window.ALL_STAGES.forEach(st => {
        const unlocked = state.teacherUnlock || state.completed.includes(st.id);
        const card = document.createElement('div');
        card.className = 'j-card' + (unlocked ? '' : ' locked');
        card.innerHTML = unlocked ? `
          <div class="j-card-top">
            <strong style="color:#ffd86b">🤲 ${st.title}</strong>
            <button type="button" class="btn btn-xs btn-emerald" data-speak-dua="${st.id}">🔊</button>
          </div>
          <p style="font-family:var(--font-quran);font-size:1.22rem;margin:4px 0;color:#fff6cf">${st.dua.word}</p>
          <small style="color:#bfe8ef;line-height:1.5">${st.dua.example}</small>`
          : `<strong>🔒 ذكر المرحلة #${st.num}</strong><small style="color:#9ec0cc">أكمل المرحلة لحفظ هذا الذكر في حصنك!</small>`;
        grid.appendChild(card);
      });
      host.appendChild(grid);
      host.querySelectorAll('[data-speak-dua]').forEach(btn => {
        btn.onclick = () => {
          const st = window.ALL_STAGES.find(s => s.id === btn.dataset.speakDua);
          if (st && window.VoiceReader) window.VoiceReader.speak(st.dua.word + '. ' + st.dua.example, 'khadija');
        };
      });
    } else if (tab === 'guide') {
      const g = window.ISLAMIC_QUICK_GUIDE;
      host.innerHTML = `
        <div class="guide-section-box">
          <h3>💧 خطوات الوضوء الصحيح (8 خطوات بالترتيب)</h3>
          <div class="guide-steps-row">${g.wudu.map(w => `<div class="guide-step-chip"><strong>${w.n}. ${w.t}</strong><small>${w.d}</small></div>`).join('')}</div>
        </div>
        <div class="guide-section-box">
          <h3>🕌 الصلوات الخمس المفروضة وعدد ركعاتها</h3>
          <div class="guide-steps-row">${g.prayers.map(p => `<div class="guide-step-chip"><strong>${p.icon} ${p.t}</strong><small>${p.d}</small></div>`).join('')}</div>
        </div>
        <div class="guide-section-box">
          <h3>🏛️ أركان الإسلام الخمسة • ✨ أركان الإيمان الستة</h3>
          <div class="guide-steps-row">
            <div class="guide-step-chip"><strong>🏛️ أركان الإسلام (5)</strong><small>${g.pillarsIslam.join(' • ')}</small></div>
            <div class="guide-step-chip"><strong>✨ أركان الإيمان (6)</strong><small>${g.pillarsIman.join(' • ')}</small></div>
          </div>
        </div>`;
    } else if (tab === 'clues') {
      const grid = document.createElement('div');
      grid.className = 'journal-grid';
      window.ALL_STAGES.forEach(st => {
        const unlocked = state.completed.includes(st.id);
        const card = document.createElement('div');
        card.className = 'j-card' + (unlocked ? '' : ' locked');
        card.innerHTML = unlocked
          ? `<strong style="color:#ffd86b">🔍 ${st.icon} المرحلة ${st.num}</strong><p style="margin:4px 0 0;font-size:0.9rem;line-height:1.55">${fmt(st.clue)}</p>`
          : `<strong>🔒 دليل غامض #${st.num}</strong><small style="color:#9ec0cc">أكمل المرحلة ${st.num} لكشف هذا الدليل!</small>`;
        grid.appendChild(card);
      });
      host.appendChild(grid);
    } else if (tab === 'badges') {
      const certReady = state.completed.length >= 6;
      const certHtml = `
        <div class="certificate-box">
          <div>✨🌙🕌🌙✨</div>
          <h3>شهادة تقدير من «ثلاثية حديقة النور»</h3>
          <div class="certificate-hero">${getHeroName()}</div>
          <p style="margin:6px 0;font-weight:700">
            ${state.completed.length >= 18
              ? 'أتمّ بفضل الله جميع الكتب الثلاثة والـ18 مرحلة في القرآن والعقيدة والوضوء والصلاة والأنبياء والأخلاق، واستحقّ لقب «حارس حديقة النور الأكبر»!'
              : (certReady
                ? `حصل على رتبة «${getRank()}» وأتمّ ${state.completed.length} مرحلة وجمع ${totalStars()} نجمة ذهبية! واصل الرحلة لتكمل الكتب الثلاثة!`
                : `أكمل 6 مراحل (الكتاب الأول) لتضيء شهادة التقدير الرسمية باسمك يا ${getHeroName()}!`)}
          </p>
          <small style="color:#7a4f0a;font-weight:800">الجدّ الشيخ عبد الرحمان • الشيخ نور الدين الخطّاط • هُدهُد النور 🐦</small>
        </div>`;
      const badgesHtml = `<div class="journal-grid">${window.ISLAMIC_BADGES.map(b => {
        const ok = b.check(state);
        return `<div class="j-card ${ok ? '' : 'locked'}">
          <strong style="font-size:1.05rem;color:${ok ? '#ffd86b' : '#9ec0cc'}">${b.icon} ${b.title}</strong>
          <small style="color:#d6eef2;line-height:1.45">${b.desc}</small>
          <small style="color:${ok ? '#34d399' : '#9ec0cc'};font-weight:800">${ok ? '✅ وسام مكتسب!' : '🔒 قيد الإنجاز'}</small>
        </div>`;
      }).join('')}</div>`;
      host.innerHTML = certHtml + badgesHtml;
    } else if (tab === 'characters') {
      host.innerHTML = `<div class="journal-grid">${window.ISLAMIC_CHARACTERS_LORE.map(ch => `
        <div class="j-card">
          <div style="display:flex;align-items:center;gap:10px">
            <div class="mini-avatar">${window.GamePortraits.get(ch.key)}</div>
            <div>
              <strong style="color:#ffd86b">${ch.name}</strong>
              <small style="display:block;color:#9be8cf">${ch.role}</small>
            </div>
          </div>
          <p style="margin:6px 0 0;font-size:0.86rem;line-height:1.5;color:#d6eef2">${fmt(ch.bio)}</p>
        </div>`).join('')}</div>`;
    }
  }

  /* ==================== WISDOM CHALLENGE QUIZ ARENA ==================== */
  function openQuiz(cat = 'all') {
    quizCat = cat;
    document.querySelectorAll('.cat-chip').forEach(c => c.classList.toggle('active', c.dataset.qcat === cat));
    $('overlay-quiz').classList.remove('hidden');
    $('quiz-hoopoe-avatar').innerHTML = window.GamePortraits.get('hoopoe');
    startQuizRound();
  }

  function startQuizRound() {
    const pool = quizCat === 'all'
      ? window.ISLAMIC_QUIZ_BANK.slice()
      : window.ISLAMIC_QUIZ_BANK.filter(q => q.cat === quizCat);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    quizRound = pool.slice(0, 5);
    quizIdx = 0;
    quizScore = 0;
    $('quiz-play-area').classList.remove('hidden');
    $('quiz-result-area').classList.add('hidden');
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const q = quizRound[quizIdx];
    $('quiz-topic-badge').textContent = q.badge;
    $('quiz-progress-pill').textContent = `السؤال ${quizIdx + 1} / ${quizRound.length}`;
    $('quiz-score-pill').textContent = `⭐ ${quizScore}`;
    $('quiz-question-text').textContent = q.q;
    $('quiz-fact-box').classList.add('hidden');

    const opts = $('quiz-options');
    opts.innerHTML = '';
    q.opts.forEach((optText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mg-choice-btn';
      btn.textContent = optText;
      btn.onclick = () => {
        opts.querySelectorAll('button').forEach(b => b.disabled = true);
        if (idx === q.ans) {
          quizScore++;
          btn.classList.add('correct');
          if (window.SoundFX) window.SoundFX.star();
          $('quiz-feedback-heading').textContent = `✨ إجابة رائعة يا ${getHeroName()}!`;
        } else {
          btn.classList.add('wrong');
          opts.children[q.ans].classList.add('correct');
          if (window.SoundFX) window.SoundFX.wrong();
          $('quiz-feedback-heading').textContent = '💡 معلومة جميلة نتعلّمها معاً:';
        }
        $('quiz-score-pill').textContent = `⭐ ${quizScore}`;
        $('quiz-fact-text').textContent = q.fact;
        $('quiz-fact-box').classList.remove('hidden');
        $('btn-quiz-next').textContent = quizIdx >= quizRound.length - 1 ? 'عرض النتيجة 🏆' : 'السؤال التالي ◀';
      };
      opts.appendChild(btn);
    });
  }

  function finishQuizRound() {
    $('quiz-play-area').classList.add('hidden');
    $('quiz-result-area').classList.remove('hidden');
    if (quizScore > (state.quizBest || 0)) {
      state.quizBest = quizScore;
      saveState();
      checkNewBadges();
    }
    if (window.SoundFX) window.SoundFX.victory();
    $('quiz-result-medal').textContent = quizScore >= 5 ? '🏆' : (quizScore >= 3 ? '🌟' : '💛');
    $('quiz-result-title').textContent = quizScore >= 5
      ? `علامة كاملة يا ${getHeroName()}! ما شاء الله!`
      : `أحسنت يا ${getHeroName()}!`;
    $('quiz-result-summary').textContent = `أجبتَ إجابةً صحيحةً عن ${quizScore} من ${quizRound.length} أسئلة في التربية الإسلامية! (أعلى نتيجة مسجّلة: ${state.quizBest}/5)`;
  }

  /* ==================== HELP & PARENTS MODALS ==================== */
  function renderHelp() {
    const items = [
      { icon: '📚', title: '3 كتب و18 مغامرة في التربية الإسلامية', text: 'الكتاب الأول للقرآن والعقيدة (التزكية)، والثاني للوضوء والصلاة والأنبياء (الاستجابة والاقتداء)، والثالث للأخلاق والأذكار والبيئة (القسط والحكمة)!' },
      { icon: '🕌', title: 'استكشاف الساحات ثلاثية الأبعاد', text: 'المس أي مكان على أرضية المسجد أو الحديقة للمشي إليه، أو استخدم عصا التحكم اللمسية أو أسهم لوحة المفاتيح!' },
      { icon: '🏮', title: 'الفوانيس والنجوم وأعمال الخير', text: 'اجمع 3 نجوم ذهبية، وأضئ 3 فوانيس بالضغط على «نور وتفاعل!» أو Space، وأنجز عمل الخير في كل ساحة!' },
      { icon: '🧩', title: '16 تحدّياً تفاعلياً ممتعاً', text: 'مختبر الوضوء، بوصلة القبلة والصلوات الخمس، سجادة الخشوع، قناديل أسماء الله، ميزان الصدقة، تنظيف النهر، وعجلة الأذكار!' },
      { icon: '🐦', title: 'مساعدة هدهد النور والقراءة الصوتية', text: 'اضغط «تلميح» في أي وقت ليساعدك هدهد النور، واضغط «🔊 استمع» لقراءة الحوارات والآيات والأحاديث بالعربية!' },
      { icon: '👨‍👩‍👧', title: 'ركن الآباء والمعلّمين', text: 'يمكن للأهل والمعلّمين فتح جميع المراحل الـ18 فوراً من ركن «👨‍👩‍👧» للشرح المباشر لأي درس في القسم أو البيت!' }
    ];
    $('help-body').innerHTML = items.map(it => `<div class="help-item"><h4>${it.icon} ${it.title}</h4><p>${it.text}</p></div>`).join('');
  }

  function openParentsModal() {
    $('chk-teacher-unlock').checked = !!state.teacherUnlock;
    $('chk-auto-read').checked = !!state.autoRead;
    $('chk-low-gfx').checked = !!state.lowGfx;
    $('overlay-parents').classList.remove('hidden');
  }

  /* ==================== TOUCH JOYSTICK & D-PAD BINDING ==================== */
  function bindTabletControls() {
    const pad = $('touch-joystick');
    const knob = $('joystick-knob');
    if (!pad || !knob) return;

    let dragging = false;
    const maxR = 34;

    function updateFromPoint(clientX, clientY) {
      const rect = pad.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      window.IslamicWorld3D.setJoystick(dx / maxR, dy / maxR);
    }

    function resetKnob() {
      dragging = false;
      knob.style.transform = 'translate(0, 0)';
      window.IslamicWorld3D.setJoystick(0, 0);
    }

    pad.addEventListener('pointerdown', e => {
      dragging = true;
      try { pad.setPointerCapture(e.pointerId); } catch {}
      updateFromPoint(e.clientX, e.clientY);
    });
    pad.addEventListener('pointermove', e => { if (dragging) updateFromPoint(e.clientX, e.clientY); });
    pad.addEventListener('pointerup', resetKnob);
    pad.addEventListener('pointercancel', resetKnob);

    $('btn-swap-hands').onclick = () => {
      if (window.SoundFX) window.SoundFX.click();
      $('tablet-deck').classList.toggle('swapped');
    };
  }

  function toggleFullscreen() {
    try {
      const fs = document.fullscreenElement || document.webkitFullscreenElement;
      if (fs) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement);
    } catch {}
  }

  function updateAudioIcons() {
    const icon = window.SoundFX && window.SoundFX.isMuted() ? '🔇' : '🔊';
    $('btn-title-audio').textContent = icon;
    $('btn-game-audio').textContent = icon;
    $('btn-pause-music').textContent = window.SoundFX && window.SoundFX.isMusicMuted()
      ? '🎵 الموسيقى الهادئة: متوقفة'
      : '🎵 الموسيقى الهادئة: مُشغّلة';
    $('btn-pause-autoread').textContent = state.autoRead
      ? '🔊 القراءة الصوتية التلقائية: مُشغّلة'
      : '🔊 القراءة الصوتية التلقائية: إيقاف';
  }

  /* ==================== WIRE ALL EVENTS ==================== */
  function bindEvents() {
    // Top Navigation
    $('btn-nav-brand').onclick = () => { if (window.SoundFX) window.SoundFX.click(); showScreen('title'); };
    $('btn-nav-home').onclick = () => { if (window.SoundFX) window.SoundFX.click(); showScreen('title'); };
    $('btn-nav-trilogy').onclick = () => { if (window.SoundFX) window.SoundFX.click(); showScreen('trilogy'); };
    $('btn-nav-map').onclick = () => { if (window.SoundFX) window.SoundFX.click(); showScreen('map'); };
    $('btn-nav-journal').onclick = () => { if (window.SoundFX) window.SoundFX.click(); openJournal('pearls'); };
    $('btn-nav-quiz').onclick = () => { if (window.SoundFX) window.SoundFX.click(); openQuiz('all'); };
    $('btn-nav-parents').onclick = () => { if (window.SoundFX) window.SoundFX.click(); openParentsModal(); };
    $('btn-nav-help').onclick = () => { if (window.SoundFX) window.SoundFX.click(); renderHelp(); $('overlay-help').classList.remove('hidden'); };
    $('btn-title-fs').onclick = toggleFullscreen;
    $('btn-game-fs').onclick = toggleFullscreen;

    const onToggleAudio = () => {
      if (window.SoundFX) window.SoundFX.toggleMute();
      updateAudioIcons();
    };
    $('btn-title-audio').onclick = onToggleAudio;
    $('btn-game-audio').onclick = onToggleAudio;

    // Title Screen Actions
    $('btn-play-continue').onclick = () => {
      if (window.SoundFX) window.SoundFX.unlock();
      if (window.SoundFX) window.SoundFX.click();
      const next = getNextPlayableStage();
      mapBookId = next.bookId;
      selectedStageId = next.id;
      showScreen('map');
    };
    $('btn-quick-resume').onclick = () => {
      if (window.SoundFX) window.SoundFX.unlock();
      startStage(getNextPlayableStage());
    };
    $('btn-open-trilogy').onclick = () => { if (window.SoundFX) window.SoundFX.unlock(); showScreen('trilogy'); };
    $('btn-open-quiz-title').onclick = () => { if (window.SoundFX) window.SoundFX.unlock(); openQuiz('all'); };
    $('btn-open-journal-title').onclick = () => { if (window.SoundFX) window.SoundFX.unlock(); openJournal('pearls'); };
    $('btn-open-parents-title').onclick = () => { if (window.SoundFX) window.SoundFX.unlock(); openParentsModal(); };
    $('btn-how-to-play').onclick = () => { if (window.SoundFX) window.SoundFX.click(); renderHelp(); $('overlay-help').classList.remove('hidden'); };

    // Hero Picker & Name Input
    $('btn-hero-youssef').onclick = () => {
      if (window.SoundFX) window.SoundFX.click();
      state.hero = 'youssef';
      saveState();
      syncHeroVisuals();
    };
    $('btn-hero-amina').onclick = () => {
      if (window.SoundFX) window.SoundFX.click();
      state.hero = 'amina';
      saveState();
      syncHeroVisuals();
    };
    $('input-hero-name').addEventListener('input', e => {
      state.heroName = e.target.value.trim();
      saveState();
      syncHeroVisuals();
    });
    document.querySelectorAll('.name-chip').forEach(ch => {
      ch.onclick = () => {
        if (window.SoundFX) window.SoundFX.click();
        state.heroName = ch.dataset.name;
        $('input-hero-name').value = state.heroName;
        saveState();
        syncHeroVisuals();
      };
    });

    // Daily Wisdom Controls
    $('btn-wisdom-next').onclick = () => {
      if (window.SoundFX) window.SoundFX.click();
      dailyWisdomIdx = (dailyWisdomIdx + 1) % window.DAILY_WISDOMS.length;
      renderDailyWisdom();
    };
    $('btn-wisdom-speak').onclick = () => {
      const w = window.DAILY_WISDOMS[dailyWisdomIdx % window.DAILY_WISDOMS.length];
      if (window.VoiceReader) window.VoiceReader.speak(w.ar + '. ' + w.meaning, 'grandpa');
    };

    // Trilogy Screen Buttons
    $('btn-trilogy-map').onclick = () => { if (window.SoundFX) window.SoundFX.click(); showScreen('map'); };
    $('btn-trilogy-journal').onclick = () => { if (window.SoundFX) window.SoundFX.click(); openJournal('pearls'); };

    // Map Screen Buttons
    $('btn-map-trilogy').onclick = () => { if (window.SoundFX) window.SoundFX.click(); showScreen('trilogy'); };
    $('btn-edit-hero-name').onclick = () => { if (window.SoundFX) window.SoundFX.click(); showScreen('title'); $('input-hero-name').focus(); };
    $('btn-toggle-teacher-unlock').onclick = () => {
      if (window.SoundFX) window.SoundFX.click();
      state.teacherUnlock = !state.teacherUnlock;
      saveState();
      renderMap();
      showAchievement(state.teacherUnlock ? '🔓 تم فتح جميع الكتب الـ3 والمراحل الـ18 للاستكشاف الحر!' : '🔒 عادت المراحل للتدرّج القصصي المعتاد.');
    };
    document.querySelectorAll('.book-tab').forEach(tab => {
      tab.onclick = () => {
        if (window.SoundFX) window.SoundFX.click();
        mapBookId = Number(tab.dataset.book);
        renderMap();
      };
    });

    // Gameplay HUD Buttons
    $('btn-game-map').onclick = () => { if (window.SoundFX) window.SoundFX.click(); showScreen('map'); };
    $('btn-quick-challenge').onclick = () => { if (window.SoundFX) window.SoundFX.click(); openStageChallenge(currentStage); };
    $('btn-thumb-talk').onclick = () => { if (window.SoundFX) window.SoundFX.click(); openStageChallenge(currentStage); };
    $('btn-lantern-pulse').onclick = () => window.IslamicWorld3D.triggerAction();
    $('action-prompt-pill').onclick = () => window.IslamicWorld3D.triggerAction();

    const showHintBubble = () => {
      if (!currentStage) return;
      if (window.SoundFX) window.SoundFX.hoopoe();
      $('hoopoe-bubble-text').textContent = fmt(currentStage.hint);
      $('hoopoe-bubble').classList.remove('hidden');
    };
    $('btn-hoopoe-hint').onclick = showHintBubble;
    $('btn-thumb-hint').onclick = showHintBubble;
    $('btn-close-bubble').onclick = () => $('hoopoe-bubble').classList.add('hidden');

    $('btn-camera-mode').onclick = () => {
      $('camera-mode-label').textContent = window.IslamicWorld3D.cycleCamera();
    };
    $('btn-cam-zoom-in').onclick = () => window.IslamicWorld3D.adjustZoom(-0.14);
    $('btn-cam-zoom-out').onclick = () => window.IslamicWorld3D.adjustZoom(0.14);
    $('btn-cam-atmos').onclick = () => {
      $('btn-cam-atmos').textContent = window.IslamicWorld3D.cycleAtmosphere();
    };
    $('btn-cam-greet').onclick = () => window.IslamicWorld3D.triggerGreet();

    // Pause Menu
    $('btn-game-pause').onclick = () => {
      if (window.SoundFX) window.SoundFX.click();
      renderOutfitsInto('pause-outfit-picker');
      updateAudioIcons();
      $('overlay-pause').classList.remove('hidden');
    };
    $('btn-pause-close').onclick = () => $('overlay-pause').classList.add('hidden');
    $('btn-pause-resume').onclick = () => $('overlay-pause').classList.add('hidden');
    $('btn-pause-music').onclick = () => { if (window.SoundFX) window.SoundFX.toggleMusic(); updateAudioIcons(); };
    $('btn-pause-autoread').onclick = () => {
      state.autoRead = !state.autoRead;
      saveState();
      updateAudioIcons();
    };
    $('btn-pause-restart-stage').onclick = () => {
      $('overlay-pause').classList.add('hidden');
      if (currentStage) startStage(currentStage);
    };
    $('btn-pause-map').onclick = () => { $('overlay-pause').classList.add('hidden'); showScreen('map'); };
    $('btn-pause-trilogy').onclick = () => { $('overlay-pause').classList.add('hidden'); showScreen('trilogy'); };

    // Dialogue Controls
    $('btn-dialogue-next').onclick = () => {
      if (window.SoundFX) window.SoundFX.click();
      if (dlgIdx < dlgLines.length - 1) {
        dlgIdx++;
        renderDialogueLine();
      } else {
        closeDialogue();
      }
    };
    $('btn-dialogue-skip').onclick = () => { if (window.SoundFX) window.SoundFX.click(); closeDialogue(); };
    $('btn-dialogue-speak').onclick = () => {
      if (!dlgLines[dlgIdx] || !window.VoiceReader) return;
      const [spKey, rawText] = dlgLines[dlgIdx];
      window.VoiceReader.speak(fmt(rawText), spKey === 'hero' ? state.hero : spKey);
    };

    // Mini-Game Modal Controls
    $('btn-minigame-close').onclick = () => { if (window.SoundFX) window.SoundFX.click(); window.IslamicMiniGames.close(); };
    $('btn-minigame-hint').onclick = () => window.IslamicMiniGames.showHint();
    $('btn-minigame-speak').onclick = () => window.IslamicMiniGames.speakInstruction();
    $('btn-minigame-skip').onclick = () => window.IslamicMiniGames.skipForOneStar();

    // Victory Modal Buttons
    $('btn-victory-replay').onclick = () => {
      $('overlay-victory').classList.add('hidden');
      if (window.VoiceReader) window.VoiceReader.stop();
      if (currentStage) startStage(currentStage);
    };
    $('btn-victory-map').onclick = () => {
      $('overlay-victory').classList.add('hidden');
      if (window.VoiceReader) window.VoiceReader.stop();
      showScreen('map');
    };

    // Journal Modal Controls
    $('btn-journal-close').onclick = () => {
      $('overlay-journal').classList.add('hidden');
      if (window.VoiceReader) window.VoiceReader.stop();
    };
    document.querySelectorAll('.journal-tab').forEach(btn => {
      btn.onclick = () => {
        if (window.SoundFX) window.SoundFX.click();
        renderJournalTab(btn.dataset.jtab);
      };
    });

    // Quiz Arena Controls
    $('btn-quiz-close').onclick = () => {
      $('overlay-quiz').classList.add('hidden');
      if (window.VoiceReader) window.VoiceReader.stop();
    };
    document.querySelectorAll('.cat-chip').forEach(btn => {
      btn.onclick = () => {
        if (window.SoundFX) window.SoundFX.click();
        openQuiz(btn.dataset.qcat);
      };
    });
    $('btn-quiz-speak').onclick = () => {
      const q = quizRound[quizIdx];
      if (q && window.VoiceReader) window.VoiceReader.speak(q.q, 'hoopoe');
    };
    $('btn-quiz-next').onclick = () => {
      if (window.SoundFX) window.SoundFX.click();
      if (quizIdx < quizRound.length - 1) {
        quizIdx++;
        renderQuizQuestion();
      } else {
        finishQuizRound();
      }
    };
    $('btn-quiz-replay').onclick = () => { if (window.SoundFX) window.SoundFX.click(); startQuizRound(); };
    $('btn-quiz-done').onclick = () => $('overlay-quiz').classList.add('hidden');

    // Parents & Teachers Controls
    $('btn-parents-close').onclick = () => $('overlay-parents').classList.add('hidden');
    $('chk-teacher-unlock').onchange = e => {
      state.teacherUnlock = e.target.checked;
      saveState();
      if (activeScreen === 'map') renderMap();
      if (activeScreen === 'trilogy') renderTrilogy();
      renderOutfitsInto('outfit-picker');
    };
    $('chk-auto-read').onchange = e => {
      state.autoRead = e.target.checked;
      saveState();
      updateAudioIcons();
    };
    $('chk-low-gfx').onchange = e => {
      state.lowGfx = e.target.checked;
      saveState();
      window.IslamicWorld3D.setLowGfx(state.lowGfx);
    };
    $('btn-test-voice').onclick = () => {
      if (window.VoiceReader) {
        const ok = window.VoiceReader.speak(`السلام عليكم يا ${getHeroName()}! أهلاً بك في ثلاثية حديقة النور للتربية الإسلامية!`, 'grandpa');
        if (!ok) showAchievement('ℹ️ لم يتم العثور على صوت عربي في هذا المتصفح.');
      }
    };
    $('btn-parents-reset').onclick = () => {
      $('overlay-parents').classList.add('hidden');
      $('confirm-hoopoe-avatar').innerHTML = window.GamePortraits.get('hoopoe');
      $('overlay-confirm-reset').classList.remove('hidden');
    };

    // Help Modal Controls
    $('btn-help-close').onclick = () => $('overlay-help').classList.add('hidden');
    $('btn-help-ok').onclick = () => $('overlay-help').classList.add('hidden');

    // Reset Confirm Modal
    $('btn-confirm-reset-cancel').onclick = () => $('overlay-confirm-reset').classList.add('hidden');
    $('btn-confirm-reset-yes').onclick = () => {
      state = defaultSave();
      saveState();
      $('overlay-confirm-reset').classList.add('hidden');
      showScreen('title');
      showAchievement('✨ بدأت رحلة جديدة تماماً في حديقة النور!');
    };
  }

  /* ==================== BOOT ==================== */
  document.addEventListener('DOMContentLoaded', () => {
    drawStarryBackdrop();
    window.addEventListener('resize', drawStarryBackdrop);

    // Initialize 3D Courtyard Engine
    window.IslamicWorld3D.init($('game-canvas-3d'), $('game-canvas-2d'), {
      onMetrics: updateStageHud,
      onToast: showGameToast,
      onNearPrompt: msg => {
        const pill = $('action-prompt-pill');
        if (!msg) {
          pill.classList.remove('show');
        } else {
          pill.textContent = msg;
          pill.classList.add('show');
        }
      },
      onDeedDone: stage => {
        if (!state.deedStages.includes(stage.id)) {
          state.deedStages.push(stage.id);
          state.deeds = (state.deeds || 0) + 1;
          saveState();
          checkNewBadges();
        }
        showGameToast(stage.deed ? stage.deed.doneMsg : '💛 بارك الله فيك! عمل خير رائع!');
      },
      onTalkMentor: stage => openStageChallenge(stage),
      onHint: () => {
        if (!currentStage) return;
        if (window.SoundFX) window.SoundFX.hoopoe();
        $('hoopoe-bubble-text').textContent = fmt(currentStage.hint);
        $('hoopoe-bubble').classList.remove('hidden');
      }
    });
    window.IslamicWorld3D.setLowGfx(!!state.lowGfx);

    // Initialize Interactive 360° 3D Title Hero Showcase (MakeHuman GLB)
    if (window.TitleHero3D && $('title-hero-3d-canvas')) {
      window.TitleHero3D.init($('title-hero-3d-canvas'));
      window.TitleHero3D.setHero(state.hero, state.outfit);
      window.TitleHero3D.setActive(true);
    }

    bindTabletControls();
    bindEvents();
    updateAudioIcons();
    showScreen('title');
  });
})();
