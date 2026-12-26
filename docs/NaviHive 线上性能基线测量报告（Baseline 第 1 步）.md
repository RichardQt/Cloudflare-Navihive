# NaviHive 线上性能基线测量报告（Baseline · 工作流第 1/5 步）

> 只读测量：本步未修改任何 Cloudflare / AxisNow 线上配置，未部署、未改动 D1 数据与本地业务代码。所有数字均为 2026-12-25 16:56–17:05 UTC（北京时间 2026-12-26 00:56–01:05）对 https://nav.richardli.de/ 的实测。

## 1. 测量对象与指标

- 被测站点：https://nav.richardli.de/（Cloudflare Workers + D1，访客态，全程无 Cookie、无 Authorization）
- 测量脚本：scripts/measure-baseline.sh（已提交，commit 01441d5，分支 kettu/function-worker）
- 每个目标记录的指标：HTTP 状态码、TTFB、总耗时、下载字节数、Content-Encoding、X-Cache（Worker caches.default 边缘缓存）、CF-Cache-Status、Cache-Control、CF-RAY 机房、remote_ip
- 缓存态（HIT/MISS）逐条记录、分开统计，不混合平均；登录接口因限流（5 次 / 15 分钟）刻意不测

## 2. 机器与设置（噪声来源）

| 项目 | 值 |
| --- | --- |
| 机器 | Windows 11 Pro 10.0.26200，Git Bash |
| 工具 | curl 8.19.0（zstd 1.5.7）、gawk 5.4.0、node v24.20.0 |
| 出网链路 | Clash：TUN 模式 + HTTP 代理 127.0.0.1:7890；DNS 返回 fake-IP 198.18.1.132 |
| direct 模式 | curl --noproxy "*"，remote_ip 仍为 198.18.1.132（TUN 拦截），响应确为 Cloudflare（Server: cloudflare、CF-RAY） |
| proxy 模式 | 经 127.0.0.1:7890，remote_ip=127.0.0.1 |
| 边缘机房 | CF-RAY …-SIN（新加坡），全部样本同一机房 |
| 编码 | curl --compressed（与真实浏览器一致，服务端多返回 zstd） |

结论：本机一切流量都经过 Clash，绝对耗时含本机链路开销；跨机器比较只看 TTFB 与缓存态，总耗时不可直接跨机器比较。

## 3. 基线数据（已实测）

### 3.1 direct 模式，每目标 7 次采样（16:56–16:59 UTC）

| 目标 | n | TTFB 中位数 | P25 | P75 | 最小 | 最大 | 总耗时中位数 | 缓存态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| html（/，939 B） | 7 | 0.236s | 0.223 | 0.315 | 0.206 | 0.724 | 0.315s | CF:HIT×7 |
| asset-js（约 76.3 KB zstd） | 7 | 0.349s | 0.332 | 0.391 | 0.258 | 0.654 | 0.555s | CF:HIT×7 |
| asset-css（约 10.2 KB） | 7 | 0.310s | 0.306 | 0.383 | 0.296 | 0.492 | 0.384s | CF:HIT×7 |
| configs（277 B） | 7 | 0.306s | 0.264 | 0.615 | 0.215 | 1.177 | 0.308s | X:HIT×7，CF:HIT×7 |
| favicon（519 B PNG） | 7 | 0.291s | 0.241 | 0.327 | 0.232 | 0.926 | 0.292s | X:HIT×7，CF:HIT×7 |
| groups-with-sites（约 1.71 MB zstd） | 7 | 0.390s | 0.314 | 0.401 | 0.312 | 0.570 | 4.084s | X:HIT×7，CF:HIT×7 |
| bootstrap（约 1.71 MB zstd） | 7 | 0.416s | 0.324 | 0.681 | 0.238 | 2.123 | 8.248s | X:HIT×6 + MISS×1 |
| bootstrap-cb（带 ?_cb= 查询串） | 7 | 0.385s | 0.257 | 0.387 | 0.254 | 0.928 | 7.438s | X:HIT×7（查询串无法旁路缓存） |

### 3.2 proxy 模式对照，每目标 5 次采样（16:59–17:05 UTC）

| 目标 | n | TTFB 中位数 | 总耗时中位数 | 缓存态 |
| --- | --- | --- | --- | --- |
| html | 5 | 0.361s | 0.381s | CF:HIT×5 |
| asset-js | 5 | 0.480s | 1.392s | CF:HIT×5 |
| asset-css | 5 | 0.455s | 0.506s | CF:HIT×5 |
| configs | 5 | 0.306s | 0.307s | X:HIT×4 + MISS×1 |
| favicon | 5 | 0.392s | 0.392s | X:HIT×5 |
| groups-with-sites | 5 | 0.245s | 3.438s | X:HIT×5 |
| bootstrap | 5 | 0.238s | 3.191s | X:HIT×5 |
| bootstrap-cb | 5 | 0.306s | 3.569s | X:HIT×5 |

proxy 与 direct 同量级（两者都经 Clash TUN），direct 在小资源 TTFB 上略优；总耗时波动主要来自本机链路吞吐，不代表站点差异。

### 3.3 MISS（冷缓存）态样本 — 样本量小，单独列出，不与 HIT 平均

| 目标 | 来源 | TTFB | 总耗时 |
| --- | --- | --- | --- |
| bootstrap | direct 轮次第 1 次采样 | 2.123s | 6.476s |
| groups-with-sites | 冒烟采样（N=1） | 1.992s | 6.034s |

另：proxy 轮次中 configs 出现 1 次 MISS（该轮 TTFB 区间 0.218–0.664s，未单独拆分）。

