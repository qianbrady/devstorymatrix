// content.js — 四端内容的确定性生成规则（零网络、零 LLM）
// 所有文案均基于 story 真实内容组合；风格差异（干货/故事）只作用于
// 钩子、过渡句、CTA 等「框架性语言」，不虚构故事里的事实。

export const STYLES = ['干货', '故事'];

/** 单条推文长度上限（X 标准） */
const TWEET_MAX = 280;
/** 线程条数下限/上限 */
export const THREAD_MIN = 8;
export const THREAD_MAX = 12;

// ---------------------------------------------------------------------------
// 文本工具
// ---------------------------------------------------------------------------

/** 按行与终结标点切句：保留标点，过滤空白 */
export function splitSentences(text) {
  const source = String(text ?? '');
  if (!source.trim()) return [];
  return source
    .split(/\r?\n+/)
    .flatMap((line) => {
      const parts = line
        .split(/(?<=[。！？!?])/)
        .map((s) => s.trim())
        .filter(Boolean);
      return parts.length > 0 ? parts : [line.trim()].filter(Boolean);
    })
    .filter(Boolean);
}

/** 切分长文本为不超过 TWEET_MAX 的推文块（优先在逗号处断，兜底硬切） */
export function toTweetChunks(text) {
  const chunks = [];
  for (let sentence of splitSentences(text)) {
    sentence = sentence.trim();
    while (sentence.length > TWEET_MAX) {
      const head = sentence.slice(0, TWEET_MAX);
      const cut = Math.max(head.lastIndexOf('，'), head.lastIndexOf(','), head.lastIndexOf('、'));
      const idx = cut > 60 ? cut + 1 : TWEET_MAX;
      chunks.push(head.slice(0, idx).trim());
      sentence = sentence.slice(idx).trim();
    }
    if (sentence) chunks.push(sentence);
  }
  return chunks;
}

function firstSentence(text) {
  return splitSentences(text)[0] ?? '';
}

/** 去掉句末终结标点，避免与后续拼接的句号重复 */
function stripTerminal(text) {
  return String(text ?? '').replace(/[。！？!?]+$/, '');
}

/** 从故事中推导主题词：标题（优先取「：」前段）> 怎么解决首句（截断）> 兜底 */
export function topicOf(story) {
  if (story && typeof story.title === 'string' && story.title.trim()) {
    const title = story.title.trim();
    const head = title.split(/[：:]/)[0].trim();
    if (head && head.length <= 14) return head;
    return title.length > 14 ? `${title.slice(0, 14)}…` : title;
  }
  const solved = firstSentence(story?.['怎么解决']);
  if (solved) return solved.length > 16 ? `${solved.slice(0, 16)}…` : solved;
  return '技术排坑';
}

