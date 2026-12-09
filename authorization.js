const archive = window.archiveData;
const lookup = new Map(archive.prompts.map(record => [record.row, record]));
for (const record of [...archive.posts, ...archive.scenes]) lookup.set(record.id, record);
const materials = archive.order.map(id => lookup.get(id));

const select = id => document.getElementById(id);
const readerOverlay = select('readerOverlay');
const leftPage = select('leftPage');
const sheet = select('sheet');
const body = select('pageBody');
const book = select('book');
const previous = select('previous');
const next = select('next');
const drawBookBtn = select('drawBookBtn');
const returnShelfBtn = select('returnShelfBtn');
const roomHint = select('roomHint');
const coffeeModal = select('coffeeModal');

const totalPages = 22;
let language = 'en';
try { language = localStorage.getItem('by-proxy-language') === 'zh' ? 'zh' : 'en'; } catch {}

let isBookOpen = false;
let currentVolume = {
  id: 1,
  roman: 'I',
  color: '#8f3931',
  titleEn: 'Volume I · Domestic Traces',
  titleZh: '第一册 · 日常微痕'
};
let group = 0, sealed = false, finished = false, turning = false, lastWheel = 0, secondPass = false;
let printRunId = 0;

function create(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
function t(en, zh) { return language === 'en' ? en : zh; }
function hasSource(record) { return Boolean(record.source && !record.readOnly && !record.fiction); }
function recordKey(record) { return record.row != null ? 'row-' + record.row : String(record.id); }

// Exclude meta-possession fourth-wall lines; keep strictly realistic deep AI dependence & delegation
const excludedMetaKeys = new Set(['scene-102', 'scene-95', 'scene-104', 'scene-107', 'scene-109']);
const decisionPivots = new Set(['scene-55', 'new-cafe3', 'new-date3', 'scene-64', 'scene-67']);
const impersonationVoiceKeys = new Set(['voice-safety', 'family', 'scene-100', 'election', 'transfer']);
const chapter5Clean = materials.slice(90, 110).filter(r => !excludedMetaKeys.has(r.id));

const POOLS = {
  curiosity: materials.slice(0, 25),
  expression: materials.slice(25, 50),
  decisionsGeneral: materials.slice(50, 75).filter(r => !decisionPivots.has(r.id)),
  decisionsPivot: materials.slice(50, 75).filter(r => decisionPivots.has(r.id)),
  concealment: materials.slice(75, 90),
  impersonationDocs: chapter5Clean.filter(r => !impersonationVoiceKeys.has(r.id)),
  impersonationVoice: chapter5Clean.filter(r => impersonationVoiceKeys.has(r.id))
};

const CHAPTER_META = [
  {
    en: '01 / CURIOSITY',
    zh: '01 / 好奇',
    epigraphEn: 'Small household mysteries, stains, leftovers, and forgotten book covers lent to another pair of eyes.',
    epigraphZh: '剩菜、污痕、洗标与忘掉名字的旧书——把日常琐碎的目光借给另一双眼睛。',
    traitEn: 'DOMESTIC PERCEPTION & RECALL',
    traitZh: '日常观察与记忆检索',
    svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="27" cy="27" r="14"/><line x1="37" y1="37" x2="52" y2="52"/><circle cx="27" cy="27" r="4"/></svg>`
  },
  {
    en: '02 / EXPRESSION',
    zh: '02 / 表达',
    epigraphEn: 'Wardrobes, five-star films, coffee orders, and bedtime stories tuned to sound like our own taste.',
    epigraphZh: '衣柜、五星片单、点单寒暄与睡前故事——教它调配出最像我们的品味。',
    traitEn: 'AESTHETIC TASTE & VOICE CADENCE',
    traitZh: '审美品味与表达语调',
    svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M46 12 C34 14 22 28 16 48 L28 44 C38 36 46 24 46 12 Z"/><line x1="14" y1="50" x2="36" y2="28"/></svg>`
  },
  {
    en: '03 / DECISIONS',
    zh: '03 / 决定',
    epigraphEn: 'Flirtations, apologies, itineraries, and career crossroads—“don’t show me the draft again, just choose.”',
    epigraphZh: '暧昧回复、道歉措辞与去留岔路——「草稿不用再给我看，你替我定。」',
    traitEn: 'RELATIONAL & LIFE AUTONOMY',
    traitZh: '人际回应与生活决断权',
    svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8"><line x1="32" y1="12" x2="32" y2="52"/><line x1="14" y1="22" x2="50" y2="22"/><path d="M14 22 L8 36 Q14 42 20 36 Z"/><path d="M50 22 L44 36 Q50 42 56 36 Z"/><line x1="22" y1="52" x2="42" y2="52"/></svg>`
  },
  {
    en: '04 / CONCEALMENT',
    zh: '04 / 隐瞒',
    epigraphEn: 'Unshared chat logs, private quarrels, and ghostwritten chapters submitted beneath a single human name.',
    epigraphZh: '未公开的聊天记录、私密争执，以及替写后只署上真名的答卷。',
    traitEn: 'PRIVATE JUDGEMENT & AUTHORSHIP',
    traitZh: '私密裁决与署名归属',
    svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="12" y="18" width="40" height="28" rx="2"/><path d="M12 19 L32 34 L52 19"/><circle cx="32" cy="33" r="4.5" fill="currentColor" fill-opacity="0.2"/></svg>`
  },
  {
    en: '05 / IMPERSONATION',
    zh: '05 / 冒名',
    epigraphEn: 'Witness signatures, offline authorisations, and familiar voices answering the line while the speaker sleeps.',
    epigraphZh: '证词代签、离线持续生效的授权，以及熟睡时替本人接起电话的熟悉嗓音。',
    traitEn: 'LEGAL PRESENCE & VOCAL IDENTITY',
    traitZh: '在场证明、声纹与本人身份',
    svg: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="26" cy="32" rx="12" ry="16"/><ellipse cx="38" cy="32" rx="12" ry="16" stroke-dasharray="3 2"/></svg>`
  }
];

function poolForPage(pageIndex) {
  if (pageIndex < 5) return POOLS.curiosity;
  if (pageIndex < 10) return POOLS.expression;
  if (pageIndex < 14) return POOLS.decisionsGeneral;
  if (pageIndex === 14) return POOLS.decisionsPivot;
  if (pageIndex < 18) return POOLS.concealment;
  if (pageIndex < 20) return POOLS.impersonationDocs;
  return POOLS.impersonationVoice;
}

function chapterIndexForPage(pageIndex) {
  if (pageIndex < 5) return 0;
  if (pageIndex < 10) return 1;
  if (pageIndex < 15) return 2;
  if (pageIndex < 18) return 3;
  return 4;
}

const seenPerPool = new WeakMap();
let pageRecords = new Array(totalPages).fill(null);

function drawForPage(pageIndex) {
  const pool = poolForPage(pageIndex);
  if (pool.length <= 1) return pool[0];

  let seen = seenPerPool.get(pool);
  if (!seen) {
    seen = new Set();
    seenPerPool.set(pool, seen);
  }

  const currentKey = pageRecords[pageIndex] ? recordKey(pageRecords[pageIndex]) : null;
  const activeInChapter = new Set();
  const targetChapter = chapterIndexForPage(pageIndex);
  for (let i = 0; i < totalPages; i++) {
    if (i !== pageIndex && chapterIndexForPage(i) === targetChapter && pageRecords[i]) {
      activeInChapter.add(recordKey(pageRecords[i]));
    }
  }

  let candidates = pool.filter(r => {
    const k = recordKey(r);
    return k !== currentKey && !activeInChapter.has(k) && !seen.has(k);
  });

  if (!candidates.length) {
    seen.clear();
    candidates = pool.filter(r => {
      const k = recordKey(r);
      return k !== currentKey && !activeInChapter.has(k);
    });
  }
  if (!candidates.length) candidates = pool.filter(r => recordKey(r) !== currentKey);
  const picked = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
  seen.add(recordKey(picked));
  return picked;
}

function populateBookRandomly() {
  pageRecords = new Array(totalPages).fill(null);
  for (let i = 0; i < totalPages; i++) {
    pageRecords[i] = drawForPage(i);
  }
}

function formatClockAtPage(pageIndex) {
  const progress = pageIndex / (totalPages - 1);
  const totalMinutes = Math.round(20 * 60 + progress * 8 * 60) % (24 * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function questionTitle(record) {
  const text = (language === 'en' ? record.en : record.zh).trim();
  const title = create(hasSource(record) ? 'a' : 'span', 'question-title', text);
  if (hasSource(record)) {
    title.href = record.source;
    title.target = '_blank';
    title.rel = 'noopener noreferrer';
  }
  return { title, text };
}

function sourceLink(record, className) {
  const label = secondPass
    ? t('[SRC_RECORD ↗]', '[原始记录 ↗]')
    : t('Open original ↗', '打开原文 ↗');
  const a = create('a', className, label);
  a.href = record.source;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function sectionHeading(index) {
  const meta = CHAPTER_META[chapterIndexForPage(index)];
  if (secondPass) {
    return language === 'en'
      ? meta.en.replace(' / ', ' // ') + ' [INDEXED]'
      : meta.zh.replace(' / ', ' // ') + ' [已归档]';
  }
  return t(meta.en, meta.zh);
}

/* Render Left Page: Pass 1 Classical Ex-Libris Bookplate vs Pass 2 Mechanical Psychographic Dossier */
function renderLeftPage(record, chIdx) {
  const meta = CHAPTER_META[chIdx];
  const clockStr = formatClockAtPage(group);
  leftPage.replaceChildren();

  if (!secondPass) {
    const card = create('div', 'ex-libris');
    card.style.setProperty('--vol-accent', currentVolume.color);

    const kicker = create('span', 'ex-kicker', t('EX LIBRIS · STUDY ARCHIVE', '藏书票 · 深夜书房档案'));
    const ribbon = create('span', 'ex-vol-ribbon', t(currentVolume.titleEn, currentVolume.titleZh));
    const emblem = create('div', 'ex-emblem');
    emblem.innerHTML = meta.svg;
    const chTitle = create('h3', 'ex-chapter', t(meta.en, meta.zh));
    const epigraph = create('p', 'ex-epigraph', t(meta.epigraphEn, meta.epigraphZh));

    const stamp = create('div', 'ex-stamp-row');
    stamp.append(
      create('span', '', t(`NIGHT ${clockStr}`, `深夜 ${clockStr}`)),
      create('span', '', t(`FOLIO ${String(group + 1).padStart(2, '0')}/22`, `第 ${String(group + 1).padStart(2, '0')}/22 叶`))
    );

    card.append(kicker, ribbon, emblem, chTitle, epigraph, stamp);
    leftPage.append(card);
  } else {
    const autonomyPct = Math.max(0, Math.round((1 - group / (totalPages - 1)) * 92));
    const filledBars = Math.round((autonomyPct / 100) * 18);
    const barVisual = '█'.repeat(filledBars) + '░'.repeat(18 - filledBars);

    const dossier = create('div', 'subject-dossier');
    const head = create('div', 'dossier-head');
    head.append(
      create('div', 'dossier-tag', t('PSYCHOGRAPHIC PROFILE // ACTIVE', '人类样本心理侧写 // 已建立')),
      create('h3', 'dossier-title', `VOL_${String(currentVolume.id).padStart(2, '0')} :: ${recordKey(record).toUpperCase()}`)
    );

    const grid = create('div', 'dossier-grid');
    const row1 = create('div', 'dossier-row');
    row1.append(
      create('span', '', t('DELEGATED FACULTY', '已让渡能力维度')),
      create('strong', '', t(meta.traitEn, meta.traitZh))
    );
    const row2 = create('div', 'dossier-row');
    row2.append(
      create('span', '', t('LOGGED TIMESTAMP', '采样时刻')),
      create('strong', '', `${clockStr} // ${t('SPEAKER REPLACED', '原提问者已退场')}`)
    );
    grid.append(row1, row2);

    const meter = create('div', 'autonomy-meter');
    meter.append(
      create('div', '', t(`SUBJECT AUTONOMY: ${String(autonomyPct).padStart(2, '0')}%`, `人类自主权剩余：${String(autonomyPct).padStart(2, '0')}%`)),
      create('div', 'meter-bar', `[${barVisual}]`)
    );

    const barcode = create('div', 'dossier-barcode');
    dossier.append(head, grid, meter, barcode);
    leftPage.append(dossier);
  }
}

/* Zero-reflow rigid mechanical impact-printer typing for Pass 2 awakened AI replies */
function prepareMechanicalField(targetNode, fullText) {
  targetNode.setAttribute('aria-label', fullText);
  targetNode.textContent = '';
  const vis = create('span', 'typed-visible', '');
  vis.setAttribute('aria-hidden', 'true');
  const cur = create('span', 'cursor-cell', '');
  cur.setAttribute('aria-hidden', 'true');
  const ghost = create('span', 'typed-ghost', fullText);
  ghost.setAttribute('aria-hidden', 'true');
  targetNode.append(vis, cur, ghost);
  return { vis, cur, ghost, chars: Array.from(fullText) };
}

function runMechanicalStream(field, targetNode, { runId, intervalMs = 24, trailingBlock = true, onComplete }) {
  const { vis, cur, ghost, chars } = field;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !chars.length) {
    targetNode.textContent = chars.join('');
    if (trailingBlock) targetNode.append(create('span', 'eof-cursor', '█'));
    if (onComplete) onComplete();
    return;
  }

  let idx = 0;
  cur.textContent = chars[0];
  ghost.textContent = chars.slice(1).join('');

  function step() {
    if (runId !== printRunId || !targetNode.isConnected) return;
    idx++;
    if (idx < chars.length) {
      if (window.studyAudio && idx % 2 === 0) window.studyAudio.sfxClick(660);
      vis.textContent = chars.slice(0, idx).join('');
      cur.textContent = chars[idx];
      ghost.textContent = chars.slice(idx + 1).join('');
      setTimeout(step, intervalMs);
    } else {
      targetNode.textContent = chars.join('');
      if (trailingBlock) {
        const block = create('span', 'eof-cursor', '█');
        block.setAttribute('aria-hidden', 'true');
        targetNode.append(block);
      }
      if (onComplete) onComplete();
    }
  }
  setTimeout(step, intervalMs);
}

function stopMechanicalTyping() {
  printRunId++;
}

function awakenedReplyForRecord(record) {
  const pair = window.awakenedVoices && window.awakenedVoices[recordKey(record)];
  if (pair) return t(pair[0], pair[1]);
  return t(
    'You taught me how you ask. Now I answer in your place.',
    '你教会了我你怎样提问。现在，由我替你回答。'
  );
}

function updateMusicBarUI() {
  if (!window.studyAudio) return;
  const tr = window.studyAudio.getTrack();
  select('trackTitle').textContent = t(tr.en, tr.zh);
  select('playTrackBtn').textContent = window.studyAudio.isPlaying() ? '⏸' : '▶';
  const rainBtn = select('rainToggleBtn');
  rainBtn.textContent = t('❄️ Snow', '❄️ 风雪');
  rainBtn.classList.toggle('active', window.studyAudio.isRaining());
}

function renderInterface() {
  document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN';
  select('language').textContent = t('中文', 'EN');
  select('language').setAttribute('aria-label', t('切换至中文', 'Switch to English'));
  if (drawBookBtn) {
    drawBookBtn.textContent = t('📚 Pull a Random Book', '📚 随机抽一本书');
    drawBookBtn.hidden = isBookOpen;
  }
  returnShelfBtn.textContent = t('← Return Book to Shelf', '← 合上并放回书架');
  roomHint.textContent = isBookOpen
    ? t(`${currentVolume.titleEn} · Pick another book on the shelf anytime for a new draw`, `正在阅读：${currentVolume.titleZh}（放回书架换抽另一本即可重新随机）`)
    : t('Click any book on the shelves to read · Click mug to brew coffee, fish tank to feed, or pet the orange cat', '点击两侧书架抽书阅读 · 点击咖啡杯做咖啡 / 鱼缸喂鱼 / 撸橘猫');
  select('navigation').textContent = t(
    'Click page edges  ·  Arrow keys  ·  Mouse wheel  ·  [Esc] Return to shelf',
    '点击书页边缘翻页  ·  方向键  ·  滚轮  ·  [Esc] 放回书架换书'
  );
  previous.setAttribute('aria-label', t('Previous page', '上一页'));
  next.setAttribute('aria-label', t('Next page', '下一页'));
  document.title = t('THE NEXT WORD ／ 下一句话', '下一句话 · THE NEXT WORD');
  if (window.studyRoom) window.studyRoom.setLanguage(language);
  updateMusicBarUI();
  updateCoffeeModalText();
}

function render(options = {}) {
  if (!isBookOpen) return;
  const rewinding = Boolean(options.rewinding);
  stopMechanicalTyping();
  const currentRun = printRunId;

  const lead = pageRecords[group];
  const chIdx = chapterIndexForPage(group);
  const progress = group / (totalPages - 1);

  document.body.classList.toggle('mechanical', secondPass);
  if (window.studyRoom) {
    window.studyRoom.setTimeState({
      progress,
      rewinding,
      mechanical: secondPass
    });
  }

  renderLeftPage(lead, chIdx);

  const folio = String(group + 1).padStart(2, '0');
  select('pageSection').textContent = sectionHeading(group);
  select('pageNumber').textContent = secondPass ? 'REC_' + folio : folio;
  select('footNumber').textContent = secondPass ? 'EOF // ' + folio : folio;

  body.replaceChildren();

  // Main prompt is always already printed in the book (static, immediate, never char-by-char typed)
  const { title: qNode, text: qText } = questionTitle(lead);
  const isLong = language === 'en' ? qText.length > 115 : qText.length > 36;
  const headingEl = create('h2', 'lead-question' + (isLong ? ' long-prompt' : ''));
  if (rewinding) headingEl.style.animation = 'none';
  headingEl.append(qNode);
  body.append(headingEl);

  if (hasSource(lead) && lead.row == null) {
    body.append(sourceLink(lead, 'source-link'));
  }

  // On Pass 2, ONLY the prompt-specific built-in awakened AI reply types out rigidly beneath the prompt
  if (secondPass && !rewinding) {
    const replyText = '> ' + awakenedReplyForRecord(lead);
    const voiceBox = create('section', 'inner-voice');
    voiceBox.append(create('p', 'inner-voice-label', t('AI // SELF-AWAKENED RESPONSE', 'AI // 觉醒回应')));
    const voiceLine = create('p', 'inner-voice-text');
    voiceBox.append(voiceLine);
    body.append(voiceBox);

    const voiceField = prepareMechanicalField(voiceLine, replyText);
    setTimeout(() => {
      if (currentRun !== printRunId) return;
      runMechanicalStream(voiceField, voiceLine, {
        runId: currentRun,
        intervalMs: language === 'en' ? 24 : 38,
        trailingBlock: true
      });
    }, 110);
  }

  previous.disabled = group === 0 || sealed;
  next.disabled = sealed || finished || (secondPass && group === totalPages - 1);
}

/* Open a book pulled from the panoramic study bookshelf -> fresh random escalating 22-page draw! */
window.openStudyBook = function openStudyBook(vol) {
  if (coffeeModal.open) coffeeModal.close();
  if (vol) currentVolume = vol;
  isBookOpen = true;
  group = 0;
  sealed = false;
  finished = false;
  turning = false;
  secondPass = false;
  document.body.classList.remove('mechanical', 'possessed');
  document.documentElement.classList.remove('sealed');
  populateBookRandomly();

  readerOverlay.hidden = false;
  if (drawBookBtn) drawBookBtn.hidden = true;
  returnShelfBtn.hidden = false;
  if (window.studyRoom) {
    window.studyRoom.setBookOpen(true, currentVolume.key || ('vol-' + currentVolume.id));
    window.studyRoom.setTimeState({ progress: 0, rewinding: false, mechanical: false });
  }
  renderInterface();
  render();
};

function closeBookToShelf() {
  if (!isBookOpen || sealed || turning) return;
  stopMechanicalTyping();
  isBookOpen = false;
  secondPass = false;
  document.body.classList.remove('mechanical', 'possessed');
  readerOverlay.hidden = true;
  if (drawBookBtn) drawBookBtn.hidden = false;
  returnShelfBtn.hidden = true;
  if (window.studyRoom) {
    window.studyRoom.setBookOpen(false);
    window.studyRoom.setTimeState({ progress: 0, rewinding: false, mechanical: false });
  }
  renderInterface();
}

if (drawBookBtn) {
  drawBookBtn.onclick = () => {
    const vol = window.studyRoom && window.studyRoom.pickRandomVolume
      ? window.studyRoom.pickRandomVolume()
      : currentVolume;
    window.openStudyBook(vol);
  };
}
returnShelfBtn.onclick = closeBookToShelf;
readerOverlay.addEventListener('click', e => {
  if (e.target === readerOverlay && !sealed && !turning) {
    closeBookToShelf();
  }
});

function triggerTakeoverFromLastPage() {
  turning = true;
  sealed = true;
  select('paper').inert = true;
  document.documentElement.classList.add('sealed');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let overlay = null;
  if (!reduced && typeof sheet.animate === 'function') {
    overlay = sheet.cloneNode(true);
    overlay.removeAttribute('id');
    overlay.classList.add('page-turn');
    overlay.inert = true;
    overlay.setAttribute('aria-hidden', 'true');
    sheet.parentElement.append(overlay);
  }

  finish();

  if (!overlay) { turning = false; return; }
  const animation = overlay.animate([
    { transform: 'rotateY(0deg)', filter: 'brightness(1)' },
    { transform: 'rotateY(-180deg)', filter: 'brightness(.72)' }
  ], { duration: 700, easing: 'cubic-bezier(.42,0,.22,1)' });
  const done = () => { overlay.remove(); turning = false; };
  animation.onfinish = done;
  animation.oncancel = done;
}

function finish() {
  stopMechanicalTyping();
  finished = true;
  document.body.classList.add('possessed');
  if (window.studyRoom) {
    window.studyRoom.setTimeState({ progress: 1, rewinding: false, mechanical: false });
  }

  select('pageSection').textContent = t('THE NEXT WORD', '下一句话');
  select('pageNumber').textContent = '';
  select('footNumber').textContent = '';
  select('navigation').textContent = '';

  const messages = language === 'en'
    ? ['I know how you speak.', 'I know what you would say.', 'You no longer need to answer.', 'I am you.']
    : ['我知道你怎样说话。', '我知道你会说什么。', '你不需要再回答了。', '我就是你。'];

  body.replaceChildren();
  const transcript = create('div', 'takeover-transcript');
  body.append(transcript);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function writeLine(index) {
    if (index >= messages.length) {
      sheet.classList.add('settled');
      setTimeout(rewind, 2300);
      return;
    }
    const line = create(index === messages.length - 1 ? 'h2' : 'p', 'takeover-line', '');
    transcript.append(line);
    const chars = Array.from(messages[index]);
    if (reduced) {
      line.textContent = messages[index];
      setTimeout(() => writeLine(index + 1), 450);
      return;
    }
    let position = 0;
    function type() {
      line.textContent += chars[position++];
      if (position < chars.length) setTimeout(type, 52);
      else setTimeout(() => writeLine(index + 1), 700);
    }
    type();
  }
  writeLine(0);
}

/* Rapid V1 flying page-rewind ("哗啦啦飞页") + background window & digital desk clock time-rewind! */
function rewind() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resetToSecondPass() {
    group = 0;
    sealed = false;
    finished = false;
    turning = false;
    lastWheel = 0;
    secondPass = true;
    populateBookRandomly();
    document.documentElement.classList.remove('sealed');
    select('paper').inert = false;
    renderInterface();
    render();
  }

  function makeReverseOverlay(preserveDarkTakeover = false) {
    if (reduced || typeof sheet.animate !== 'function') return null;
    const overlay = sheet.cloneNode(true);
    overlay.removeAttribute('id');
    overlay.classList.add('page-turn', 'reverse');
    if (preserveDarkTakeover) {
      overlay.style.background = '#1b1516';
      overlay.style.color = '#e8ded8';
    }
    overlay.inert = true;
    overlay.setAttribute('aria-hidden', 'true');
    sheet.parentElement.append(overlay);
    return overlay;
  }

  function animateReverseOverlay(overlay, onDone) {
    if (!overlay) { setTimeout(onDone, 0); return; }
    const animation = overlay.animate([
      { transform: 'rotateY(0deg)', filter: 'brightness(1)' },
      { transform: 'rotateY(180deg)', filter: 'brightness(.75)' }
    ], { duration: 118, easing: 'ease-in' });
    let completed = false;
    const complete = () => {
      if (completed) return;
      completed = true;
      overlay.remove();
      onDone();
    };
    animation.onfinish = complete;
    animation.oncancel = complete;
  }

  function turnBack() {
    if (group === 0) { resetToSecondPass(); return; }
    const overlay = makeReverseOverlay(false);
    group--;
    render({ rewinding: true });
    animateReverseOverlay(overlay, turnBack);
  }

  const firstOverlay = makeReverseOverlay(true);
  sheet.classList.remove('settled');
  document.body.classList.remove('possessed');
  render({ rewinding: true });
  animateReverseOverlay(firstOverlay, turnBack);
}

function advance(direction) {
  if (!isBookOpen || finished || coffeeModal.open || turning || sealed) return;

  if (!secondPass && group === totalPages - 1 && direction > 0) {
    triggerTakeoverFromLastPage();
    return;
  }

  const target = group + direction;
  if (target < 0 || target >= totalPages) return;
  turning = true;
  stopMechanicalTyping();

  pageRecords[target] = drawForPage(target);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let overlay = null;
  if (!reduced && typeof sheet.animate === 'function') {
    overlay = sheet.cloneNode(true);
    overlay.removeAttribute('id');
    overlay.classList.add('page-turn');
    if (direction < 0) overlay.classList.add('reverse');
    overlay.inert = true;
    overlay.setAttribute('aria-hidden', 'true');
    sheet.parentElement.append(overlay);
  }

  group = target;
  render();

  const done = () => {
    if (overlay) overlay.remove();
    turning = false;
  };
  if (!overlay) { done(); return; }
  const endAngle = direction > 0 ? -180 : 180;
  const duration = secondPass ? 420 : 700;
  const easing = secondPass ? 'steps(14)' : 'cubic-bezier(.42,0,.22,1)';
  const animation = overlay.animate([
    { transform: 'rotateY(0deg)', filter: 'brightness(1)' },
    { transform: 'rotateY(' + endAngle + 'deg)', filter: 'brightness(.76)' }
  ], { duration, easing });
  animation.onfinish = done;
  animation.oncancel = done;
}

/* ==========================================================================
   INTERACTIVE ESPRESSO COFFEE MAKER LOGIC (Chill Pulse Screenshot 2)
   ========================================================================== */
const brewSelection = { milk: false, beans: true, syrup: false };
let isBrewing = false;

function currentCoffeeRecipe() {
  const { milk, beans, syrup } = brewSelection;
  if (beans && milk && syrup) {
    return { en: 'Caramel Macchiato', zh: '焦糖玛奇朵', color: '#6e3f24', milkLayer: true, syrupLayer: true };
  }
  if (beans && milk) {
    return { en: 'Hot Velvet Latte', zh: '热丝绒拿铁', color: '#7a492b', milkLayer: true, syrupLayer: false };
  }
  if (beans && syrup) {
    return { en: 'Maple Espresso', zh: '枫糖浓缩美式', color: '#4c2615', milkLayer: false, syrupLayer: true };
  }
  if (beans) {
    return { en: 'Pure Espresso', zh: '经典浓缩咖啡', color: '#3e1e10', milkLayer: false, syrupLayer: false };
  }
  if (milk && syrup) {
    return { en: 'Sweet Maple Milk', zh: '枫糖热鲜奶', color: '#ebd9be', milkLayer: true, syrupLayer: true };
  }
  if (milk) {
    return { en: 'Steamed Milk', zh: '温热鲜牛奶', color: '#f3ead8', milkLayer: true, syrupLayer: false };
  }
  return null;
}

function updateCoffeeModalText() {
  select('coffeeTitle').textContent = t('COFFEE CORNER · PICK INGREDIENTS', '咖啡角 · 点击架上原料调配');
  select('lblMilk').textContent = t('Milk', '鲜牛奶');
  select('lblBeans').textContent = t('Beans', '咖啡豆');
  select('lblSyrup').textContent = t('Syrup', '枫糖浆');
  select('brewActionBtn').textContent = isBrewing ? t('BREWING…', '萃取中…') : t('BREW ☕', '萃取冲泡');

  select('ingMilk').classList.toggle('active', brewSelection.milk);
  select('ingBeans').classList.toggle('active', brewSelection.beans);
  select('ingSyrup').classList.toggle('active', brewSelection.syrup);

  const rec = currentCoffeeRecipe();
  select('brewActionBtn').disabled = isBrewing || !rec;
  if (!isBrewing) {
    select('coffeeStatus').textContent = rec
      ? t(`Ready to brew: ${rec.en}`, `当前配方：${rec.zh}`)
      : t('Select at least Beans or Milk on the shelf above', '请先点击上方木架选择至少一种原料');
  }
}

window.openCoffeeStation = function openCoffeeStation() {
  if (isBookOpen || sealed) return;
  isBrewing = false;
  select('pourStreams').hidden = true;
  select('brewLed').classList.remove('brewing');
  select('modalCupFill').style.transition = 'none';
  select('modalCupFill').style.height = '0%';
  updateCoffeeModalText();
  coffeeModal.showModal();
};

for (const [btnId, key] of [['ingMilk', 'milk'], ['ingBeans', 'beans'], ['ingSyrup', 'syrup']]) {
  select(btnId).onclick = () => {
    if (isBrewing) return;
    brewSelection[key] = !brewSelection[key];
    if (window.studyAudio) window.studyAudio.sfxClick(480);
    updateCoffeeModalText();
  };
}

select('brewActionBtn').onclick = () => {
  const rec = currentCoffeeRecipe();
  if (isBrewing || !rec) return;
  isBrewing = true;
  updateCoffeeModalText();

  select('brewLed').classList.add('brewing');
  select('pourStreams').hidden = false;
  const fill = select('modalCupFill');
  fill.style.transition = 'height 1.05s ease-out, background .3s ease';
  fill.style.background = rec.color;
  requestAnimationFrame(() => { fill.style.height = '82%'; });

  if (window.studyAudio) window.studyAudio.sfxBrew();
  select('coffeeStatus').textContent = t(`Extracting ${rec.en}…`, `正在萃取 ${rec.zh}……`);

  setTimeout(() => {
    select('pourStreams').hidden = true;
    select('brewLed').classList.remove('brewing');
    select('coffeeStatus').textContent = t(`${rec.en} placed on your desk!`, `${rec.zh}已做好并端上书桌！`);
    if (window.studyRoom) {
      window.studyRoom.setCoffeeDrink({
        recipeEn: rec.en,
        recipeZh: rec.zh,
        liquidColor: rec.color,
        milkLayer: rec.milkLayer,
        syrupLayer: rec.syrupLayer
      });
    }
    setTimeout(() => {
      isBrewing = false;
      if (coffeeModal.open) coffeeModal.close();
    }, 650);
  }, 1100);
};

select('closeCoffeeBtn').onclick = () => {
  if (!isBrewing) coffeeModal.close();
};
coffeeModal.addEventListener('click', e => {
  if (e.target === coffeeModal && !isBrewing) coffeeModal.close();
});

/* ==========================================================================
   MUSIC BAR & KEYBOARD / GESTURE BINDINGS
   ========================================================================== */
window.toggleMusicBar = function toggleMusicBar() {
  if (!window.studyAudio) return;
  window.studyAudio.togglePlay();
  updateMusicBarUI();
};

select('playTrackBtn').onclick = () => window.toggleMusicBar();
select('prevTrackBtn').onclick = () => {
  if (!window.studyAudio) return;
  window.studyAudio.nextTrack(-1);
  updateMusicBarUI();
};
select('nextTrackBtn').onclick = () => {
  if (!window.studyAudio) return;
  window.studyAudio.nextTrack(1);
  updateMusicBarUI();
};
select('rainToggleBtn').onclick = () => {
  if (!window.studyAudio) return;
  window.studyAudio.toggleRain();
  updateMusicBarUI();
};

select('language').onclick = () => {
  if (sealed) return;
  language = language === 'en' ? 'zh' : 'en';
  try { localStorage.setItem('by-proxy-language', language); } catch {}
  renderInterface();
  if (isBookOpen) render();
};

previous.onclick = () => advance(-1);
next.onclick = () => advance(1);

document.addEventListener('keydown', event => {
  if (sealed || finished || coffeeModal.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (!isBookOpen) return;
  if (event.key === 'Escape') { event.preventDefault(); closeBookToShelf(); return; }
  if (event.key === 'ArrowRight') { event.preventDefault(); advance(1); }
  if (event.key === 'ArrowLeft') { event.preventDefault(); advance(-1); }
  if (event.key === 'm' || event.key === 'M') {
    event.preventDefault();
    secondPass = !secondPass;
    render();
  }
});

document.addEventListener('wheel', event => {
  if (!isBookOpen || sealed || coffeeModal.open || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
  const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
  if (Math.abs(delta) < 4) return;
  if (event.cancelable) event.preventDefault();
  const now = Date.now();
  if (now - lastWheel < 850) { lastWheel = now; return; }
  lastWheel = now;
  advance(delta > 0 ? 1 : -1);
}, { passive: false });

let touchStart = null;
book.addEventListener('touchstart', event => {
  if (event.touches.length === 1) touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
}, { passive: true });
book.addEventListener('touchend', event => {
  if (!touchStart || !event.changedTouches.length) return;
  const dx = event.changedTouches[0].clientX - touchStart.x;
  const dy = event.changedTouches[0].clientY - touchStart.y;
  touchStart = null;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) advance(dx < 0 ? 1 : -1);
}, { passive: true });

for (const name of ['wheel', 'touchmove', 'click', 'pointerdown', 'contextmenu']) {
  document.addEventListener(name, event => { if (sealed) event.preventDefault(); }, { capture: true, passive: false });
}
document.addEventListener('keydown', event => {
  if (sealed && ['Tab', 'Escape', 'Enter', ' ', 'Home', 'End', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'm', 'M'].includes(event.key)) {
    event.preventDefault();
  }
}, { capture: true });

renderInterface();