HIT 态 TTFB 中位数 0.24–0.42s；MISS 态约 2.0–2.1s（回源 D1 + Worker 执行）。MISS 难以强制复现：Worker 缓存键按路径固定（查询串无效），s-maxage=300 且真实访客会持续刷新缓存，清缓存需要写操作（本任务禁止）。

### 3.4 响应头关键事实（已实测）

- bootstrap / groups-with-sites 负载：原始 JSON 2,297,940 B，zstd 后约 1.71 MB；内容为 8 个分组、79 个站点、77 个不同域名、7 个配置键
- API HIT 态响应：Cache-Control: public, max-age=14400, s-maxage=300, stale-while-revalidate=600（浏览器 4 小时新鲜期）
- API MISS 态响应：max-age=30, s-maxage=300, stale-while-revalidate=600 — 与 HIT 态不一致，也与本 worktree 代码（两态均为 max-age=30）不一致
- HTML（939 B）与带内容 hash 的 /assets/*.js、/assets/*.css：Cache-Control: public, max-age=0, must-revalidate，CF-Cache-Status: HIT — 边缘已命中，但浏览器每次加载仍需再验证
- /api/favicon?domain=…：max-age=86400, s-maxage=604800, stale-while-revalidate=2592000（长缓存，配置合理）
- 所有 API 响应均带 Vary: Origin, Cookie
- 查询串缓存破坏（?_cb= 随机值）无法旁路缓存：bootstrap-cb 7/7 仍为 HIT（Worker 缓存键按路径固定）

## 4. 已实测 / 推断 / 待测

已实测：第 3 节全部表格与响应头；部署前端主 bundle 中同时存在 bootstrap 与旧版 sites?groupId= 代码路径（字符串级分析）；HTML 与主 bundle 中未发现 Service Worker 注册。

推断（未直接测量）：
- 首屏请求构成：HTML 1 个 + 同步 assets 2–4 个 + bootstrap 1 个 + 每个渲染站点一张 /api/favicon?domain=… 图片请求。按 79 个站点、77 个不同域名推算，冷边缘缓存下整页加载最多约 77 个 favicon Worker 请求；实际运行时请求数待浏览器网络面板确认
- 部署前端首屏实际调用的是 bootstrap 还是旧的按组 sites?groupId=，待浏览器确认

待测（后续步骤）：
- 干净浏览器（先清除 Service Worker 注册与 Cache Storage）的首屏请求数、传输量与加载时间
- 登录态（admin）接口表现 — 需要凭据，且不应把密码放进会话
- Cloudflare zone 级 Cache Rules、Workers 路由与 Assets 配置盘点 — 需要 dashboard 登录态
- AxisNow 侧路由规则、拨测点、调度目标与同步状态 — 只读盘点属后续步骤，本步不构建 AxisNow 测量，不发明任何拨测数字

## 5. 噪声与局限

1. 本机链路：Clash TUN（另有可选 HTTP 代理跳），相同字节数的总耗时波动达 2.1–22.3s；TTFB 相对稳定。总耗时仅作本机相对对照
2. 单机、单机房（SIN）测量，不代表其他地区访客
3. MISS 态样本量小（n=1–2）
4. 旧会话的浏览器测量受旧 Service Worker / Cache Storage 污染；本基线全部使用无 Cookie 的 curl 采样，不受浏览器缓存影响，可作为干净基线
5. 本步不承诺任何提升百分比 — 前后对照属于后续步骤

## 6. 给后续 Profile / 优化步骤的观察项

1. 带内容 hash 的静态资源仍为 max-age=0, must-revalidate — 可评估对 /assets/* 配置长缓存 Cache Rule 的收益（任何线上修改须先经用户确认）
2. API HIT 态 max-age=14400（4 小时）与 MISS 态 max-age=30 不一致、且与本地代码不符 — 需盘点实际部署版本与 zone 级规则；4 小时浏览器新鲜期可能让内容更新对回访者延迟可见
3. bootstrap / groups-with-sites 约 2.3 MB 原始 JSON — 在一般链路上总耗时主要由传输量决定，负载瘦身是最大杠杆（属代码/数据范围，本任务不改）
4. favicon 每站点一请求的放大效应（冷缓存下最多约 77 个 Worker 请求 / 首屏）
5. wrangler.jsonc 虽列于 .gitignore 但仍被 git 跟踪，且内含认证相关密钥哈希 — 仅提示，未复制任何值，也未改动该文件

## 7. 复现方法

```bash
# direct 模式（默认），每目标 7 次采样
bash scripts/measure-baseline.sh 7

# proxy 模式对照，每目标 5 次采样
MODE=proxy bash scripts/measure-baseline.sh 5

# 自定义输出位置
OUT=/path/to/out.csv bash scripts/measure-baseline.sh 7
```

脚本逐条输出原始 CSV（TTFB、总耗时、字节数、编码、缓存态、Cache-Control、机房、remote_ip），末尾打印各目标的中位数 / P25 / P75 / 最小 / 最大与缓存态计数。本次三份原始 CSV 保留于本机临时目录 C:/Users/shrink/AppData/Local/Temp/（navihive-baseline-20261225T165539Z-direct.csv、navihive-baseline-20261225T165559Z-direct.csv、navihive-baseline-20261225T165927Z-proxy.csv），供后续步骤前后对比。

## 8. 变更与回滚

- 本步唯一变更：新增 scripts/measure-baseline.sh 并提交（commit 01441d5，分支 kettu/function-worker），未修改任何既有文件
- 未触碰 Cloudflare / AxisNow 任何线上配置，无需回滚；如需移除脚本可 git revert 01441d5（删除文件需按规则另行确认）
