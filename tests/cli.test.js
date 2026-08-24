// cli.test.js — CLI 端到端（进程内调用 main，不 spawn 子进程）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { main, ROOT } from '../src/cli.js';

const TEMPLATES = path.join(ROOT, 'templates');

function makeTempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devstory-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const GOOD_STORY = `# 一次接口超时排查

## 发生了什么
线上接口突然变慢，平均耗时从 50ms 涨到 2 秒。

## 卡在哪里
加了日志发现是数据库慢查询，但 explain 之后索引都在。

## 怎么解决
换掉 ORM 的嵌套查询，改成 join 之后耗时回到 60ms。

## 一个真实细节
真正的原因是 N+1：循环里每次查询都单独走一次网络往返。
`;

const BAD_STORY = `## 发生了什么
只有这一节。

## 怎么解决
解法写在别处。
`;

test('正常路径：完整 story 渲染四个平台文件', async (t) => {
  const dir = makeTempDir(t);
  const story = path.join(dir, 'story.md');
  const out = path.join(dir, 'out');
  fs.writeFileSync(story, GOOD_STORY, 'utf8');

  const res = await main([story, '--out', out, '--templates', TEMPLATES]);
  assert.equal(res.code, 0);
  assert.equal(res.files.length, 4);
  for (const file of ['x-thread.md', 'juejin.md', 'bilibili.md', 'xiaohongshu.md']) {
    assert.ok(fs.existsSync(path.join(out, file)), `缺少 ${file}`);
  }
});

test('正常路径：--platform 过滤只渲染指定平台', async (t) => {
  const dir = makeTempDir(t);
  const story = path.join(dir, 'story.md');
  const out = path.join(dir, 'out');
  fs.writeFileSync(story, GOOD_STORY, 'utf8');

  const res = await main([story, '--platform', 'x,juejin', '--out', out, '--templates', TEMPLATES]);
  assert.equal(res.code, 0);
  assert.equal(res.files.length, 2);
  assert.ok(fs.existsSync(path.join(out, 'x-thread.md')));
  assert.ok(fs.existsSync(path.join(out, 'juejin.md')));
  assert.ok(!fs.existsSync(path.join(out, 'bilibili.md')));
  assert.ok(!fs.existsSync(path.join(out, 'xiaohongshu.md')));
});

test('异常路径：缺小节时报错并逐条列出缺失小节', async (t) => {
  const dir = makeTempDir(t);
  const story = path.join(dir, 'bad.md');
  fs.writeFileSync(story, BAD_STORY, 'utf8');

  const res = await main([story, '--templates', TEMPLATES]);
  assert.equal(res.code, 1);
  assert.match(res.error, /缺少以下必填小节/);
  const count = (sub) => res.error.split(sub).length - 1;
  // 缺失的两个小节在「缺失列表 + 允许列表」各出现，共 2 次
  assert.equal(count('## 卡在哪里'), 2);
  assert.equal(count('## 一个真实细节'), 2);
  // 未缺失的小节只出现在「允许列表」中，共 1 次
  assert.equal(count('## 发生了什么'), 1);
  assert.equal(count('## 怎么解决'), 1);
});

test('异常路径：未知平台与未知风格给出友好报错', async (t) => {
  const dir = makeTempDir(t);
  const story = path.join(dir, 'story.md');
  fs.writeFileSync(story, GOOD_STORY, 'utf8');

  const p = await main([story, '--platform', 'x,weibo', '--templates', TEMPLATES]);
  assert.equal(p.code, 1);
  assert.match(p.error, /未知平台：weibo/);

  const s = await main([story, '--style', '干货2号', '--templates', TEMPLATES]);
  assert.equal(s.code, 1);
  assert.match(s.error, /未知风格/);
});

test('异常路径：找不到经历文件时给出友好提示', async (t) => {
  const dir = makeTempDir(t);
  const res = await main([path.join(dir, 'not-exist.md'), '--templates', TEMPLATES]);
  assert.equal(res.code, 1);
  assert.match(res.error, /找不到经历文件/);
});

test('边界：自定义模板新增未知槽位时输出 TODO 而非崩溃', async (t) => {
  const dir = makeTempDir(t);
  const story = path.join(dir, 'story.md');
  const out = path.join(dir, 'out');
  const tpl = path.join(dir, 'templates');
  fs.writeFileSync(story, GOOD_STORY, 'utf8');
  fs.cpSync(TEMPLATES, tpl, { recursive: true });
  // 在 x 模板里追加一个未提供内容的槽位
  const xTpl = path.join(tpl, 'x-thread.md');
  fs.appendFileSync(xTpl, '\n\n## 附加说明\n{{my_custom_slot}}\n', 'utf8');

  const res = await main([story, '--platform', 'x', '--out', out, '--templates', tpl]);
  assert.equal(res.code, 0);
  const text = fs.readFileSync(path.join(out, 'x-thread.md'), 'utf8');
  assert.match(text, /TODO/);
  assert.match(text, /my_custom_slot/);
});

test('正常路径：--help 打印用法', async () => {
  const res = await main(['--help']);
  assert.equal(res.code, 0);
  assert.match(res.help, /DevStoryMatrix/);
});
