// parser.js — 解析 story.md 为结构化经历对象
// 固定小节：## 发生了什么 / ## 卡在哪里 / ## 怎么解决 / ## 一个真实细节
// 可选：文档第一行 # 标题
import { readFileSync } from 'node:fs';

/** 必填小节（顺序即规范顺序） */
export const REQUIRED_SECTIONS = ['发生了什么', '卡在哪里', '怎么解决', '一个真实细节'];

/**
 * 解析 story 文本。
 * @param {string} text 文件内容（可为空串）
 * @returns {Record<string, string>} 键为小节名/标题，值为去首尾空白、压缩连续空行的正文
 */
export function parseStory(text) {
  // 兼容 Windows 常见带 BOM 的 UTF-8 文件：剥离首字符 BOM
  const lines = String(text ?? '').replace(/^\uFEFF/, '').split(/\r?\n/);
  const sections = new Map();
  let title = null;
  let current = null;

  for (let raw of lines) {
    const line = raw.replace(/\s+$/, '');
    const h1 = line.match(/^#\s+(.+?)\s*$/);
    if (h1) {
      title = h1[1].trim();
      current = null; // 标题行之后回到文档级
      continue;
    }
    const h2 = line.match(/^#{2,}\s+(.+?)\s*$/);
    if (h2) {
      current = h2[1].trim();
      if (!sections.has(current)) sections.set(current, []);
      continue;
    }
    if (current !== null) sections.get(current).push(line);
  }

  const story = {};
  if (title) story.title = title;
  for (const [name, bodyLines] of sections) {
    const body = bodyLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (body) story[name] = body;
  }
  return story;
}

/**
 * 返回缺失的必填小节名列表（空数组 = 完整）。
 * @param {Record<string, string>} story
 * @returns {string[]}
 */
export function missingSections(story) {
  return REQUIRED_SECTIONS.filter((s) => !story[s] || !String(story[s]).trim());
}

/**
 * 读取并解析 story 文件。
 * @param {string} filePath
 * @returns {{ story: Record<string,string>, missing: string[] }}
 * @throws {Error} 文件不存在（ENOENT）
 */
export function parseStoryFile(filePath) {
  let text;
  try {
    text = readFileSync(filePath, 'utf8');
  } catch (err) {
    const e = new Error(`无法读取经历文件：${filePath}（${err.code ?? err.message}）`);
    e.code = err.code;
    throw e;
  }
  const story = parseStory(text);
  return { story, missing: missingSections(story) };
}