/** 故事版 / 干货版框架语言（不承载事实） */
const FRAMING = {
  干货: {
    hook: (stuck, happened) =>
      stuck
        ? `一个真实的排坑实录：${stripTerminal(stuck)}。完整排查过程拆给你看 ↓`
        : `一次真实的开发者经历复盘：${happened}`,
    bridges: [
      '先别急着看解法——卡点本身比解法更值得记录。',
      '排查是这么一步步推进的：',
      '关键线索其实一直就在眼前。',
    ],
    filler: [
      '很多人卡住，是因为一开始就猜错了方向。',
      '事后复盘，成本最低的一步是把现象先讲清楚。',
      '核心原则就一条：先定位，再动手。',
    ],
    cta: '觉得有用的话，点个赞 / 转发给需要的同事；关注我，每周拆解一个真实排坑。',
    summary: '本文记录一次真实的技术排查经历：现象、卡点、解法与一个关键细节。重点不在答案，而在「先定位、再动手」的排查顺序——这份复盘值得收藏。',
    takeaway: '最大的收获不是解法本身，而是把「现象 → 假设 → 验证」走完整。遇到同类问题时，先写清现象，再动手改代码。',
    tags: ['经验分享', 'Debug', '踩坑实录', '技术复盘', '编程', '成长'],
    opening: (happened, stuck) =>
      `大家好，今天分享一个真实的排坑经历。事情是这样的：${stripTerminal(happened)}。问题真正麻烦的地方在于——${stripTerminal(stuck)}。`,
    ending: '如果你也有过类似的经历，欢迎在评论区聊聊你是怎么处理的；觉得有用的话，一键三连支持一下，下次继续分享真实排坑。',
  },
  故事: {
    hook: (stuck, happened) =>
      stuck
        ? `今天的 Thread 从一个真实 Bug 说起：${stripTerminal(stuck)}。它差点让我放弃，但最后只靠一个细节翻盘。`
        : `记录一次真实的开发者经历：${happened}。`,
    bridges: [
      '——这就是当时的现场。真正的麻烦，其实在后面。',
      '排查到这里，我几乎想放弃了。',
      '转机出现在一个不起眼的细节上。',
    ],
    filler: [
      '回过头看，当时最该做的其实是先停下来梳理现象。',
      '很多看似玄学的问题，最后都输给了耐心。',
      '这次之后，我把排查步骤写成了自己的清单。',
    ],
    cta: '这个故事还有后续，关注我追更。也欢迎在评论区讲讲你遇到过的离谱 BUG。',
    summary: '这不是一篇教程，而是一段真实经历：从一脸懵，到反复试错，再到一个细节翻盘。如果你也被类似问题卡过，你应该能在这篇里看到自己。',
    takeaway: '这次经历教会我两件事：一是别慌，先把现象记下来；二是那些不起眼的细节，往往才是答案。',
    tags: ['程序员日常', 'Debug', '踩坑实录', '技术故事', '成长', '代码人生'],
    opening: (happened, stuck) =>
      `兄弟们，今天必须讲讲我最近踩的一个大坑。事情要从头说起——${stripTerminal(happened)}。但问题真正麻烦的地方在于：${stripTerminal(stuck)}。`,
    ending: '这期就到这里。如果这个故事对你有帮助，点个赞、转发给正在被 Bug 折磨的朋友；评论区聊聊你遇到过的离谱 Bug，咱们下期见。',
  },
};

// ---------------------------------------------------------------------------
// 一、X（Twitter）线程：钩子开头 + 8~12 条推 + CTA 结尾
// ---------------------------------------------------------------------------

/**
 * @param {Record<string,string>} story
 * @param {'干货'|'故事'} style
 * @returns {string[]} 推文数组（长度在 [THREAD_MIN, THREAD_MAX]）
 */
export function buildThread(story, style) {
  const f = FRAMING[style];
  const happened = toTweetChunks(story['发生了什么']).slice(0, 2);
  const stuck = toTweetChunks(story['卡在哪里']).slice(0, 2);
  const solved = toTweetChunks(story['怎么解决']).slice(0, 2);
  const detail = toTweetChunks(story['一个真实细节']).slice(0, 1);

  const tweets = [];
  tweets.push(f.hook(firstSentence(story['卡在哪里']), firstSentence(story['发生了什么'])));

  happened.forEach((t) => tweets.push(t));
  if (stuck.length) {
    if (happened.length) tweets.push(f.bridges[0]);
    stuck.forEach((t) => tweets.push(t));
  }
  if (solved.length) {
    if (stuck.length || happened.length) tweets.push(f.bridges[1]);
    solved.forEach((t) => tweets.push(t));
  }
  if (detail.length) {
    tweets.push(f.bridges[2]);
    detail.forEach((t) => tweets.push(t));
  }
  tweets.push(f.cta);

  // 兜底到 [THREAD_MIN, THREAD_MAX]：不足则插入反思句，超出则合并中间推文
  let i = 0;
  while (tweets.length < THREAD_MIN && i < f.filler.length) {
    tweets.splice(tweets.length - 1, 0, f.filler[i]);
    i += 1;
  }
  while (tweets.length > THREAD_MAX && tweets.length > THREAD_MIN) {
    const idx = Math.floor((tweets.length - 1) / 2);
    tweets.splice(idx, 1);
  }
  return tweets;
}

// ---------------------------------------------------------------------------
// 二、掘金长文骨架
// ---------------------------------------------------------------------------

/**
 * @returns {{ titleCandidates: string[], summary: string, body: string, tags: string }}
 */
