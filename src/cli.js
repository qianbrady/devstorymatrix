#!/usr/bin/env node
// cli.js — DevStoryMatrix 命令行入口
// 用法：node src/cli.js [story.md] [--platform x,juejin,bilibili,xiaohongshu] [--style 干货|故事] [--out out] [--templates templates]
import { parseArgs } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseStoryFile, REQUIRED_SECTIONS } from './parser.js';
import { renderAll, PLATFORMS, DEFAULT_PLATFORMS } from './engine.js';
import { STYLES } from './content.js';

/** 项目根目录（由本文件位置推导，与 cwd 无关） */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const USAGE = `DevStoryMatrix — 四端开发者内容工厂

用法:
  node src/cli.js [story.md] [选项]

参数:
  story.md                经历文件路径（默认 ./story.md）
                          必填小节：## 发生了什么 / ## 卡在哪里 / ## 怎么解决 / ## 一个真实细节

选项:
  -p, --platform <列表>    渲染平台，逗号分隔，默认全部:
                          x,juejin,bilibili,xiaohongshu
  -s, --style <风格>      语气风格：干货（默认）| 故事
  -o, --out <目录>        输出目录（默认 ./out，自动创建）
  -t, --templates <目录>  自定义模板目录（默认 <项目>/templates，可整体覆盖）
  -h, --help              显示本帮助

示例:
  node src/cli.js examples/story.md --style 故事 --platform x,juejin
  node src/cli.js my-story.md -o dist/2025-01
`;

/**
 * 主逻辑（纯函数，便于测试）：不做任何 console 输出，结果放在返回值里。
 * @param {string[]} argv 命令行参数（不含 node 与脚本路径）
 * @param {object} [env] 可选覆盖：{ cwd, templatesDir }
 * @returns {Promise<{ code: number, files?: string[], error?: string }>}
 */
export async function main(argv, env = {}) {
  const cwd = env.cwd ?? process.cwd();
  const templatesDir =
    env.templatesDir ?? path.join(ROOT, 'templates');

  let values;
  let positionals = [];
  try {
    ({ values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        platform: { type: 'string', short: 'p', default: DEFAULT_PLATFORMS.join(',') },
        style: { type: 'string', short: 's', default: '干货' },
        out: { type: 'string', short: 'o', default: 'out' },
        templates: { type: 'string', short: 't' },
        help: { type: 'boolean', short: 'h', default: false },
      },
    }));
  } catch (err) {
    return { code: 2, error: `参数解析失败：${err.message}\n\n${USAGE}` };
  }

  if (values.help) {
    return { code: 0, files: [], error: null, help: USAGE };
  }

  if (!STYLES.includes(values.style)) {
    return { code: 1, error: `未知风格「${values.style}」，可用：${STYLES.join(' / ')}` };
  }

  const platforms = String(values.platform)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const unknown = [...new Set(platforms.filter((p) => !PLATFORMS[p]))];
  if (unknown.length > 0) {
    return {
      code: 1,
      error: `未知平台：${unknown.join('、')}。可用平台：${DEFAULT_PLATFORMS.join('、')}。`,
    };
  }
  if (platforms.length === 0) {
    return { code: 1, error: '--platform 未提供任何有效平台，请用逗号分隔平台 id。' };
  }

  const outDir = path.resolve(cwd, String(values.out));
  const templatesDirFinal = values.templates
    ? path.resolve(cwd, String(values.templates))
    : templatesDir;
  const storyFile = path.resolve(cwd, positionals[0] ?? 'story.md');
  const sourceLabel = path.basename(storyFile);

  let story;
  try {
    ({ story } = parseStoryFile(storyFile));
  } catch (err) {
    if (err.code === 'ENOENT') {
      return {
        code: 1,
        error: `找不到经历文件：${storyFile}\n提示：先在当前目录放一份 story.md，或参考 examples/story.md 的格式。`,
      };
    }
    return { code: 1, error: `读取经历文件失败：${err.message}` };
  }

  const missing = REQUIRED_SECTIONS.filter((s) => !story[s] || !String(story[s]).trim());
  if (missing.length > 0) {
    return {
      code: 1,
      error:
        `✖ 经历文件缺少以下必填小节（${sourceLabel}）：\n` +
        missing.map((s) => `  - ## ${s}`).join('\n') +
        `\n请按规范补充后再运行。允许的小节：## ${REQUIRED_SECTIONS.join(' / ## ')}`,
    };
  }

  let results;
  try {
    results = renderAll(platforms, story, values.style, {
      templatesDir: templatesDirFinal,
      source: sourceLabel,
    });
  } catch (err) {
    if (err.code === 'ENOENT') {
      return {
        code: 1,
        error: `模板文件缺失：${err.message}\n提示：请检查模板目录 ${templatesDirFinal} 下是否有对应的 .md 模板。`,
      };
    }
    return { code: 1, error: `渲染失败：${err.message}` };
  }

  fs.mkdirSync(outDir, { recursive: true });
  const files = [];
  for (const r of results) {
    const filePath = path.join(outDir, r.fileName);
    fs.writeFileSync(filePath, r.text, 'utf8');
    files.push(filePath);
  }
  return { code: 0, files, error: null };
}

// 仅在作为入口脚本时执行（ESM 入口检测）
const isEntry =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) {
  const result = await main(process.argv.slice(2));
  if (result.help) {
    console.log(result.help);
  } else if (result.error) {
    console.error(result.error);
  } else if (result.files) {
    console.log(`✔ 已生成 ${result.files.length} 份稿件：`);
    for (const f of result.files) console.log(`  - ${f}`);
    console.log('下一步：打开稿件人工润色；模板可改 templates/ 目录自定义排版。');
  }
  process.exitCode = result.code;
}
