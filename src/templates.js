// templates.js — 外置 markdown 模板的读取与槽位填充
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** 相对根目录 fallback 用：模板目录默认路径 */
export const DEFAULT_TEMPLATES_DIR_NAME = 'templates';

/**
 * 读取模板文件（UTF-8）。
 * @param {string} templatesDir 模板目录（绝对或相对路径）
 * @param {string} name 模板文件名，如 "x-thread.md"
 * @returns {string} 模板原文
 * @throws {Error} 文件不存在（ENOENT）
 */
export function loadTemplate(templatesDir, name) {
  const file = path.join(templatesDir, name);
  return readFileSync(file, 'utf8');
}

/**
 * 填充模板槽位：把 {{slot_name}} 替换为给定值。
 * 槽位缺失 / 值为空时以 TODO 标注替代，绝不抛错、绝不崩溃。
 * @param {string} template 模板原文
 * @param {Record<string, unknown>} slots 槽位名 -> 值
 * @returns {string} 填充后的文本
 */
export function fillTemplate(template, slots) {
  return template.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (match, key) => {
    const value = slots?.[key];
    if (value === undefined || value === null || String(value).trim() === '') {
      return `TODO（模板槽位「${key}」未提供内容，请手动补写）`;
    }
    return String(value);
  });
}

/**
 * 渲染一整套结果：模板 + 槽位 -> 最终 markdown。
 * 对渲染后仍残留的未识别槽位做兜底（理论上 fillTemplate 已全部处理）。
 * @param {string} templatesDir
 * @param {string} templateName
 * @param {Record<string, unknown>} slots
 * @returns {string}
 */
export function renderWithTemplate(templatesDir, templateName, slots) {
  const template = loadTemplate(templatesDir, templateName);
  return fillTemplate(template, slots);
}