export function buildJuejin(story, style) {
  const f = FRAMING[style];
  const topic = topicOf(story);
  const titleCandidates =
    style === '干货'
      ? [
          `从卡住到解决：${topic} 完整排坑记录`,
          `${topic} 排坑实录：现象、卡点与解法`,
          `复盘一次真实排坑：${topic} 的定位与修复`,
        ]
      : [
          `从崩溃到释然：${topic} 真实排坑全记录`,
          `一个细节翻盘：${topic} 排查过程复盘`,
          `这一次，我差点被 ${topic} 劝退`,
        ];

  const happened = story['发生了什么'] || '';
  const stuck = story['卡在哪里'] || '';
  const solved = story['怎么解决'] || '';
  const detail = story['一个真实细节'] || '';

  const summary =
    style === '干货'
      ? `${firstSentence(happened)} ${stripTerminal(firstSentence(stuck))}。经过一步步排查，最终问题得到解决：${stripTerminal(firstSentence(solved))}。全文记录现象、卡点与解法顺序，重点在「先定位、再动手」。`
      : `${firstSentence(happened)} 后来我在这上面卡了很久：${stripTerminal(firstSentence(stuck))}。${f.summary}`;

  const body = [
    '## 背景：发生了什么',
    happened,
    '## 卡点：到底卡在哪里',
    stuck,
    '## 排查与解决',
    solved,
    '## 一个真实细节',
    detail,
    '## 经验小结',
    f.takeaway,
  ]
    .map((s) => String(s).trim())
    .join('\n\n');

  const tags = [`- #${topic.replace(/\s+/g, '')}`, ...f.tags.map((t) => `- #${t}`)].join('\n');

  return { titleCandidates, summary, body, tags };
}

// ---------------------------------------------------------------------------
// 三、B 站三段式口播脚本
// ---------------------------------------------------------------------------

/**
 * @returns {{ opening: string, body: string, ending: string }}
 */
export function buildBilibili(story, style) {
  const f = FRAMING[style];
  const happened = story['发生了什么'] || '';
  const stuck = story['卡在哪里'] || '';
  const solved = story['怎么解决'] || '';
  const detail = story['一个真实细节'] || '';

  const opening = f.opening(firstSentence(happened), firstSentence(stuck));

  const body = [
    happened,
    '然后问题就来了：',
    stuck,
    '排查的过程其实挺磨人，一开始也试过几个方向，最后是这样解决的：',
    solved,
    '这里有个特别关键的真实细节：',
    detail,
    '回头看，这件事给我最大的启发是：',
    f.takeaway,
  ]
    .map((s) => String(s).trim())
    .join('\n\n');

  return { opening, body, ending: f.ending };
}

// ---------------------------------------------------------------------------
// 四、小红书九宫格图文
// ---------------------------------------------------------------------------

/**
 * @returns {{ titleCandidates: string[], caption: string, grid: string }}
 */
export function buildXiaohongshu(story, style) {
  const f = FRAMING[style];
  const topic = topicOf(story);
  const titleCandidates = [
    `🔥 ${topic} 真实排坑记录：别重蹈我的覆辙`,
    `💡 一次真实排查全过程：${topic} 卡点与解法`,
    `📌 建议收藏：${topic} 排坑实录（附真实细节）`,
  ];

  const happened = toTweetChunks(story['发生了什么']);
  const stuck = toTweetChunks(story['卡在哪里']);
  const solved = toTweetChunks(story['怎么解决']);
  const detail = toTweetChunks(story['一个真实细节']);

  const caption = [
    `${happened[0] ?? '（正文见评论区/图片）'}`,
    '',
    `但真正让我头疼的是：${stuck[0] ?? '（见正文）'}`,
    '',
    `最后是这样解决的：${solved[0] ?? '（见正文）'}`,
    '',
    `还有一个真实细节：${detail[0] ?? '（场景留白，可补一张截图）'}`,
    '',
    `#${topic.replace(/\s+/g, '')} #程序员的日常 #排坑 #Debug #技术分享 #成长日记`,
  ].join('\n');

  const gridSlides = [
    `封面｜${topic} 真实排坑记录`,
    `发生了什么：${happened[0] ?? '（内容待补，见正文）'}`,
    `卡点 1：${stuck[0] ?? '（内容待补，见正文）'}`,
    `卡点 2：${stuck[1] ?? '（可放排查中的截图留白）'}`,
    `排查 1：${solved[0] ?? '（内容待补，见正文）'}`,
    `解法关键：${solved[1] ?? '（可放修复前后对比截图）'}`,
    `真实细节：${detail[0] ?? '（可放关键日志截图）'}`,
    `经验总结：${f.takeaway}`,
    '结尾｜点赞+收藏+关注，连载真实排坑，不迷路',
  ];
  const grid = gridSlides.map((s, idx) => `${idx + 1}. ${s}`).join('\n');

  return { titleCandidates, caption, grid };
}
