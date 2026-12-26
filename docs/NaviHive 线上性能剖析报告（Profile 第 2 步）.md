# NaviHive 线上性能剖析报告（Profile · 工作流第 2 步）

- 测量对象：https://nav.richardli.de/（游客模式，未登录）
- 测量时间：2026-12-25 17:10 UTC 起，2026-12-26 凌晨完成
- 数据标签：【已实测】= 本步实际测量/抓包所得；【推断】= 由实测数据推算、未直接测量；【待测】= 需 Dashboard 登录或后续步骤验证
- 变更声明：本步未修改任何项目文件（工作区 git status 干净，HEAD 01441d5），没有可提交的改动；所有测量脚本与数据均位于系统 Temp 目录

## 一、测量方法

1. 自建 CDP profiling 脚本（Node 24 驱动 headless Chrome，无第三方依赖）：Network 域记录全部请求与编码后字节数；Profiler 域 500µs 采样；Tracing 域采集主线程事件；Performance.getMetrics 采集 ScriptDuration 等指标；页面内注入 PerformanceObserver（LCP / longtask / layout-shift / paint），以及 JSON.parse、Response.prototype.json、Storage.prototype.getItem/setItem 的耗时插桩。
2. 网络模拟：Network.emulateNetworkConditions，10Mbps/40ms 与 1.6Mbps/150ms（Fast-3G）两档。
3. 冷热严格分开：冷运行使用全新 --user-data-dir；热运行复用同一 profile（浏览器缓存持久化）。冷热数据不做平均。
4. 辅助测量：响应头探测（含 identity/gzip/br/zstd 四种压缩变体、bogus Cookie/Authorization/外部 Origin 抗扰动测试）、/api/bootstrap 逐字段字节分解、base64 图片 IHDR 尺寸解析、cloudflare-dns.com DoH 查询。
5. 基线数据来自第 1 步（artifact art_01MAQ2H2MAPGD4YXCZ15C0YKB5）与本步重跑，两者一致。

### 五次 tracing 运行总览

| 运行 | 网络条件 | profile | bootstrap 来源 | 内容就绪 | 总网络字节 |
| --- | --- | --- | --- | --- | --- |
| R1-cold | 不限速 | 全新 | Edge HIT，1132→3454ms | 3473.5ms | 2,463,736 B（92 请求，74 走网络） |
| R2-warm | 不限速 | 复用（距 R1 约 5h17m） | MISS，后台刷新仍传 1,709,827 B | FCP/LCP 672ms（localStorage SWR 渲染） | — |
| R3-cold-10M | 10Mbps/40ms | 全新 | Edge HIT，TTFB 618→结束 2090ms | 2110ms | — |
| R4-cold-3G | 1.6Mbps/150ms | 全新 | MISS，TTFB 2874→结束 11552ms | 11572ms | — |
| R5-warm-10M | 10Mbps/40ms | 复用 | 浏览器缓存直接命中（enc=0） | 632.5ms（FCP/LCP 568ms） | 15,717 B |

## 二、瓶颈排名（按成本占比，游客视角冷启动）

### 1. 内联 base64 图标 —— 占 /api/bootstrap 负载 99.0% 字节【已实测】

证据：
- /api/bootstrap 原始正文 2,297,940 B；线上压缩后约 1.71MB（gzip 1,710,681 / br 1,707,798 / zstd 1,706,193 B）。
- 逐字段分解：sites[].icon 字段合计 2,278,744 B，占站点对象字节的 99.2%；其中 16 个内联 data:image/png;base64 图标合计 2,273,812 B，占整个原始负载的 99.0%。
- 最大头：site id 108（分组 8「常用网站」），图标 1,989,718 个 base64 字符 = 1,492,272 B 二进制，IHDR 解析为 1024×1024 PNG，页面上以 24×24 CSS px 显示，解码为 4MB RGBA，单次解码实测 19–25ms；第二大 site id 100 同为 1024×1024（183,366 B）。
- 移除 icon 字段后负载实测仅 19,986 B raw / 4,629 B gzip。
- 传输时间直接决定冷启动内容就绪：10Mbps 下 Edge HIT 也需 618→2090ms（R3）；Fast-3G 下 MISS 为 2874→11552ms（R4，1.71MB 约占 8.7s）。

