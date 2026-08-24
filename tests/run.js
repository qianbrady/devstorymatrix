// tests/run.js — 单进程测试入口（本地沙箱专用）
//
// 背景：node --test 默认按「每个文件一个子进程」隔离运行。
// 在某些受限 shell（禁止子进程管道 stdio）里子进程会被拒绝（EPERM），
// 因此本入口在【单个 Node 进程内】顺序加载全部测试文件，达到同等覆盖。
// CI / 常规环境请使用标准命令：node --test tests/
//（本文件名不含 .test. 后缀，不会被标准发现规则重复执行。）

await import('./parser.test.js');
await import('./templates.test.js');
await import('./engine.test.js');
await import('./cli.test.js');

console.log('\n✔ 四个测试文件已在单进程内全部加载执行完毕。');
