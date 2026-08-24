# Node.js 内存泄漏：一次从崩溃到定位的真实经历

## 发生了什么

我们的 Node.js 服务在压测到第三个小时时，内存占用一路从 300MB 涨到 1.2GB，最后直接 OOM 被杀。线上同事反馈接口开始 504，我接手时日志里全是 `heap out of memory`。

## 卡在哪里

一开始我怀疑是某个模块缓存了大数据，但翻遍了业务代码也没找到明显的持有引用。用 `process.memoryUsage()` 只能看到 heapUsed 在涨，却看不到是谁在涨。heapdump 导出的快照有 400MB，用 Chrome DevTools 打开后全是看不懂的内部对象，无从下手。

## 怎么解决

我改用定时采样：每 5 秒记录一次 `heapUsed` 和 `external`，同时把 `--trace-gc` 打开。对照日志发现 `external` 一直在涨而 heap 基本平稳——问题不在 JS 堆，而在非堆内存。顺着这条线索排查，发现是 HTTP 客户端的 keep-alive 连接没有复用，每次请求都新建 socket，旧的 socket 被 `--keep-alive` 超时参数锁定，最终堆积成泄漏。改成连接池复用后，压测 6 小时内存稳定在 400MB 以内。

## 一个真实细节

定位时最关键的线索是 `external` 字段：当时我盯着 `heapUsed` 看了整整一个下午，直到无意间把 `memoryUsage()` 的所有字段打印出来，才发现 `external` 的曲线和崩溃时间点完全重合。这个细节教会我：排查内存问题，先分清楚「堆内」和「堆外」。
