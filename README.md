# DevStoryMatrix — 一份真实开发经历，四端原生内容

![License](https://img.shields.io/badge/license-MIT-green)
![Python](https://img.shields.io/badge/python-3.10%2B-blue)
![Tests](https://img.shields.io/badge/tests-passing-brightgreen)
把一份 `story.md` 技术经历，一键生成 X（Twitter）线程、掘金长文、B 站口播脚本、小红书九宫格图文四份平台原生稿件。

## 解决什么问题

技术博主 / 想建立个人品牌的开发者普遍面临「内容矩阵」时间成本问题：同一段排坑经历，要分别写 X 线程、掘金长文、B 站口播稿、小红书图文，四份稿子四套语法。
DevStoryMatrix 把这件事压缩成一步：**只需把经历按固定小节写进 `story.md`，CLI 就会按四平台各自的体裁规则生成初稿**（钩子开头 / 三段式口播 / 九宫格结构 / emoji 标题等），人工再润色即可发布。

特点：

- **零依赖**：只用 Node.js 内置模块（`node:util` 的 `parseArgs` + `node:test`），不装任何 npm 包；
- **零网络**：所有文案由确定性规则从你的故事内容生成，不调用任何 API，可离线使用；
- **可定制**：模板外置在 `templates/` 目录，槽位语法 `{{slot_name}}`，改排版不用动代码；
- **有底线**：框架语言（钩子/过渡句/CTA）会因风格变化，但**不会虚构故事里的事实**（数字、时间、人物等）。

## 安装

要求 Node.js ≥ 20（开发环境 v24）。无需安装任何依赖：

```bash
git clone <你的仓库地址> devstorymatrix
cd devstorymatrix
node src/cli.js --help   # 查看用法
```

## 30 秒快速开始

1. 按以下固定小节写一份经历（`# 标题` 可选，主题词会自动从标题提取）：

```markdown
# Node.js 内存泄漏排查

## 发生了什么
服务压测三小时后 OOM 被杀。

## 卡在哪里
内存一直在涨，但找不到持有引用。

## 怎么解决
用 memoryUsage 采样，发现 external 在涨，定位到 keep-alive 连接未复用。

## 一个真实细节
关键线索是 external 字段，曲线和崩溃时间完全重合。
```

2. 运行（可整体复制）：

```bash
node src/cli.js story.md            # 默认：全部四个平台、干货风格
node src/cli.js story.md --style 故事 -p x,juejin   # 故事语气，只出 X 线程 + 掘金
```

3. 到 `out/` 目录取货：

```bash
out/x-thread.md       # X 线程：钩子 + 8~12 条推 + CTA
out/juejin.md         # 掘金长文骨架：3 标题候选 + 摘要 + 正文 + 标签
out/bilibili.md       # B 站口播：开场钩子 / 主体 / 结尾互动
out/xiaohongshu.md    # 小红书：emoji 标题 + 正文文案 + 九宫格配图文案
```

## 示例输出（模拟）

`out/x-thread.md`（节选）：

```markdown
## 第 1 条 · 钩子
一个真实的排坑实录：一开始我怀疑是某个模块缓存了大数据，但翻遍了业务代码也没找到明显的持有引用。完整排查过程拆给你看 ↓

## 中间推文
2. 我们的 Node.js 服务在压测到第三个小时时，内存占用一路从 300MB 涨到 1.2GB，最后直接 OOM 被杀。
3. 先别急着看解法——卡点本身比解法更值得记录。
...
```

`out/xiaohongshu.md`（节选）：

```markdown
## 标题候选（emoji 风格）
1. 🔥 Node.js 内存泄漏 真实排坑记录：别重蹈我的覆辙
2. 💡 一次真实排查全过程：Node.js 内存泄漏 卡点与解法
3. 📌 建议收藏：Node.js 内存泄漏 排坑实录（附真实细节）
```

完整效果请跑 `node src/cli.js examples/story.md` 后查看 `out/`。

## 命令参考

```bash
node src/cli.js [story.md] [选项]

  story.md                经历文件路径（默认 ./story.md）
  -p, --platform <列表>    逗号分隔，默认 x,juejin,bilibili,xiaohongshu
  -s, --style <风格>       干货（默认）| 故事
  -o, --out <目录>         输出目录（默认 ./out）
  -t, --templates <目录>   自定义模板目录（默认 <项目>/templates）
  -h, --help               帮助
```

## 自定义模板

`templates/` 下四个 `.md` 即四个平台的排版骨架，可整体替换或增删槽位：

- 槽位语法：`{{slot_name}}`，支持的空格变体 `{{ slot_name }}`；
- 槽位缺失或值为空时，输出 `TODO（模板槽位「xxx」未提供内容，请手动补写）`，**不会崩溃**；
- 平台可用槽位见各模板文件内的 `{{xxx}}`，公共槽位：`title / source / style / generated_at`。

示例：给 X 线程模板追加一节自定义内容：

```markdown
## 我的复盘（可选）
{{my_section}}
```

若 `my_section` 未在任何代码中提供，输出会自动标 TODO，发布前手动补写即可。

## 测试

标准命令（CI 同款）：

```bash
node --test tests/
```

**受限 shell 提示**：若你的环境禁止子进程管道（如某些容器沙箱），有两种等价入口（覆盖同一批测试文件与断言）：

```bash
node tests/run.js
# 或标准命令的单进程隔离变体：
node --test --test-isolation=none "tests/*.test.js"
```

## Roadmap

- [x] v0.1.0：story.md 解析 / 四端渲染 / 风格切换 / 平台过滤 / 外置模板
- [ ] v0.2.0：接入 LLM 扩写（无 key 时自动降级为当前规则模板，`--demo` 内置样例）
- [ ] v0.3.0：多语言输出（英文 X 线程）、小红书图片占位导出、掘金 Markdown lint 自检
- [ ] v0.4.0：内容日历（多篇 story 批处理 + 定时提醒）、数据回填（互动率回调优化标题）

## License

MIT © 2025 devstorymatrix contributors。详见 [LICENSE](LICENSE)。

## Usage

```bash
$ devstorymatrix --help
```

## Contributing

Issues and PRs welcome - run `pytest` locally before submitting.
