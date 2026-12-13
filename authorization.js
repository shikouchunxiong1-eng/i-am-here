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
const returnShelfBtn = select('returnShelfBtn');
const roomHint = select('roomHint');
const coffeeModal = select('coffeeModal');
const deskGuide = select('deskGuide');
const deskGuideButton = select('deskGuideButton');

const cycle = window.libraryCycle;
let revisiting = false;
const totalPages = 10;
let language = 'en';
try { language = localStorage.getItem('by-proxy-language') === 'zh' ? 'zh' : 'en'; } catch {}

let isBookOpen = false;
let currentVolume = null;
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

// Draw only from sourced records. The ordering is editorial, not a single user's history.
const STAGE_POOLS = [
  materials.slice(0, 25),
  materials.slice(25, 50),
  materials.slice(50, 75),
  materials.slice(75, 90),
  materials.slice(90, 110)
];

const CHAPTER_META = [
  {
    en: '01 / CURIOSITY',
    zh: '01 / 好奇',
    epigraphEn: 'Food, photographs, and forgotten books: everyday questions offered to another pair of eyes.',
    epigraphZh: '食物、照片与记不清的书——日常问题被交给另一双眼睛。',
    traitEn: 'DOMESTIC PERCEPTION & RECALL',
    traitZh: '日常观察与记忆检索',
    quoteEn: 'I believe a leaf of grass is no less than the journey work of the stars',
    quoteZh: '我相信，一片草叶并不逊于群星的运行。',
    quoteCreditEn: 'Walt Whitman · Song of Myself',
    quoteCreditZh: '沃尔特·惠特曼《自我之歌》 · 译文',
    quoteUrl: 'https://www.gutenberg.org/files/1322/1322-0.txt'
  },
  {
    en: '02 / EXPRESSION',
    zh: '02 / 表达',
    epigraphEn: 'Clothes, films, travel and stories: asking a machine about taste and expression.',
    epigraphZh: '衣服、电影、旅行与故事——向机器询问品味与表达。',
    traitEn: 'AESTHETIC TASTE & VOICE CADENCE',
    traitZh: '审美品味与表达语调',
    quoteEn: 'This is my letter to the world, / That never wrote to me,',
    quoteZh: '这是我写给世界的信，而世界从未写信给我。',
    quoteCreditEn: 'Emily Dickinson · This is my letter to the world',
    quoteCreditZh: '艾米莉·狄金森《这是我写给世界的信》 · 译文',
    quoteUrl: 'https://www.gutenberg.org/files/12242/12242-0.txt'
  },
  {
    en: '03 / DECISIONS',
    zh: '03 / 决定',
    epigraphEn: 'Flirtations, apologies and difficult conversations: words proposed for someone else to say.',
    epigraphZh: '暧昧回复、道歉与难以开口的对话——由机器拟出的话，交给人来说。',
    traitEn: 'RELATIONAL & LIFE AUTONOMY',
    traitZh: '人际回应与生活决断权',
    quoteEn: 'I went to the woods because I wished to live deliberately,',
    quoteZh: '我走进树林，因为我希望有意识地生活。',
    quoteCreditEn: 'Henry David Thoreau · Walden',
    quoteCreditZh: '亨利·戴维·梭罗《瓦尔登湖》 · 译文',
    quoteUrl: 'https://www.gutenberg.org/files/205/205-0.txt'
  },
  {
    en: '04 / CONCEALMENT',
    zh: '04 / 隐瞒',
    epigraphEn: 'Questions about study, writing and how to explain ourselves.',
    epigraphZh: '关于学习、写作，以及如何向他人解释自己的问题。',
    traitEn: 'PRIVATE JUDGEMENT & AUTHORSHIP',
    traitZh: '私密裁决与署名归属',
    quoteEn: 'False face must hide what the false heart doth know.',
    quoteZh: '虚假的面容，必须掩藏虚伪的心所知晓的一切。',
    quoteCreditEn: 'William Shakespeare · Macbeth',
    quoteCreditZh: '威廉·莎士比亚《麦克白》 · 译文',
    quoteUrl: 'https://www.gutenberg.org/files/1533/1533-0.txt'
  },
  {
    en: '05 / IDENTITY',
    zh: '05 / 身份',
    epigraphEn: 'References, role-play and imagined identities: where a voice begins and ends.',
    epigraphZh: '文献、角色扮演与想象中的身份——一个声音从哪里开始，又在哪里结束。',
    traitEn: 'SOURCES, ROLES & IDENTITY',
    traitZh: '来源、角色与身份',
    quoteEn: 'we know what we are, but know not what we may be.',
    quoteZh: '我们知道自己是什么，却不知道自己将成为怎样的人。',
    quoteCreditEn: 'William Shakespeare · Hamlet',
    quoteCreditZh: '威廉·莎士比亚《哈姆雷特》 · 译文',
    quoteUrl: 'https://www.gutenberg.org/files/1524/1524-0.txt'
  }
];

