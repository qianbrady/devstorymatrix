// engine.js — 渲染编排：平台注册表 + 槽位组装 + 模板渲染
import { renderWithTemplate } from './templates.js';
import { buildThread, buildJuejin, buildBilibili, buildXiaohongshu } from './content.js';

/** 平台注册表：id -> 输出文件名 / 模板文件名 / 内容构建器 */
export const PLATFORMS = {
  x: {
    label: 'X（Twitter）线程',
    fileName: 'x-thread.md',
    templateName: 'x-thread.md',
    build: (story, style) => buildThread(story, style),
  },
  juejin: {
    label: '掘金长文',
    fileName: 'juejin.md',
    templateName: 'juejin.md',
    build: (story, style) => buildJuejin(story, style),
  },
  bilibili: {
    label: 'B 站口播脚本',
    fileName: 'bilibili.md',
    templateName: 'bilibili.md',
    build: (story, style) => buildBilibili(story, style),
  },
  xiaohongshu: {
    label: '小红书九宫格图文',
    fileName: 'xiaohongshu.md',
    templateName: 'xiaohongshu.md',
    build: (story, style) => buildXiaohongshu(story, style),
  },
};

/** 默认平台顺序 */
export const DEFAULT_PLATFORMS = ['x', 'juejin', 'bilibili', 'xiaohongshu'];

/**
 * 渲染单个平台。
 * @param {string} platform 平台 id（见 PLATFORMS）
 * @param {Record<string,string>} story 解析后的经历
 * @param {'干货'|'故事'} style
 * @param {{ templatesDir: string, source: string }} opts
 * @returns {{ platform: string, fileName: string, text: string }}
 * @throws {Error} 模板文件缺失等真实错误
 */
export function renderPlatform(platform, story, style, opts) {
  const spec = PLATFORMS[platform];
  if (!spec) throw new Error(`未知平台：${platform}`);
  const content = spec.build(story, style);

  const common = {
    title: `${topicFallback(story)}`,
    style,
    source: opts.source,
    generated_at: new Date().toISOString(),
  };

  let slots;
  if (platform === 'x') {
    const tweets = content;
    slots = {
      ...common,
      tweet_count: String(tweets.length),
      hook_tweet: tweets[0] ?? '',
      body_tweets: tweets
        .slice(1, -1)
        .map((t, i) => `${i + 2}. ${t}`)
        .join('\n\n'),
      cta_tweet: tweets[tweets.length - 1] ?? '',
    };
  } else if (platform === 'juejin') {
    slots = {
      ...common,
      title_candidates: content.titleCandidates.map((t, i) => `${i + 1}. ${t}`).join('\n'),
      summary: content.summary,
      body: content.body,
      tags: content.tags,
    };
  } else if (platform === 'bilibili') {
    slots = { ...common, opening: content.opening, body: content.body, ending: content.ending };
  } else {
    slots = {
      ...common,
      title_candidates: content.titleCandidates.map((t, i) => `${i + 1}. ${t}`).join('\n'),
      caption: content.caption,
      grid: content.grid,
    };
  }

  const text = renderWithTemplate(opts.templatesDir, spec.templateName, slots);
  return { platform, fileName: spec.fileName, text };
}

function topicFallback(story) {
  if (story && typeof story.title === 'string' && story.title.trim()) return story.title.trim();
  return '开发排坑实录';
}

/**
 * 渲染一批平台。
 * @param {string[]} platforms 平台 id 列表
 * @param {Record<string,string>} story
 * @param {'干货'|'故事'} style
 * @param {object} opts
 * @returns {{ platform: string, fileName: string, text: string }[]}
 */
export function renderAll(platforms, story, style, opts) {
  return platforms.map((p) => renderPlatform(p, story, style, opts));
}