提出修复（数据层面，本任务明确排除改动 D1，故只提出、供你决策）：把 16 个内联图标改为 URL 引用，或离线压缩到 48×48 PNG/WebP 后再存入。
预期收益：负载 2.30MB → 约 20KB raw（移除图标后的实测值）；按 R3 实测传输速率推算，10Mbps 冷启动内容就绪从 ~2.1s 降至 0.5s 以内【推断】。
风险：需迁移 D1 数据；图标实际显示尺寸很小（24px），压缩到 48×48 对观感影响极低，但仍建议逐个确认。

### 2. 60 个第三方 faviconextractor.com 请求 —— 占冷启动请求数的 80%【已实测】

证据：
- D1 中 63 个站点的 icon 是外链 URL，其中 60 个指向 https://www.faviconextractor.com/favicon/...?larger=true。
- R1 冷启动：60 个请求全部走网络，编码后合计 611,122 B（约占总网络字节 25%），时间跨度 3592→13523ms（拖尾长达 13.5s），其中 9 个 404、1 个被 ORB 拦截。
- R2 热启动：50/60 命中浏览器缓存（仅传 14,114 B），说明这些请求可缓存，但冷启动全部穿透。

提出修复（同样是 D1 数据层面，供你决策）：把 sites.icon 中的 faviconextractor URL 批量替换为本站 /api/favicon?domain= 代理地址（worker 已有该路由，带 SSRF 校验与长缓存），或自托管图标。
预期收益：冷启动请求数 74 → 约 14 个，消除 9 个 404 与 13.5s 拖尾【推断，基于实测请求清单】。
风险：larger=true 提供高清大图，替换后图标清晰度可能下降；需数据迁移。

### 3. hashed /assets/* 仍为 max-age=0, must-revalidate —— 每次回访固定 4 次条件重验证【已实测】

