// engine.test.js — 四模板内容生成规则与渲染
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { parseStory } from '../src/parser.js';
import {
  buildThread,
  buildJuejin,
  buildBilibili,
  buildXiaohongshu,
  THREAD_MIN,
  THREAD_MAX,
} from '../src/content.js';
import { renderAll, PLATFORMS, DEFAULT_PLATFORMS } from '../src/engine.js';

const RICH_STORY = parseStory(`# Node.js 内存泄漏排查

## 发生了什么
我们的 Node.js 服务在压测到第三个小时时，内存从 300MB 一路涨到 1.2GB，最后 OOM 被杀。线上同事反馈接口开始 504，我接手时日志里全是 heap out of memory。

## 卡在哪里
一开始我怀疑是模块缓存了大数据，但翻遍业务代码也没找到明显的持有引用。用 process.memoryUsage() 只能看到 heapUsed 在涨，却看不到是谁在涨。heapdump 导出的快照有 400MB，打开后全是看不懂的内部对象。

## 怎么解决
我改用定时采样，每 5 秒记录一次 heapUsed 和 external，同时打开 --trace-gc。对照日志发现 external 一直在涨而 heap 基本平稳，问题不在 JS 堆而在非堆内存。顺着线索排查，发现是 HTTP keep-alive 连接没有复用，改成连接池后压测 6 小时内存稳定。

## 一个真实细节
最关键的线索是 external 字段：我盯着 heapUsed 看了一个下午，直到把 memoryUsage 的所有字段打印出来，才发现 external 的曲线和崩溃时间点完全重合。
`);

const MINIMAL_STORY = parseStory(`## 发生了什么
服务 OOM 了。

## 卡在哪里
找不到引用。

## 怎么解决
换成连接池。

## 一个真实细节
external 是关键。
`);

test('正常路径：X 线程条数恒在 8~12，首条钩子、末条 CTA', () => {
  for (const style of ['干货', '故事']) {
    const tweets = buildThread(RICH_STORY, style);
    assert.ok(tweets.length >= THREAD_MIN && tweets.length <= THREAD_MAX, `条数越界：${tweets.length}`);
    assert.ok(tweets[0].length > 0, '首条应为钩子');
    assert.match(tweets[tweets.length - 1], /关注|三连|转发|追更/);
  }
});

test('边界：极短 story 也能兜底到 8 条以上', () => {
  const tweets = buildThread(MINIMAL_STORY, '干货');
  assert.ok(tweets.length >= THREAD_MIN && tweets.length <= THREAD_MAX);
});

test('正常路径：风格差异作用于钩子与 CTA', () => {
  const a = buildThread(RICH_STORY, '干货');
  const b = buildThread(RICH_STORY, '故事');
  assert.notEqual(a[0], b[0]);
  assert.notEqual(a[a.length - 1], b[b.length - 1]);
});

test('正常路径：掘金骨架含 3 个标题候选/摘要/正文/标签', () => {
  for (const style of ['干货', '故事']) {
    const j = buildJuejin(RICH_STORY, style);
    assert.equal(j.titleCandidates.length, 3);
    assert.ok(j.summary.length > 10);
    assert.match(j.body, /## 背景/);
    assert.match(j.body, /## 卡点/);
    assert.match(j.body, /## 排查与解决/);
    assert.match(j.body, /## 一个真实细节/);
    assert.match(j.tags, /#经验分享|#程序员日常/);
  }
});

test('正常路径：B 站脚本三段式齐全', () => {
  for (const style of ['干货', '故事']) {
    const b = buildBilibili(RICH_STORY, style);
    assert.ok(b.opening.length > 10);
    assert.ok(b.body.length > 20);
    assert.ok(b.ending.length > 10);
    assert.match(b.body, /OOM/);
  }
});

test('正常路径：小红书九宫格恰为 9 张 + 3 个 emoji 标题', () => {
  const x = buildXiaohongshu(RICH_STORY, '干货');
  assert.equal(x.titleCandidates.length, 3);
  assert.match(x.titleCandidates[0], /🔥/);
  const slides = x.grid.split('\n').filter((l) => /^\d+\./.test(l));
  assert.equal(slides.length, 9);
  assert.ok(x.caption.includes('#'));
});

test('正常路径：四个平台全部渲染且无残留槽位', () => {
  const results = renderAll(DEFAULT_PLATFORMS, RICH_STORY, '干货', {
    templatesDir: fileURLToPath(new URL('../templates/', import.meta.url)),
    source: 'story.md',
  });
  assert.equal(results.length, 4);
  for (const r of results) {
    assert.ok(r.text.length > 50, `${r.platform} 输出过短`);
    assert.ok(!r.text.includes('{{'), `${r.platform} 残留未填充槽位`);
  }
});

test('正常路径：平台注册表覆盖四个平台的文件名', () => {
  assert.deepEqual(DEFAULT_PLATFORMS, ['x', 'juejin', 'bilibili', 'xiaohongshu']);
  assert.equal(PLATFORMS.x.fileName, 'x-thread.md');
  assert.equal(PLATFORMS.juejin.fileName, 'juejin.md');
  assert.equal(PLATFORMS.bilibili.fileName, 'bilibili.md');
  assert.equal(PLATFORMS.xiaohongshu.fileName, 'xiaohongshu.md');
});
