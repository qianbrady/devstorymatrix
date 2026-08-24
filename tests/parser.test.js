// parser.test.js — story.md 解析与缺节校验
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseStory, missingSections, REQUIRED_SECTIONS } from '../src/parser.js';

const FULL_STORY = `# 标题：一次内存泄漏排查

## 发生了什么
服务压测三小时后 OOM。

## 卡在哪里
内存一直在涨，但找不到持有引用。

## 怎么解决
用 memoryUsage 采样，发现 external 在涨。

## 一个真实细节
关键线索是 external 字段。
`;

test('正常路径：解析完整 story（含标题与四个小节）', () => {
  const story = parseStory(FULL_STORY);
  assert.equal(story.title, '标题：一次内存泄漏排查');
  for (const key of REQUIRED_SECTIONS) {
    assert.ok(story[key], `缺少小节 ${key}`);
  }
  assert.match(story['发生了什么'], /服务压测三小时后 OOM/);
});

test('边界：CRLF 换行与多余空行被正确归一化', () => {
  const crlf = FULL_STORY.replace(/\n/g, '\r\n').replace('发生了什么\n', '发生了什么\r\n\r\n\r\n');
  const story = parseStory(crlf);
  assert.equal(story['卡在哪里'], '内存一直在涨，但找不到持有引用。');
});

test('正常路径：缺一小节时只列出缺失的那一小节', () => {
  const noDetail = FULL_STORY.replace(/## 一个真实细节[\s\S]*$/, '');
  const story = parseStory(noDetail);
  assert.deepEqual(missingSections(story), ['一个真实细节']);
});

test('边界：空文件时四个小节全部缺失', () => {
  assert.deepEqual(missingSections(parseStory('')), REQUIRED_SECTIONS);
});

test('边界：小节标题带多余空格也能识别', () => {
  const messy = FULL_STORY.replace('## 卡在哪里', '##   卡在哪里   ');
  assert.equal(missingSections(parseStory(messy)).length, 0);
});

test('正常路径：缺少特定小节但在正文中出现的文字不算小节', () => {
  // 「怎么解决」只出现在一个普通段落（# 级标题也算文档级，不归属小节）
  const onlyH1 = `# 怎么解决\n\n## 发生了什么\n发生了。\n\n## 卡在哪里\n卡住了。\n\n## 一个真实细节\n细节。\n`;
  assert.deepEqual(missingSections(parseStory(onlyH1)), ['怎么解决']);
});

test('边界：带 UTF-8 BOM 的文件也能正常解析（Windows 记事本产物）', () => {
  const withBom = `\uFEFF${FULL_STORY}`;
  assert.equal(missingSections(parseStory(withBom)).length, 0);
  assert.equal(parseStory(withBom).title, '标题：一次内存泄漏排查');
});