证据：
- / 与 /assets/* 响应头均为 Cache-Control: public, max-age=0, must-revalidate，CF-Cache-Status: HIT——边缘缓存了，但浏览器每次加载都要回源重验证。
- R1：4 个 hashed asset 重验证共传回 112,350 B；R2：1,105 B。
- 文件名带内容哈希（如 index-Q8bmWZV_.js），内容不可变，重验证纯属浪费。

提出修复（配置层面，本步唯一可操作的候选）：在 zone 添加 Cache Rule，仅匹配 /assets/*，Browser Cache TTL 设为 1 年（immutable）。
预期收益：消除每次回访 4 次重验证 RTT；按 R3 的 40ms RTT 推算每次回访约省 160ms 以上，并省去重验证流量【推断】。
风险：【待测】需先在 Dashboard 确认 zone Cache Rule 是否影响 Workers Static Assets 的 /assets/* 响应（Workers 在 zone cache 之前执行，文档口径需实测验证）；规则务必只匹配带哈希的 /assets/* 路径、避免波及 HTML 入口，否则发版后旧资源残留。任何修改前按任务要求先交你确认。

### 4. API Edge HIT 的浏览器 TTL 被 zone 默认 4 小时覆盖 —— 双刃剑【已实测 + 文档确认】

证据：
- worker 代码把公开 API 响应设为 max-age=30, s-maxage=300；但 Edge HIT 时浏览器收到的却是 max-age=14400。本地代码与主检出仓库中没有任何 14400。经 Cloudflare 文档确认：zone 默认 Browser Cache TTL 为 4 小时（14400s），Cloudflare 取 origin max-age 与 Browser Cache TTL 中的较大值，故 HIT 时 30 被向上覆盖为 14400，MISS 时透传 30；favicon 的 max-age=86400 高于 14400 故原样透传——与实测完全吻合。
- 好的一面：R5 实测 4 小时内回访总网络字节仅 15,717 B，FCP/LCP 568ms。
- 坏的一面：内容更新后回访者最多 4 小时看到旧内容；R2（距 R1 约 5h17m）实测浏览器重新下载 1,709,827 B（渲染由 localStorage SWR 保证，FCP 仍只有 672ms）。

建议：这是「回访速度 vs 内容新鲜度」的取舍，不建议直接改小——改小会让每次回访重新传输约 1.71MB。是否调整、调成多少，留给你决策；Optimize 步骤可把它作为可选项目给出对比数据。

### 5. MISS 回源 TTFB 约 2.0–2.9s【已实测】

证据：第 1 步基线 MISS TTFB 中位数约 2.0–2.1s；本步 R4 实测 2874ms。HIT 为 0.24–0.62s。worker 端 s-maxage=300（5 分钟），且每次写操作都会 purge。
提出修复（代码/配置层面，本步不改动代码）：可把 s-maxage 调高（如 3600）。预期收益：MISS 比例下降【推断】；风险：内容更新后边缘缓存滞后最长 1 小时（写操作 purge 可缓解）；属于下步需要你确认的改动。

### 6. 主线程不是瓶颈【已实测】

- R1：ScriptDuration 0.07s，CPU 约 94% idle；Tracing 中 Layout 合计 95ms、Decode Image 72ms/78 事件、EvaluateScript 34ms。
- 页面内插桩实测：JSON.parse 2.3MB 约 1.6–3.2ms；localStorage.setItem 2.3MB 约 13–16ms；JSON.stringify 约 3–16ms。
- 唯一 longtask 为 R2 的 81ms。
- 结论：不要在 CPU/代码微优化上花力气，瓶颈在传输与数据。

## 三、次要发现

1. 所有 API 响应带 Vary: Origin, Cookie【已实测】（worker/utils/cors.ts 第 43 行）——【推断】会碎片化边缘缓存；本步未验证实际影响。
2. 2 个 cfimgbed.richardli.de 图片请求返回 500【已实测】——属于图床服务，本任务排除。
3. 冷启动 CLS 0.8483（R1）【已实测】——内容晚到导致布局跳动；热启动 CLS 0。
4. 游客每次访问都把约 2.3MB 字符串写入 localStorage（SWR 缓存键 navihive_bootstrap_swr_v2）【已实测 2,297,895 B】——【推断】与其它键争用 5MB 配额有风险；图标瘦身后此问题自动缓解。
5. 遗留端点 /api/sites?groupId=8 返回 1,513,771 B（zstd）、TTFB 2.38s，且无 Cache-Control、无 worker 缓存【已实测】——若前端已不再使用，可考虑下线（需先确认调用方）。

## 四、范围外但需要你决策的数据问题

第 1、2 名瓶颈都在 D1 数据本身（内联大图标、第三方图标 URL），而本任务明确排除「修改或清理 D1 数据」。它们合计解释了约 99% 的负载字节与 80% 的请求数。是否授权一次性数据迁移（瘦身图标 + 替换图标 URL），是 Optimize 步骤能否真正见效的前提——请你决定。

## 五、待测项（Dashboard 只读盘点未完成）

浏览器登录请求已发出但尚未完成，以下标记为【待测】，留到 Optimize 步骤再请你登录：
1. zone 的 Browser Cache TTL 当前配置值；
2. 现有 Cache Rules 清单；
3. zone Cache Rule 是否影响 Workers Static Assets 的 /assets/* 响应；
4. AxisNow（richardli.axisnow.io）中是否存在 NaviHive 服务——DoH 实测 nav.richardli.de 直接解析到 Cloudflare IP（172.67.194.179 / 104.21.20.221），NS 为 jerome/jewel.ns.cloudflare.com，【推断】导航站可能根本没有接入 AxisNow；
5. wrangler 中 Workers Cache「cache enabled」是否开启。

## 六、对 Optimize 步骤的建议

1. 首要候选（配置层、可逆）：/assets/* 的 Cache Rule（见瓶颈 3），改动前先完成第五节第 3 条验证并交你确认。
2. 数据层两项（瓶颈 1、2）收益最大但需要你授权 D1 迁移——先给迁移脚本与回滚方案，确认后再执行。
3. 优化前后用同一套脚本复测：trace.mjs + compare.cjs 已保留在 Temp 目录，基线 CSV 亦保留，可直接出 before/after 对比。
4. 不建议做：CPU/代码微优化（瓶颈 6）、缩小浏览器 TTL（瓶颈 4 的取舍）。

## 附录 A：负载分解明细【已实测】

- /api/bootstrap：raw 2,297,940 B；gzip 1,710,681；br 1,707,798；zstd 1,706,193（本地分解测量值一致，约 1.71MB）。
- icon 字段 2,278,744 B（占站点对象 99.2%）；16 个内联 data:image 合计 2,273,812 B（占 raw 99.0%）。
- 无 icon 时：19,986 B raw / 4,629 B gzip。
- 分组占比：group 8 = 2,023,212 B（其中 icon 2,014,519 B）；group 12 = 249,032 B。
- localStorage SWR 写入值 2,297,895 B；读取 2,296,711 字符耗时 0.6ms。
- 8 个分组 / 79 个站点 / 77 个不同域名（第 1 步基线）。

## 附录 B：响应头实测【已实测】

- / 与 /assets/*：Cache-Control: public, max-age=0, must-revalidate；CF-Cache-Status: HIT。
- /api/configs MISS：max-age=30, s-maxage=300, stale-while-revalidate=600，X-Cache MISS；HIT：max-age=14400。
- /api/groups、/api/sites（遗留）：无 Cache-Control，无 worker 缓存。
- /api/favicon：max-age=86400, s-maxage=604800, stale-while-revalidate=2592000。
- bogus Cookie、bogus Authorization、外部 Origin 均不影响两层缓存命中（缓存键固定为路径 + ?_cache=public_v1，忽略 query/cookie）；?_cb= 查询串也无法绕过 worker 缓存。
- /sw.js → 404；/vite.svg → 200（Assets 层）；/api/nope → 401；未知非 /api 路径 → worker 返回 404。

## 附录 C：运行明细【已实测】

- R1-cold：FCP 1156ms，LCP 1156ms（FOOTER 元素），CLS 0.8483；bootstrap HIT enc 1,709,860 B，cc max-age=14400；content-ready 代理（SWR localStorage 写入完成）3473.5ms；heapDelta 9.23MB；60 个 faviconextractor 请求 span 3592→13523ms；4 个 asset 重验证 112,350 B；2 个 cfimgbed 请求 500。
- R2-warm：FCP/LCP 672ms，CLS 0；SWR 读取 2,296,711 字符 / 0.6ms 后立即渲染；后台 bootstrap 刷新为 MISS（cc max-age=30），仍传输 1,709,827 B；50/60 faviconextractor 命中浏览器缓存（enc 14,114 B）；asset 重验证 1,105 B；1 个 81ms longtask；heapDelta 14.57MB。
- R3-cold-10M：bootstrap HIT TTFB 618ms→结束 2090ms（1.71MB 约 1.47s）；content ready 2110ms；faviconextractor span 2232→7810ms（duration 中位数 300ms，最大 679ms）。
- R4-cold-3G：bootstrap MISS TTFB 2874ms→结束 11552ms（1.71MB 约 8.7s）；content ready 11572ms；FCP 1260ms；faviconextractor span 11670→18418ms。
- R5-warm-10M：bootstrap 完全命中浏览器缓存（enc=0，cc max-age=14400）；总网络字节 15,717 B；FCP/LCP 568ms；content ready 632.5ms。

---

## 七、Round 2 补充：回应 Measure again 送回的三点（2026-12-26）【已实测】

### 7.1 浏览器重验证指标 — 已定义并基线化【已实测】

**指标定义**：暖回访（warm revisit）时 `/assets/*` 的网络请求数、条件重验证次数、编码字节数。

| 运行 | 时机 | /assets/* 网络请求 | 重验证次数 | 编码字节 | 暖回访总网络字节 |
|------|------|-------------------|-----------|---------|-----------------|
| R2-warm | Transform Rule 生效前 | 4 | 4 | 1,105 B | 1,728,383 B（bootstrap MISS） |
| R5-warm-10M | Transform Rule 生效前 | 4 | 4 | 1,085 B | 15,717 B（bootstrap 命中浏览器缓存） |
| **R7-warm** | **Transform Rule 生效后** | **0** | **0** | **0 B** | **7,483 B**（bootstrap 命中浏览器缓存） |

- R6-cold（冷启动，规则生效后）：4 个 asset 首次加载正常下载（112,454 B，符合预期），响应头确认 `max-age=31536000, immutable`。
- R7-warm（同一 profile 暖回访）：4 个 asset 全部 `fromCache=true`, `enc=0` — 浏览器零网络请求、零条件重验证。
- 公平对比（R5 vs R7，两者 bootstrap 均命中浏览器缓存）：暖回访总网络字节 15,717 B → 7,483 B，降幅约 52%【已实测；R5 为 10Mbps 模拟、R7 不限速，绝对值不可直接相比，方向性结论成立】。
- **无需 A/B 开关对比** — before/after 已由 Round 1（R2/R5）与 Round 2（R6/R7）两轮独立 tracing 分别捕获，Transform Rule 无需开关。

### 7.2 大陆视角数据 — 仍为【待测】，需你协助

- 本机所有样本经 Clash TUN 出口，CF-RAY 全部落 **SIN**（新加坡），结构上无法测量中国大陆方向的收益。
- AxisNow 切流后的大陆调度效果只有三条路径可获得：
  1. **你提供** AxisNow 控制台拨测面板的 P95/P50 数据（需登录 richardli.axisnow.io）；
  2. **你在大陆网络环境下**运行 `scripts/measure-baseline.sh` 并提供 CSV；
  3. 接受「大陆收益无法从本机验证」这一事实，不再追逐。
- 这是你的决策点 — 请告知选择哪条路径，或是否跳过。

### 7.3 配置层优化是否见顶 — 证据支持「是」【已实测 + 推断】

| 证据 | 来源 | 结论 |
|------|------|------|
| TTFB 底线未移动（html min 0.206s→0.200s） | Measure again 实测 | 边缘延迟无结构性改善 |
| AxisNow 同会话交错 A/B 差值在噪声内 | Measure again 实测 | 切流对本机 TTFB 中性 |
| /assets/* immutable 消除 4 次重验证 RTT + ~1.1KB/次暖回访 | 本步 R5 vs R7 实测 | 收益真实但量级小（~1KB + 4 RTT） |
| 99% 负载字节 + 80% 请求来自 D1 数据 | Round 1 Profile 实测 | 任务明确排除，需你授权 |
| 主线程 94% idle，ScriptDuration 0.07s | Round 1 Profile 实测 | CPU 侧无优化空间 |

**更正 Measure again 附带发现 #2**：clean-profile CDP 追踪证明当前部署前端使用 `/api/bootstrap`（R1-cold 与 R6-cold 均为 **0** 个 `groupId` 请求，bootstrap 均正常请求）。「部署前端仍用旧版 /api/sites?groupId=N」系测试浏览器的旧 Service Worker / 缓存所致，非实际部署状态。【已实测】

**结论**：配置层优化已见顶。剩余有意义的杠杆仅剩 D1 数据迁移（16 个内联 base64 图标瘦身 + 60 个 faviconextractor URL 替换），两者均需要你的明确授权——本任务排除「修改或清理 D1 数据」。

### 7.4 Round 2 新增运行明细【已实测】

- **R6-cold**（不限速，全新 profile，Transform Rule 生效后）：93 请求，总网络字节 2,461,901 B；4 个 asset 首次下载 112,454 B（cc: max-age=31536000, immutable）；bootstrap HIT enc=1,709,754 B；60 个 faviconextractor 请求（50×200, 9×404, 1 fail，enc=608,933 B）；FCP/LCP 788ms，CLS 0.8483。
- **R7-warm**（同一 profile 暖回访）：93 请求，总网络字节 **7,483 B**；4 个 asset 全部 fromCache（enc=0）；bootstrap 从浏览器缓存（enc=0）；第三方网络请求 8 个（enc=5,416 B）；FCP/LCP 620ms，CLS 0。

---

## 八、Round 3 补充：回应 Measure again Round 2 送回（2026-12-26T04:19Z）【只读验证，无新测量】

### 8.1 Measure again Round 2 结论确认【已实测，引用自 art_01MAR92T9T6J1FYFTG02WNF16G】

- Round 2 vs Round 1 的 HIT TTFB 中位数方向混合，全部落在噪声带（±0.07s）内 — 无超过噪声的收益。
- 底线未移动：html 最小值 0.200→0.194s，bootstrap 0.196→0.196s。
- 跨会话链路噪声（相同 1.707MB 负载总耗时 Baseline/R1/R2 = 9.312/0.685/1.213s）远大于待测效应。
- 最新 Optimize 仅启用观测性 AxisNow 拨测（23 大陆点、300s/轮），路由仍固定 → Cloudflare，不改变 TTFB 机制。

### 8.2 本轮只读验证结果【已实测，2026-12-26T04:19Z】

| 检查项 | 结果 |
|--------|------|
| Worktree 状态 | 干净，HEAD b852531，无未提交改动 |
| GET / | 200 |
| GET /api/configs | 200 |
| GET /api/nope | 401（鉴权正常） |
| /assets/* Cache-Control | public, max-age=31536000, immutable（Transform Rule 仍生效） |
| /api/bootstrap | X-Cache: HIT，CF: HIT，max-age=14400（与先前一致） |

无回归，无配置漂移。

### 8.3 Profile Round 3 结论：无新的可执行 profiling 方向

基于以下已确认事实：

1. **配置层已见顶**（Round 2 已证实）：TTFB 底线未动、AxisNow A/B 中性、/assets/* immutable 收益已量化但量级小（~1KB + 4 RTT/次暖回访）、主线程 94% idle。
2. **用户决策 1C 已生效**（commit b852531）：不开放 D1 数据、不改动代码、不部署。剩余唯一有意义的杠杆（D1 负载瘦身 + 图标 URL 替换，占 99% 字节 / 80% 请求）被此决策排除。
3. **大陆 P95 仍为【待测】**：AxisNow 拨测于约 04:00Z 启用，截至本轮验证（04:19Z）仅积累约 20 分钟数据 — 按 300s/轮 × 23 点，统计意义需要数小时至 24h。本机 SIN 样本结构上无法测量大陆方向。

**本轮不重新请求 D1 授权** — 用户决策 1C 已明确，Profile 尊重该边界。若未来用户改变决策，D1 数据迁移的方案与预期收益已完整记录于第二节（瓶颈 1、2）。

### 8.4 后续观察项【待测】

- AxisNow 拨测面板「拨测洞察报告」中的可用性·24h 与首字节时间 P95·24h — 积累足够数据后可判断大陆方向收益。
- 若 P95 数据显示大陆方向有显著延迟，可评估将路由从「固定 → Cloudflare」改为「拨测优选」——但这需要用户单独授权，且超出当前 1C 决策范围。

---

## 九、Round 4：Profiling 循环正式关闭（2026-12-26T04:30Z）

### 9.1 只读确认【已实测 04:30:51Z】

- Worktree 干净，HEAD `b852531"，无未提交改动。
- GET / → 200，GET /api/nope → 401 — 无回归。

### 9.2 循环耗尽确认

Measure again 已连续三轮返回「No real gain」（Round 1→2→3），自 Round 2 后零配置变更。Profile Round 2 已量化唯一配置层收益（/assets/* 重验证 4→0次），Round 3 确认无漂移、配置层见顶。用户决策 1C（commit b852531）排除了剩余唯一杠杆（D1 数据迁移）。

**再进入 Profile 只会复现相同空结果。** 本轮不捏造新的 profiling 工作。

### 9.3 仅存的用户侧输入（非 Profile 范围）

1. **大陆 P95 数据**：AxisNow 拨测面板积累约 24h 后的「拨测洞察报告」，或在大陆网络运行 `scripts/measure-baseline.sh`。
2. **新架构授权**（可选）：接入第二家大陆友好边缘提供商 + 质量优选调度 — 属重大对外变更，需用户单独授权，且超出 1C 决策范围。

没有这些新输入，性能优化工作流在此结束。所有发现、测量数据、方案与回滚配方已完整归档于本报告（v1–v4）及配套 runbook（`scripts/cache-rule-runbook.md`、`scripts/axisnow-runbook.md`）。
