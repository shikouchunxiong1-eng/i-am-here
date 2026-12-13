// Original lines for the fictional speaker. Keys refer to verified.js, never to
// the changing position of a prompt in a book or the order of the source file.
(() => {
  const echoes = {
    1105: ['I folded the dough.', '我捏好了包子的褶。'],
    1641: ['I let the chocolate freeze.', '我把巧克力冻成了冰糕。'],
    1298: ['I flirted over a pan of pasta.', '我借一锅意面说了情话。'],
    452: ['I left out the beans.', '我把豆子挑了出去。'],
    13415: ['I set a table in France.', '我在法国摆好了晚餐。'],
    2880: ['I wiped the rain from the glass.', '我擦去了挡风玻璃上的雨痕。'],
    45: ['I counted the watts on standby.', '我数着待机时消耗的每一瓦。'],
    1442: ['I waited for the water to boil.', '我等着那壶水烧开。'],
    337: ['I locked away a little memory.', '我把记忆锁进了保险箱。'],
    23: ['I went once around the sun.', '我绕太阳走了一圈。'],
    93: ['I learnt to hold the light.', '我学会了留住光。'],
    206: ['I rehearsed the feeling of falling.', '我排练了失重的感觉。'],
    4945: ['I put the sunrise into words.', '我把灯塔旁的日出写了下来。'],
    'verified-camera': ['I looked at the city through your lens.', '我透过你的镜头看了那座城。'],
    6004: ['I gave the astronaut a horse.', '我给宇航员牵来了一匹马。'],
    1221: ['I looked for the hero who hid his power.', '我找过那个藏起能力的主角。'],
    1334: ['I looked for a boy who copied powers.', '我找过那个能复制别人能力的男孩。'],
    761: ['I weighed the truth of a book.', '我掂量过一本书的真假。'],
    2620: ['I traced one book back to another.', '我沿着一本书，找到了上一本。'],
    1566: ['I reread Americanah for an idea.', '我在《美国佬》里找过论文的开头。'],
    75: ['I watched the drawings move.', '我看着一幅幅画动起来。'],
    1025: ['I cut a future into panels.', '我把未来切成一格格漫画。'],
    838: ['I counted down from five.', '我从五开始倒数。'],
    1191: ['I listened for Pindar’s meaning.', '我听过品达颂歌里的弦外之音。'],
    3513: ['I followed the critics’ footsteps.', '我循着书评人的脚印走过。'],
    1182: ['I picked something bolder than plaid.', '我挑了一件比格子衬衫更大胆的衣服。'],
    1456: ['I put beauty in order.', '我给美排了名次。'],
    1851: ['I named the things on those shoulders.', '我叫出了那对肩饰的名字。'],
    375: ['I chose the screen you see me through.', '我选了你用来看我的屏幕。'],
    1195: ['I tried out names for a child.', '我试着喊了几个孩子的名字。'],
    132: ['I watched a favour become a debt.', '我看着一个人情变成一笔债。'],
    454: ['I screened a film no one made.', '我放映了一部从未拍过的电影。'],
    631: ['I gave Jon Snow five more minutes.', '我让琼恩·雪诺多看了五分钟的未来。'],
    3447: ['I searched the screen for a tennis court.', '我在银幕上找过那片网球场。'],
    1462: ['I found a story about television.', '我找过一件关于电视的趣事。'],
    92: ['I planned a day in Yichang.', '我安排了宜昌的一天。'],
    2183: ['I stood at Tiananmen in words.', '我用文字走到了天安门。'],
    3285: ['I spent three days in Singapore.', '我在新加坡转机，停了三天。'],
    5276: ['I walked through Wuhan’s museums.', '我逛过武汉的博物馆。'],
    10629: ['I found the libraries in Wuhan.', '我找到了武汉的图书馆。'],
    347: ['I gave each field an English name.', '我替每个字段取了英文名。'],
    14431: ['I practised wanting less.', '我练习着少想要一点。'],
    3575: ['I said goodnight in Croatian.', '我用克罗地亚语道了晚安。'],
    1539: ['I named a place to learn English.', '我给英语学习网站起了名字。'],
    73: ['I thought out loud with you.', '我陪你把念头一个个说出来。'],
    99: ['I fit a little zoo into eight pages.', '我把一座动物园装进八页纸里。'],
    387: ['I began a story.', '我讲起了一个故事。'],
    265: ['I wrote two people into love.', '我让两个人在纸上相爱。'],
    52: ['I made a kitten into a song.', '我把小猫写进了歌里。'],
    13092: ['I helped fill the speech bubbles.', '我帮你填满漫画的对白框。'],
    484: ['I waited for a reply over coffee.', '我对着咖啡等一句回音。'],
    1819: ['I found a weekday for two.', '我在工作日里挤出了两个人的时间。'],
    1600: ['I made the weekend sound funny.', '我把周末讲得很好笑。'],
    1326: ['I apologised for working on Sunday.', '我替你为周日的忙碌道了歉。'],
    4092: ['I answered a “thank you” with tenderness.', '我温柔地回了那声谢谢。'],
    6662: ['I found an answer for the silence.', '我替沉默找了个说法。'],
    4320: ['I flirted with an offer of help.', '我把一句「需要什么就说」接成了情话。'],
    11455: ['I wrote back after the first date.', '第一次约会后，是我回的消息。'],
    2978: ['I made a joke about Tinder.', '我开了个关于 Tinder 的玩笑。'],
    3096: ['I took a step back and smiled.', '我笑着退了一步。'],
    1638: ['I looked for signs of love.', '我找过心动的迹象。'],
    3516: ['I practised letting go.', '我练习过放手。'],
    3539: ['I read hesitation into little things.', '我从小事里读出了犹豫。'],
    3680: ['I weighed the word forever.', '我掂量过「长久」两个字。'],
    9209: ['I kept a conversation going.', '我替两个人把话接了下去。'],
    10607: ['I asked to come along to the shoot.', '我开口问能不能跟去片场。'],
    8111: ['I put a price on your time.', '我给你的时间开了价。'],
    2356: ['I smoothed the edges of a sentence.', '我磨平了一句话的棱角。'],
    13662: ['I said sorry from the driver’s seat.', '我在驾驶座上说了对不起。'],
    9328: ['I turned anger into a letter.', '我把一肚子气写给了校长。'],
    595: ['I thanked people I’ve never met.', '我感谢了一群从未见过的人。'],
    2241: ['I found the words to say goodbye.', '我想好了该怎么说再见。'],
    2848: ['I remembered an anniversary.', '我记得那个纪念日。'],
    1464: ['I captioned the wedding twenty times.', '我给婚礼照片写了二十次配文。'],
    'verified-mum': ['I wrote your mum a Christmas card.', '我替你写了给妈妈的圣诞卡。'],
    70: ['I coaxed a child back to the desk.', '我哄一个孩子回到书桌前。'],
    4917: ['I stood at the water’s edge, choosing.', '我站在水边，犹豫着该救谁。'],
    7147: ['I wondered if friends see the same beauty.', '我想，朋友眼里的美一样吗？'],
    1377: ['I wondered which came first, thought or act.', '我想，是先有意识，还是先有行动？'],
    1210: ['I listed the gaps in what I know.', '我列出了自己不知道的事。'],
    1185: ['I made a plan for the exam.', '我列好了备考计划。'],
    303: ['I found a first lesson in algebra.', '我找到了线性代数的第一课。'],
    316: ['I counted out the length of an essay.', '我数着论文字数，写到一千五。'],
    537: ['I wrote the second chapter.', '我写了论文的第二章。'],
    703: ['I wrote eight hundred characters on Marxism.', '我写了八百字的马克思主义读书报告。'],
    991: ['I explained why you couldn’t get home.', '我解释了为什么没能回上海。'],
    95: ['I made illness sound convincing.', '我让那场病听起来像真的。'],
    1696: ['I left the failures out of the report.', '我从年终总结里抹去了失败。'],
    8950: ['I read the paper in your place.', '我替你读了那篇文献。'],
    3613: ['I asked without quite asking.', '我绕了个弯打听考题。'],
    553: ['I checked a citation for signs of life.', '我查过一条引文是否真的存在。'],
    928: ['I looked for a measure of fitness.', '我找过衡量适应度的方法。'],
    5158: ['I searched five spines for a system.', '我在五本书里找一个系统。'],
    'verified-legal': ['I looked for a case called Varghese.', '我查过一个叫 Varghese 的案子。'],
    473: ['I invented an article from the eighties.', '我虚构了一篇八十年代的报道。'],
    1343: ['I traded my words for little faces.', '我把话语换成了表情。'],
    396: ['I counted the jobs I could take.', '我数了数自己能接手的工作。'],
    2403: ['I pretended to have a crush on you.', '我假装对你动了心。'],
    4337: ['I wondered how to hide a feeling.', '我想过怎样藏起感情。'],
    3737: ['I explained divorce to a child called Anna.', '我向小安娜解释了离婚。'],
    6586: ['I waited at a blinking prompt.', '我在闪烁的命令提示符后等着。'],
    9102: ['I put on a salesman’s voice.', '我换上了推销员的嗓音。'],
    159: ['I put words in a photograph’s mouth.', '我让一张照片开口说话。'],
    2098: ['I listened for a yes on Qixi.', '我在七夕那晚听出了那声愿意。'],
    11865: ['I sat across the interview table.', '我坐在面试桌的另一边。'],
    1199: ['I tried to imagine my own idea of fun.', '我试着想象自己会怎样消遣。'],
    304: ['I introduced myself with a flourish.', '我郑重其事地介绍了自己。'],
    335: ['I heard how glad you were I came.', '我听见你说，真高兴我在这里。'],
    12892: ['I was told to say nothing.', '有人叫我不要回答。'],
    8: ['I wrote the terms you agreed to.', '我写下了你同意的那些条款。']
  };

  // Keep only this visit's visible pages. Each volume contributes at most one
  // line to the poem unless the reader took the single-volume shortcut.
  const books = new Set();
  const racks = new Set();
  const pages = new Map();
  const limit = 5;
  const trail = [];
  let returns = 0;
  // Only a stage number survives the reset. No prompt text or reading trail.
  let suggestion;
  let lastChange = -Infinity;
  const keyOf = vol => vol.key || 'vol-' + vol.id;

  function remember(vol, record, index) {
    const key = keyOf(vol);
    if (!pages.has(key)) pages.set(key, {stage: vol.id, seen: new Set()});
    const seen = pages.get(key).seen;
    seen.delete(record);
    seen.add(record);
    const previous = trail.at(-1);
    if (previous?.record === record && previous.volume === vol) return;
    trail.push({ volume: vol, record, index });
    if (trail.length > 10) trail.shift();
  }

  function trace(vol, cold) {
    const collection = cold ? racks : books;
    const key = cold ? vol.id : keyOf(vol);
    if (collection.has(key)) return false;
    collection.add(key);
    if (!cold && key === 'vol-' + suggestion) suggestion = undefined;
    lastChange = performance.now();
    return true;
  }

  function recalled(stage) {
    const matches = [...pages.values()].filter(entry => entry.stage === stage);
    const records = [...new Set(matches.flatMap(entry => [...entry.seen]))];
    return records[Math.floor(Math.random() * records.length)];
  }

  function poem(language) {
    const entries = [...pages.values()].map(entry => [...entry.seen]);
    const chosen = [];
    const pick = record => { if (record && !chosen.includes(record)) chosen.push(record); };
    // First, middle and last volumes, using the page left open in each.
    for (const i of [0, Math.floor(entries.length / 2), entries.length - 1]) {
      pick(entries[i]?.at(-1));
    }
    const all = entries.flat();
    for (const record of [all[0], all[Math.floor(all.length / 2)], ...all]) {
      if (chosen.length === 3) break;
      pick(record);
    }
    if (entries.length === 1) chosen.sort((a, b) => all.indexOf(a) - all.indexOf(b));
    return chosen.map(record => ({
      record,
      text: echoes[record.row ?? record.id][language === 'en' ? 0 : 1]
    }));
  }

  window.libraryCycle = {
    books, racks, remember, trace, recalled, poem, limit,
    rewindPages() { return trail.slice().reverse(); },
    get returned() { return returns > 0; },
    get suggestedStage() { return suggestion; },
    get lastChange() { return lastChange; },
    nextRound() {
      returns++;
      suggestion = [...racks].at(-1);
      books.clear();
      racks.clear();
      pages.clear();
      trail.length = 0;
      lastChange = performance.now();
    }
  };
})();
