# 《旅行小恐龙》开发与测试计划

版本：v0.1 ｜ 任务分解自 architecture.md §6 ｜ 测试对应 requirements.md §10

---

## 0. 执行节奏

- 顺序执行里程碑：**开发 → 测试 → 验收 → git commit**，不跨里程碑并行。
- 每次合入前跑"节奏红线"检查（requirements §3.0：标准会话 ≤ 5 分钟）。
- 技术基线：原生 ES Modules、无构建、Vitest 仅开发期。

## 1. 里程碑任务分解

### M1 骨架（P0）
| 任务 | 产出 |
|---|---|
| T1.1 脚手架 | `index.html`、`css/`、`js/` 目录、hash 路由 `ui/scene.js`、`.nojekyll` |
| T1.2 存档 | `save/store.js`：localStorage 读写、版本迁移、Base64 存档码导入导出 |
| T1.3 引擎骨架 | `core/engine.js`：`advance()` 草重生/沙坑冷却/补算封顶 24h |
| T1.4 庭院场景 | 收草、挖沙坑、邮箱占位、居家动画、StatusBar/NavBar 组件 |
| T1.5 单测 | rng / advance / store 三套 |

**验收**：关页 24h 补算正确；存档码可迁移；标准会话 ≤ 5 分钟。

### M2 旅行闭环（P0，最大风险项）
| 任务 | 产出 |
|---|---|
| T2.1 数据 | `items.json` + `worlds/w1_jurassic.json`（≥8 节点 10 边） |
| T2.2 旅行生成器 | `core/trip.js`：世界映射（罗盘加权）→ Dijkstra 路线 → 体力结算 → 事件序列预计算 |
| T2.3 归家回放 | 事件按时间戳回放 + `ui/composer.js` 明信片合成（水彩皮肤）+ PNG 导出 |
| T2.4 打包页 | SlotRow + WorldProbBars + 出发按钮（含桌上行囊兜底） |

**验收**：requirements.md §10 全项（1-5 条）通过。

### M3 世界差异化（P1）
W2 方块 + W5 微观数据；昼夜相位与时间加速引擎开关；程序化网格地图生成器；商店 GoodsRow + wtag 标签。
**验收**：装备组合稳定改变世界选择；像素/显微镜明信片皮肤渲染正确。

### M4 十世界集齐（P2，可裁剪）
W3~W10 数据；印章/知识卡/伙伴跟随/81 难进度；终章蓬莱镜像触发。
**裁剪预案**：首发 W1/W2/W5，其余世界以 JSON 后续热更。

### M5 发布（P1）
PWA（manifest+SW 预缓存）、性能优化（首屏 <500KB）、README 降险声明、GitHub Pages 部署。
**验收**：Lighthouse PWA 通过；移动端 375px 流畅；离线可玩。

## 2. 测试计划

### 2.1 单元测试（Vitest，纯函数）

| 模块 | 用例 |
|---|---|
| `core/rng.js` | 同种子同序列；抽样分布合理（卡方）；不同种子序列不同 |
| `core/graph.js` | 已知图 Dijkstra 最短路正确；不可达节点处理 |
| `core/trip.js` | 种子回放一致；体力耗尽自动插入休息 3h 事件；时长预算不超上限 |
| `core/engine.js` | 时间快照：0 / 1h / 24h / 25h（封顶）/ 7d（封顶+彩蛋标记） |
| `core/drops.js` | 权重归一化；抽奖固定概率 1/3/9/27/60 |
| `save/store.js` | v0→v1 迁移；损坏 JSON 容错重置；save→load→save 幂等 |

### 2.2 集成测试

- 出发 → `advance` 模拟 72h → 归家事件完整回放（含明信片 ID、特产、体力事件）。
- 装备组合 → 世界映射权重计算正确（罗盘 ×3 生效）。

### 2.3 手动 checklist（每里程碑验收）

- 节奏红线：标准会话（收草→开信→打包）录屏 ≤ 5 分钟。
- 移动端 375px：触控目标、无横向滚动、暗色主题可读。
- Pages 冒烟：首屏 <500KB、相对路径、断网后可打开（M5）。

### 2.4 命令

```bash
npx vitest run          # 全量单测
npx vitest run trip     # 单模块
```

## 3. 执行期降险预案

- M2 复杂度超预期 → 先砍"绕路地"，保留 Dijkstra 主链路。
- 美术瓶颈 → 全程占位 SVG，M4 阶段统一替换（皮肤机制保证可整体换装）。
- 结算 bug → 引擎保持纯函数 + localStorage 双键轮换快照（日备）。
