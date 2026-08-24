// templates.test.js — 模板槽位填充与 TODO 兜底
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fillTemplate, loadTemplate } from '../src/templates.js';

test('正常路径：已知槽位全部被替换', () => {
  const out = fillTemplate('你好 {{name}}，风格 {{style}}', { name: 'DevStory', style: '干货' });
  assert.equal(out, '你好 DevStory，风格 干货');
});

test('边界：缺失的槽位以 TODO 标注而非崩溃', () => {
  const out = fillTemplate('A{{missing}}B', {});
  assert.match(out, /TODO/);
  assert.match(out, /missing/);
});

test('边界：值为空字符串/undefined/null 的槽位同样标 TODO', () => {
  assert.match(fillTemplate('{{a}}|{{b}}|{{c}}', { a: '', b: undefined, c: null }), /TODO/g);
  // 三个槽位全部变 TODO
  assert.equal(fillTemplate('{{a}}{{b}}', { a: '', b: null }).split('TODO').length, 3);
});

test('边界：模板里出现用户自定义的未知槽位也标 TODO，不抛错', () => {
  const out = fillTemplate('{{custom_slot}}', {});
  assert.match(out, /TODO/);
  assert.match(out, /custom_slot/);
});

test('正常路径：带空格的槽位语法 {{ name }} 同样识别', () => {
  const out = fillTemplate('{{ value }}', { value: 42 });
  assert.equal(out, '42');
});

test('异常路径：loadTemplate 对不存在的模板文件抛出 ENOENT', () => {
  assert.throws(() => loadTemplate('__no_such_dir__', 'x.md'), (err) => err.code === 'ENOENT');
});