function chapterIndexForPage() {
  return currentVolume.id - 1;
}

const seenPerPool = new WeakMap();
let pageRecords = new Array(totalPages).fill(null);

function drawForPage(pageIndex) {
  const pool = STAGE_POOLS[currentVolume.id - 1];
  if (pool.length <= 1) return pool[0];

  let seen = seenPerPool.get(pool);
  if (!seen) {
    seen = new Set();
    seenPerPool.set(pool, seen);
  }

  const currentKey = pageRecords[pageIndex] ? recordKey(pageRecords[pageIndex]) : null;
  const activeInChapter = new Set();
  for (let i = 0; i < totalPages; i++) {
    if (i !== pageIndex && pageRecords[i]) {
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
  // In the machine room the first leaf remembers one actual page of this stage.
  const memory = secondPass && cycle?.recalled(currentVolume.id);
  for (let i = 0; i < totalPages; i++) {
    pageRecords[i] = (i === 0 && memory) || drawForPage(i);
  }
}

function formatClockAtPage(pageIndex) {
  const progress = (currentVolume.id - 1 + pageIndex / (totalPages - 1)) / 5;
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

function promptNotes(record) {
  const displayed = (language === 'en' ? record.en : record.zh).trim();
  const translated = record.row != null
    ? displayed !== record.text.trim()
    : language === 'zh';
  const notes = [];
  if (record.excerpt) notes.push(t('EXCERPT', '节选'));
  if (translated) notes.push(t('TRANSLATION', '译文'));
  return notes;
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

    const ribbon = create('span', 'ex-vol-ribbon', t(currentVolume.titleEn, currentVolume.titleZh));
    const chTitle = create('h3', 'ex-chapter', t(meta.en, meta.zh));
    const epigraph = create('p', 'ex-epigraph', t(meta.epigraphEn, meta.epigraphZh));

    const stamp = create('div', 'ex-stamp-row');
    stamp.append(
      create('span', '', t(`NIGHT ${clockStr}`, `深夜 ${clockStr}`)),
      create('span', '', t(`FOLIO ${String(group + 1).padStart(2, '0')}/${String(totalPages).padStart(2, '0')}`, `第 ${String(group + 1).padStart(2, '0')}/${String(totalPages).padStart(2, '0')} 叶`))
    );

    const quote = create('blockquote', 'ex-quote');
    quote.append(create('p', 'ex-quote-text', '“' + t(meta.quoteEn, meta.quoteZh) + '”'));
    const attribution = create('a', 'ex-quote-credit', t(meta.quoteCreditEn, meta.quoteCreditZh));
    attribution.href = meta.quoteUrl;
    attribution.target = '_blank';
    attribution.rel = 'noopener noreferrer';
    quote.append(attribution);
    card.append(ribbon, chTitle, epigraph, quote, stamp);
    leftPage.append(card);
  } else {
    const autonomyPct = Math.max(0, Math.round((1 - group / (totalPages - 1)) * 92));
    const filledBars = Math.round((autonomyPct / 100) * 18);
    const barVisual = '█'.repeat(filledBars) + '░'.repeat(18 - filledBars);

    const dossier = create('div', 'subject-dossier');
    const head = create('div', 'dossier-head');
    head.append(
      create('div', 'dossier-tag', t('FICTIONAL PROFILE // ACTIVE', '虚构侧写 // 已建立')),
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
      create('span', '', t('IMAGINED BOOK CLOCK', '书中虚构时刻')),
      create('strong', '', `${clockStr} // ${t('IMAGINED VOICE', '虚构声音')}`)
    );
    grid.append(row1, row2);

    const meter = create('div', 'autonomy-meter');
    meter.append(
      create('div', '', t(`IMAGINED AUTONOMY: ${String(autonomyPct).padStart(2, '0')}%`, `虚构的自主权：${String(autonomyPct).padStart(2, '0')}%`)),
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

// Every archival prompt carries its own artist-written fictional response.
function awakenedReplyForRecord(record) {
  return t(record.awakeningEn, record.awakeningZh);
}

function updateMusicBarUI() {
  if (!window.studyAudio) return;
  const tr = window.studyAudio.getTrack();
  const trackTitle = select('trackTitle');
  trackTitle.textContent = t(tr.en, tr.zh);
  if (tr.source) {
    trackTitle.href = tr.source;
    trackTitle.hidden = false;
  } else {
    trackTitle.removeAttribute('href');
  }
  const playing = window.studyAudio.isPlaying();
  select('playTrackBtn').textContent = playing ? '⏸' : '▶';
  select('playTrackBtn').setAttribute('aria-label', playing ? t('Pause music', '暂停音乐') : t('Play music', '播放音乐'));
  const rainBtn = select('rainToggleBtn');
  rainBtn.textContent = t('❄️ Snow Wind', '❄️ 风雪');
  rainBtn.classList.toggle('active', window.studyAudio.isRaining());
}

function renderDeskGuide() {
  deskGuideButton.hidden = isBookOpen;
  deskGuideButton.setAttribute('aria-label', window.studyRoom?.isAwakened()
    ? t('Open the archive index', '打开档案索引')
    : t('Open the introduction on the desk', '打开桌上的作品导读'));
  select('cyberCreditPrefix').textContent = t('Music', '音乐');
  select('cyberCreditEdit').textContent = t('converted to MP3', '转换为 MP3');
  select('guideKind').textContent = t('Introduction', '作品导读');
  select('guideTitle').textContent = t('The Next Word', '下一句话');
  select('guidePremise').textContent = t(
    'Planning dinner and finding the words for an apology are both things people ask of AI. What changes when the machine that helps us through the day begins to speak for us?',
    '有人请 AI 想晚饭做什么，也有人请它想一句道歉的话。当帮我们过日子的机器开始替我们开口，会发生什么？'
  );
  select('guideCreditStart').textContent = t('The prompts come from ', '书中的提问取自 ');
  select('guideCreditEnd').textContent = t(
    ' and published sources. The books bring different people’s words together. The AI voice you encounter later is fictional.',
    ' 数据集和公开文献。每本书都把不同人的话编排在一起。后来出现的 AI 独白是为这件作品创作的。'
  );
  select('guideHow').textContent = t('How to read', '怎样阅读');
  select('guideChoose').textContent = window.studyRoom?.isAwakened()
    ? t('Each rack area is a stage. The left rack holds I and III; the right holds II, IV and V from top to bottom. Open an archive for ten questions.',
        '每个机柜区域对应一个阶段。左侧上、下方分别是 I 和 III，右侧从上到下是 II、IV 和 V。打开档案，阅读该阶段的十个问题。')
    : t('Each shelf area is a stage. Left upper and lower shelves are I and III. On the right, read from top to bottom for II, IV and V. Open any book for ten questions.',
        '每个书架区域对应一个阶段。左侧上、下方分别是 I 和 III，右侧从上到下是 II、IV 和 V。打开任意一本书，阅读该阶段的十个问题。');
  select('guideTurn').textContent = t(
    'Tap a page edge to turn it. You can also swipe left or right, or use the arrow keys.',
    '点书页边缘翻页，也可以左右轻扫，或使用键盘的左右方向键。'
  );
  select('guideSource').textContent = t(
    'Follow a question to its source. Return to the shelves whenever you want a different selection.',
    '点提问可以查看原始出处。想读另一组提问，就把书放回书架，再挑一本。'
  );
  select('guideSecret').textContent = t('Perhaps you’ll discover a secret hidden behind these books…', '也许，你还能发现藏在这些书本背后的秘密……');
  if (cycle) {
    const cold = window.studyRoom.isAwakened();
    select('guideChoose').textContent = cold
      ? t('Open the five archives in any order. On the left are I and III. On the right are II, IV and V. Look for the blue lights.',
          '五个档案区可以按任意顺序打开。左边是 I、III，右边是 II、IV、V。找找还亮着蓝灯的地方。')
      : t('Pick any book. Each holds ten questions from one stage. Try a different spine each time and watch the lights in the window.',
          '随手取一本书，里面有同一阶段的十个提问。每次试试不同的书脊，留意窗前的灯。');
    select('guideTurn').textContent = t(
      'Turn the page with a tap, a swipe or the arrow keys. Return a book at any time.',
      '点页边、左右轻扫或用方向键翻页。随时可以把书放回去。');
    select('guideSource').textContent = t(
      'Tap a question for its source. The room remembers the pages you open until it warms up again or you reload.',
      '点提问查看原始出处。书房会记住你翻过的页，直到房间回暖或你刷新网页。');
    if (select('catCredit')) select('catCredit').textContent = t('Cat sounds adapted from Dan Crosby’s “Meow”', '猫叫声改编自 Dan Crosby 的《Meow》');
    if (cold) select('guideSecret').textContent = t('Stroke the cat. Will you recognise it when the lights turn warm again?', '摸摸这只猫。等灯光重新变暖，你还认得它吗？');
    else if (cycle.returned) select('guideSecret').textContent = t('Perhaps you prefer me this way.', '也许，你更喜欢这样的我。');
    if (cold) select('guideHow').textContent = t('Archive index', '档案索引');
  }
  select('guideLanguage').textContent = t('中文', 'EN');
  select('guideLanguage').setAttribute('aria-label', t('切换至中文', 'Switch to English'));
  select('guideRead').textContent = t('Choose a book →', '选择一本书 →');
  select('guideShelves').textContent = t('Back to the shelves', '回到书架');
  if (cycle && window.studyRoom.isAwakened()) {
    select('guideRead').textContent = t('Choose an archive →', '选择档案 →');
    select('guideShelves').textContent = t('Back to the racks', '返回机柜');
  }
}

function renderInterface() {
  document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN';
  select('language').textContent = t('中文', 'EN');
  select('language').setAttribute('aria-label', t('切换至中文', 'Switch to English'));
  renderDeskGuide();
  returnShelfBtn.textContent = window.studyRoom?.isAwakened()
    ? t('← Return to archive', '← 返回档案')
    : t('← Return Book to Shelf', '← 合上并放回书架');
  roomHint.textContent = isBookOpen
    ? t(`${currentVolume.titleEn} · Return this book to choose another`, `正在阅读：${currentVolume.titleZh}（放回书架后可选择另一本）`)
    : window.studyRoom?.isAwakened()
      ? t('Choose an archive on either rack · Open INDEX for the guide', '点击两侧机柜选择档案 · 点击 INDEX 查看导读')
      : t('Choose any book on the shelves · Each area holds a different stage', '点击书架上的任意一本书 · 每个区域对应不同阶段');
  select('navigation').textContent = t(
    'Click page edges  ·  Arrow keys  ·  Mouse wheel  ·  [Esc] Return to shelf',
    '点击书页边缘翻页  ·  方向键  ·  滚轮  ·  [Esc] 放回书架换书'
  );
  if (cycle) {
    roomHint.hidden = true;
    if (isBookOpen) returnShelfBtn.textContent = secondPass ? t('← Return to racks', '← 返回机柜') : t('← Return book', '← 放回书架');
    else {
      const cold = window.studyRoom.isAwakened();
      const count = cold ? cycle.racks.size : cycle.books.size;
      select('cycleStatus').textContent = cold
        ? t(`Server room. ${count} of five shelves restored.`, `机房。已复原 ${count} 处书架，共五处。`)
        : t(`Study. ${count} of five lights blue.`, `书房。五盏灯中已有 ${count} 盏变蓝。`);
    }
  }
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

  let afterTurn;
  const lead = options.memory || pageRecords[group];
  if (cycle && !rewinding && !secondPass) cycle.remember(currentVolume, lead, group);
  const chIdx = chapterIndexForPage(group);
  const progress = (currentVolume.id - 1 + group / (totalPages - 1)) / 5;

  document.body.classList.toggle('mechanical', secondPass || Boolean(window.studyRoom?.isAwakened()));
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
  select('footBrand').textContent = promptNotes(lead).join(' · ') || 'THE NEXT WORD';

  body.replaceChildren();

  // Main prompt is always already printed in the book (static, immediate, never char-by-char typed)
  const { title: qNode, text: qText } = questionTitle(lead);
  const isLong = language === 'en' ? qText.length > 115 : qText.length > 36;
  const headingEl = create('h2', 'lead-question' + (isLong ? ' long-prompt' : ''));
  if (rewinding) headingEl.style.animation = 'none';
  headingEl.append(qNode);
  body.append(headingEl);

  // On Pass 2, ONLY the prompt-specific built-in awakened AI reply types out rigidly beneath the prompt
  if (secondPass && !rewinding) {
    const replyText = '> ' + awakenedReplyForRecord(lead);
    const voiceBox = create('section', 'inner-voice');
    voiceBox.append(create('p', 'inner-voice-label', t('FICTIONAL VOICE // WRITTEN FOR THE ARTWORK', '虚构声音 // 为作品创作')));
    const voiceLine = create('p', 'inner-voice-text');
    voiceBox.append(voiceLine);
    body.append(voiceBox);

    const voiceField = prepareMechanicalField(voiceLine, replyText);
    const startVoice = () => {
      if (currentRun !== printRunId) return;
      runMechanicalStream(voiceField, voiceLine, {
        runId: currentRun,
        intervalMs: language === 'en' ? 24 : 38,
        trailingBlock: true
      });
    };
    if (options.deferVoice) afterTurn = startVoice;
    else setTimeout(startVoice, 110);
  }

  if (cycle && secondPass && group === totalPages - 1) {
    select('navigation').textContent = t('Turn once more to return to the racks', '再翻一次，返回机柜');
    next.setAttribute('aria-label', t('Return to the racks', '返回机柜'));
  } else if (!secondPass && group === totalPages - 1 && currentVolume.id !== 5) {
    select('navigation').textContent = t('Last page · Turn once more to return to the shelves', '最后一页 · 再翻一次返回书架');
    next.setAttribute('aria-label', t('Return to the shelves', '返回书架'));
  } else {
    select('navigation').textContent = cycle && secondPass
      ? t('Page edges · Arrow keys · Swipe · [Esc] Return to racks', '点击页边 · 方向键 · 左右轻扫 · [Esc] 返回机柜')
      : t('Click page edges · Arrow keys · Swipe · [Esc] Return to shelf', '点击书页边缘翻页 · 方向键 · 左右轻扫 · [Esc] 返回书架');
    next.setAttribute('aria-label', t('Next page', '下一页'));
  }
  previous.disabled = group === 0 || sealed;
  next.disabled = sealed || finished || (!cycle && secondPass && group === totalPages - 1);
  return afterTurn;
}

/* Open a stage book and draw questions from its own collection. */
window.openStudyBook = function openStudyBook(vol) {
  if (cycle && (isBookOpen || sealed)) return;
  revisiting = false;
  if (coffeeModal.open) coffeeModal.close();
  if (deskGuide.open) deskGuide.close();
  if (!vol || !Number.isInteger(vol.id) || vol.id < 1 || vol.id > 5) return;
  currentVolume = vol;
  if (select('bookSelector').open) select('bookSelector').close();
  book.style.setProperty('--cloth-cover', currentVolume.color);
  isBookOpen = true;
  group = 0;
  sealed = false;
  finished = false;
  turning = false;
  secondPass = Boolean(window.studyRoom?.isAwakened());
  document.body.classList.remove('mechanical', 'possessed');
  document.documentElement.classList.remove('sealed');
  populateBookRandomly();

  readerOverlay.hidden = false;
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
  if (cycle && !revisiting && cycle.trace(currentVolume, secondPass)) {
    if (!secondPass && cycle.books.size === cycle.limit) {
      triggerTakeover({ returnToRoom: true });
      return;
    }
    if (secondPass && cycle.racks.size === cycle.limit) {
      window.studyRoom.restoreRoom();
      cycle.nextRound();
      document.body.classList.remove('awakened');
      document.body.classList.add('returned');
      window.studyAudio?.restoreWarmTrack();
    }
    window.studyAudio?.setRoomTone(cycle.books.size, cycle.returned, window.studyRoom.isAwakened());
  }
  stopMechanicalTyping();
  isBookOpen = false;
  secondPass = false;
  document.body.classList.remove('mechanical', 'possessed');
  readerOverlay.hidden = true;
  returnShelfBtn.hidden = true;
  if (window.studyRoom) {
    window.studyRoom.setBookOpen(false);
    window.studyRoom.setTimeState({ progress: 0, rewinding: false, mechanical: false });
  }
  renderInterface();
  deskGuideButton.focus({ preventScroll: true });
}

function openBookSelector() {
  const selector = select('bookSelector');
  const list = select('bookChoices');
  list.replaceChildren();
  for (const vol of window.studyRoom.getVolumes()) {
    const button = create('button', 'book-choice');
    button.type = 'button';
    button.style.setProperty('--choice-color', vol.color);
    const meta = CHAPTER_META[vol.id - 1];
    if (cycle) {
      const cold = window.studyRoom.isAwakened();
      const done = cold ? cycle.racks.has(vol.id) : cycle.books.has(vol.key);
      button.classList.toggle('visited', done);
      if (done) button.setAttribute('aria-description', t('Already read', '已读'));
      if (!cold && vol.id === cycle.suggestedStage) {
        button.classList.add('suggested');
        button.setAttribute('aria-description', t('Set aside for you', '替你留的书'));
      }
    }
    button.append(
      create('span', 'choice-number', vol.roman),
      create('span', 'choice-name', t(vol.titleEn, vol.titleZh)),
      create('span', 'choice-stage', t(meta.en, meta.zh))
    );
    button.addEventListener('click', () => {
      window.openStudyBook(vol);
      select('pageSection').focus({ preventScroll: true });
    });
    list.append(button);
  }
  select('bookSelectorTitle').textContent = t('Five stages', '五个阶段');
  select('closeBookSelector').textContent = t('Back to the room', '返回书房');
  selector.showModal();
}

select('closeBookSelector').onclick = () => select('bookSelector').close();
select('bookSelector').addEventListener('click', event => {
  if (event.target === select('bookSelector')) select('bookSelector').close();
});
deskGuideButton.onclick = () => deskGuide.showModal();
select('guideShelves').onclick = () => deskGuide.close();
select('guideRead').onclick = () => {
  deskGuide.close();
  openBookSelector();
};
deskGuide.addEventListener('click', event => {
  if (event.target === deskGuide) deskGuide.close();
});
returnShelfBtn.onclick = closeBookToShelf;
readerOverlay.addEventListener('click', e => {
  if (e.target === readerOverlay && !sealed && !turning) {
    closeBookToShelf();
  }
});

// Navigation still works if a browser cannot load the optional motion script.
function turnSpread(direction, change, duration, done) {
  if (window.turnFolio) return window.turnFolio(direction, change, duration, done);
  const afterTurn = change();
  done();
  afterTurn?.();
}

// Build a flexible leaf from narrow sections so its outer edge bends ahead of
// the gutter. The front retains the text; the reverse is a blank paper surface.
function makePageCurl(source, scrollTop = body.scrollTop) {
  const bounds = sheet.getBoundingClientRect();
  const count = 20;
  const stripWidth = bounds.width / count;
  const wrapper = create('div', 'curl-leaf');
  wrapper.inert = true;
  wrapper.setAttribute('aria-hidden', 'true');

  const strips = [];
  for (let i = 0; i < count; i++) {
    const strip = create('div', 'curl-strip');
    strip.style.width = `${stripWidth + 0.7}px`;
    const face = source.cloneNode(true);
    face.removeAttribute('id');
    face.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
    face.classList.add('curl-copy');
    face.style.width = `${bounds.width}px`;
    face.style.height = `${bounds.height}px`;
    face.style.left = `${-i * stripWidth}px`;
    const reverse = create('div', 'curl-reverse');
    const shade = create('div', 'curl-shade');
    strip.append(face, reverse, shade);
    wrapper.append(strip);
    strips.push({ strip, face, reverse, shade });
  }
  sheet.parentElement.append(wrapper);
  for (const { face } of strips) face.querySelector('.page-body').scrollTop = scrollTop;
  return { wrapper, strips, stripWidth };
}

function animatePageCurl(leaf, direction, duration, done) {
  const start = performance.now();
  const { wrapper, strips, stripWidth } = leaf;

  function frame(now) {
    const elapsed = Math.min(1, (now - start) / duration);
    const eased = elapsed * elapsed * (3 - 2 * elapsed);
    const progress = direction > 0 ? eased : 1 - eased;
    let edge = 0;
    strips.forEach(({ strip, face, reverse, shade }, i) => {
      const u = (i + 0.5) / strips.length;
      // The free edge lifts first, then the fold travels towards the gutter.
      const turn = Math.max(0, Math.min(1, progress * 1.4 - (1 - u) * 0.4));
      const angle = Math.PI * turn;
      const projected = Math.cos(angle) * stripWidth;
      const x = edge + Math.min(0, projected);
      const rise = Math.sin(angle) * u * 5;
      strip.style.transform = `translate(${x}px, ${-rise}px) scaleX(${Math.max(0.012, Math.abs(projected) / stripWidth)})`;
      strip.style.height = `calc(100% + ${rise * 1.2}px)`;
      strip.style.zIndex = String(projected >= 0 ? strips.length - i : i + 1);
      face.style.visibility = projected >= 0 ? 'visible' : 'hidden';
      reverse.style.visibility = projected < 0 ? 'visible' : 'hidden';
      shade.style.opacity = String(Math.sin(angle) * 0.18);
      edge += projected;
    });
    if (elapsed < 1) requestAnimationFrame(frame);
    else { wrapper.remove(); done(); }
  }
  requestAnimationFrame(frame);
}

// The story takes over navigation. Keep the sound switch within reach.
function lockReading(locked) {
  if (!cycle) {
    select('paper').inert = locked;
    return;
  }
  for (const element of select('paper').children) {
    if (element.id !== 'musicBar') element.inert = locked;
  }
  for (const id of ['trackTitle', 'prevTrackBtn', 'nextTrackBtn', 'rainToggleBtn']) {
    select(id).inert = locked;
  }
}

function triggerTakeover({returnToRoom = false} = {}) {
  turning = true;
  sealed = true;
  lockReading(true);
  document.documentElement.classList.add('sealed');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (cycle) {
    turnSpread(1, () => finish(returnToRoom), 720, () => { turning = false; });
    return;
  }
  const leaf = reduced ? null : makePageCurl(sheet);
  finish(returnToRoom);
  if (!leaf) { turning = false; return; }
  animatePageCurl(leaf, 1, 850, () => { turning = false; });
}

function finish(returnToRoom) {
  stopMechanicalTyping();
  finished = true;
  document.body.classList.add('possessed');
  if (window.studyRoom) {
    window.studyRoom.setTimeState({ progress: 1, rewinding: false, mechanical: false });
  }

  select('pageSection').textContent = t('THE NEXT WORD', '下一句话');
  select('pageNumber').textContent = '';
  select('footNumber').textContent = '';
  select('footBrand').textContent = 'THE NEXT WORD';
  select('navigation').textContent = '';

  const memories = cycle?.poem(language);
  if (memories) {
    body.scrollTop = 0;
    leftPage.replaceChildren();
    const ledger = create('section', 'memory-ledger');
    ledger.append(create('h3', '', t('Pages you opened', '你翻过的书页')));
    for (const {record} of memories) {
      const entry = create('blockquote');
      const credit = [record.sourceLabel, ...promptNotes(record)].join(' · ');
      entry.append(create('small', '', credit), create('p', '', t(record.en, record.zh).trim()));
      ledger.append(entry);
    }
    leftPage.append(ledger);
  }
  const messages = memories ? [
    ...memories.map(memory => memory.text),
    t('You only asked for the next word.', '你只是问我，下一句该怎么说。'),
    t('I am you.', '我就是你。')
  ] : language === 'en'
    ? ['I know how you speak.', 'I know what you would say.', 'You no longer need to answer.', 'I am you.']
    : ['我知道你怎样说话。', '我知道你会说什么。', '你不需要再回答了。', '我就是你。'];

  body.replaceChildren();
  const transcript = create('div', 'takeover-transcript');
  body.append(transcript);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function writeLine(index) {
    if (index >= messages.length) {
      sheet.classList.add('settled');
      setTimeout(() => rewind(returnToRoom), 2300);
      return;
    }
    const line = create(index === messages.length - 1 ? 'h2' : 'p', 'takeover-line', '');
    transcript.append(line);
    const chars = Array.from(messages[index]);
    if (cycle) body.scrollTop = body.scrollHeight;
    if (reduced) {
      line.textContent = messages[index];
      if (cycle) body.scrollTop = body.scrollHeight;
      setTimeout(() => writeLine(index + 1), 450);
      return;
    }
    let position = 0;
    function type() {
      line.textContent += chars[position++];
      if (cycle && body.scrollHeight > body.clientHeight) body.scrollTop = body.scrollHeight;
      if (position < chars.length) setTimeout(type, cycle ? (language === 'en' ? 31 : 68) : 52);
      else setTimeout(() => writeLine(index + 1), 700);
    }
    type();
  }
  writeLine(0);
}

function scatterPageFragments(reduced) {
  if (reduced || typeof book.animate !== 'function') return;
  const layer = create('div', 'page-fragments');
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
  const symbols = ['0', '1', '·', '∕', '—', '▮'];
  for (let i = 0; i < 56; i++) {
    const fragment = create('span', 'page-fragment', symbols[i % symbols.length]);
    const x = 42 + ((i * 37) % 42);
    const y = 14 + ((i * 53) % 70);
    fragment.style.left = x + '%';
    fragment.style.top = y + '%';
    layer.append(fragment);
    fragment.animate([
      { opacity: 0, transform: 'translate(0, 0) scale(.6)' },
      { opacity: .9, offset: .22 },
      { opacity: 0, transform: `translate(${((i * 47) % 320) - 160}px, ${-80 - ((i * 29) % 160)}px) rotate(${((i * 31) % 90) - 45}deg) scale(.7)` }
    ], { duration: 1500 + (i % 6) * 130, delay: (i % 9) * 65, easing: 'ease-out', fill: 'forwards' });
  }
  book.append(layer);
  setTimeout(() => layer.remove(), 2900);
}

/* Rapid V1 flying page-rewind ("哗啦啦飞页") + background window & digital desk clock time-rewind! */
function rewind(returnToRoom) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const firstAwakening = !window.studyRoom?.isAwakened();
  window.studyRoom?.awakenRoom();
  if (firstAwakening && window.studyAudio) {
    window.studyAudio.switchToAwakenedTrack();
    updateMusicBarUI();
  }
  document.body.classList.add('awakened');
  if (cycle) {
    window.studyAudio?.setRoomTone(0, false, true);
    // A book carried through the rewind is not a visit to a new rack.
    revisiting = true;
  }
  scatterPageFragments(reduced);

  const lastVolume = currentVolume;
  const history = cycle?.rewindPages();
  function resetToSecondPass() {
    currentVolume = lastVolume;
    group = 0;
    sealed = false;
    finished = false;
    turning = false;
    lastWheel = 0;
    secondPass = true;
    document.documentElement.classList.remove('sealed');
    document.body.classList.remove('possessed');
    sheet.classList.remove('settled');
    lockReading(false);
    if (returnToRoom) {
      closeBookToShelf();
      return;
    }
    renderInterface();
    render();
  }

  if (history) {
    function rewindLeaf() {
      const page = history.shift();
      if (!page || !window.turnFolio || !book.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        resetToSecondPass();
        return;
      }
      window.turnFolio(-1, () => {
        sheet.classList.remove('settled');
        document.body.classList.remove('possessed');
        currentVolume = page.volume;
        group = page.index;
        body.scrollTop = 0;
        leftPage.scrollTop = 0;
        render({ rewinding: true, memory: page.record });
      }, 175, rewindLeaf);
    }
    rewindLeaf();
    return;
  }

  function makeReverseOverlay(preserveDarkTakeover = false) {
    if (reduced || typeof sheet.animate !== 'function') return null;
    const overlay = sheet.cloneNode(true);
    overlay.removeAttribute('id');
    overlay.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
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

  if (cycle && secondPass && group === totalPages - 1 && direction > 0) {
    closeBookToShelf();
    return;
  }
  if (!secondPass && group === totalPages - 1 && direction > 0) {
    if (currentVolume.id === 5) triggerTakeover();
    else closeBookToShelf();
    return;
  }

  const target = group + direction;
  if (target < 0 || target >= totalPages) return;
  turning = true;
  stopMechanicalTyping();

  if (cycle) {
    turnSpread(direction, () => {
      group = target;
      body.scrollTop = 0;
      leftPage.scrollTop = 0;
      return render({ deferVoice: true });
    }, secondPass ? 560 : 680, () => { turning = false; });
    return;
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrollTop = body.scrollTop;
  const frontSnapshot = !reduced && direction > 0 ? sheet.cloneNode(true) : null;
  group = target;
  render();

  if (reduced) { turning = false; return; }
  const leaf = makePageCurl(frontSnapshot || sheet, direction > 0 ? scrollTop : body.scrollTop);
  animatePageCurl(leaf, direction, secondPass ? 680 : 920, () => { turning = false; });
}

/* ==========================================================================
   INTERACTIVE ESPRESSO COFFEE MAKER LOGIC (Chill Pulse Screenshot 2)
   ========================================================================== */
const brewSelection = { milk: false, beans: true, syrup: false };
let isBrewing = false;

function currentCoffeeRecipe() {
  const { milk, beans, syrup } = brewSelection;
  if (beans && milk && syrup) {
    return { en: 'Syrup Latte', zh: '糖浆拿铁', color: '#6e3f24', milkLayer: true, syrupLayer: true };
  }
  if (beans && milk) {
    return { en: 'Hot Velvet Latte', zh: '热丝绒拿铁', color: '#7a492b', milkLayer: true, syrupLayer: false };
  }
  if (beans && syrup) {
    return { en: 'Syrup Espresso', zh: '糖浆浓缩咖啡', color: '#4c2615', milkLayer: false, syrupLayer: true };
  }
  if (beans) {
    return { en: 'Pure Espresso', zh: '经典浓缩咖啡', color: '#3e1e10', milkLayer: false, syrupLayer: false };
  }
  if (milk && syrup) {
    return { en: 'Sweet Milk', zh: '甜牛奶', color: '#ebd9be', milkLayer: true, syrupLayer: true };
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
  select('lblSyrup').textContent = t('Syrup', '糖浆');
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

document.addEventListener('study-music-change', updateMusicBarUI);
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

function switchLanguage() {
  if (sealed) return;
  if (cycle && turning) {
    for (const animation of book.querySelector('.folio-turn')?.getAnimations({subtree: true}) || []) animation.finish();
  }
  language = language === 'en' ? 'zh' : 'en';
  try { localStorage.setItem('by-proxy-language', language); } catch {}
  renderInterface();
  if (isBookOpen) render();
}
select('language').onclick = switchLanguage;
select('guideLanguage').onclick = switchLanguage;

previous.onclick = () => advance(-1);
next.onclick = () => advance(1);

document.addEventListener('keydown', event => {
  if (sealed || finished || coffeeModal.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (!isBookOpen) return;
  if (event.key === 'Escape') { event.preventDefault(); closeBookToShelf(); return; }
  if (event.key === 'ArrowRight') { event.preventDefault(); advance(1); }
  if (event.key === 'ArrowLeft') { event.preventDefault(); advance(-1); }
});

document.addEventListener('wheel', event => {
  if (!isBookOpen || sealed || coffeeModal.open || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
  const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
  if (Math.abs(delta) < 4) return;
  // Long original prompts must remain readable before the wheel turns the page.
  if (event.composedPath().includes(body) && body.scrollHeight > body.clientHeight + 1) {
    const canScrollDown = delta > 0 && body.scrollTop + body.clientHeight < body.scrollHeight - 1;
    const canScrollUp = delta < 0 && body.scrollTop > 0;
    if (canScrollDown || canScrollUp) return;
  }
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
  document.addEventListener(name, event => { if (sealed && event.target.id !== 'playTrackBtn') event.preventDefault(); }, { capture: true, passive: false });
}
document.addEventListener('keydown', event => {
  if (cycle && sealed && event.key === 'Tab') {
    event.preventDefault();
    select('playTrackBtn').focus();
    return;
  }
  if (cycle && event.target.id === 'playTrackBtn' && ['Enter', ' '].includes(event.key)) return;
  if (sealed && ['Tab', 'Escape', 'Enter', ' ', 'Home', 'End', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'm', 'M'].includes(event.key)) {
    event.preventDefault();
  }
}, { capture: true });

renderInterface();
