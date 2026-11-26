# 《旅行小恐龙》架构设计文档

版本：v0.1｜对应需求：docs/requirements.md

---

## 1. 架构总览

纯前端静态单页应用（SPA），三层结构，**数据驱动**——代码只含引擎，内容全部为 JSON 配置：

```
┌─────────────────────────────────────────────┐
│ 表现层  场景路由(庭院/屋内/商店/相册/图鉴)  DOM+SVG+CSS 动画   │
├─────────────────────────────────────────────┤
│ 引擎层  时间结算 advance() · 旅行生成器 · 世界映射 · 掉落    │
├─────────────────────────────────────────────┤
│ 数据层  worlds.json · items.json · postcards.json · 存档    │
└─────────────────────────────────────────────┘
     localStorage 持久化 ｜ 无服务端 ｜ GitHub Pages 托管
```

关键架构决策（对应需求）：
- **没有游戏循环**：`advance(state, now)` 时间差补算函数是唯一驱动源，打开页面/切回标签页时调用。
- **预计算旅行**：出发时用存档内种子一次性生成完整事件序列，归家=按时序回放。
- **世界插件化**：一个世界 = 一个 JSON 对象，加世界零代码改动。

## 2. 技术选型

| 项 | 选型 | 理由（含被否方案） |
|---|---|---|
| 框架 | 原生 ES Modules，无框架 | 场景少、状态更新频率低；React/Vue 收益不抵体积与构建复杂度 |
| 构建 | 无构建（可选 Vite 仅作本地 dev server） | Pages 直接发布静态文件；`type=module` 原生支持 |
| 语言 | JavaScript (ES2022) | 免 TS 编译链；引擎层配 JSDoc 类型注释 |
| 渲染 | DOM + CSS 动画（场景）；SVG 分层合成（明信片）；canvas 仅用于导出 PNG | 像素世界用 CSS `image-rendering: pixelated` 复用同一合成管线 |
| 存档 | localStorage（单键 JSON） | 存档 < 32KB；IndexedDB 仅在素材本地缓存时用（PWA） |
| 随机数 | mulberry32 种子化 PRNG | 旅行可重放、防刷新重抽、离线确定性 |
| 路由 | hash 路由（`#/yard` `#/home` `#/shop`） | 无 history API 404 问题，Pages 无需配置 |
| PWA | manifest + service worker（预缓存素材） | 可安装、离线 |
| 测试 | 引擎层纯函数单测（Vitest，仅开发期） | 结算正确性是核心风险点 |

## 3. 目录结构

```
/docs               需求与架构文档
/index.html
/manifest.webmanifest
/css  main.css scenes.css pixel.css
/js
  main.js           引导 + advance 调度（visibility/pageshow 触发）
  /core
    engine.js       advance(state, now) 总入口
    trip.js         旅行生成器（选世界→路线→事件序列）
    world.js        世界映射/门控/昼夜相位
    rng.js          mulberry32 + hash 种子
    graph.js        Dijkstra
    drops.js        掉落/抽奖/访客表
  /ui
    scene.js        hash 路由与场景切换
    composer.js     明信片 SVG 分层合成 + canvas 导出
    widgets.js      背包/商店/图鉴 UI
  /save
    store.js        读写/版本迁移/导入导出（Base64 存档码）
/data
  worlds/ w1_jurassic.json ... w10_penglai.json
  items.json postcards.json visitors.json lottery.json titles.json
/assets  svg/ (场景/明信片模板) pixel/ png/
```

## 4. 核心引擎设计

### 4.1 时间结算（唯一驱动）

```js
// main.js：打开/切回页面时调用
function onWake() {
  const now = Date.now();
  const delta = Math.min(now - state.last_seen, CAP_MS); // 封顶 24h
  engine.advance(state, now, delta);
  store.save(state);
  scene.render(state);
}
```

`advance` 顺序：草重生 → 沙坑冷却 → 旅行推进（预计算序列回放）→ 访客结算 → 通知。

### 4.2 旅行生成器（出发瞬间执行，产物存档）

```
trip = {
  seed, worldId, departAt, returnAt,
  route: [nodeId...], events: [{at, type, payload}...],
  staminaPlan, souvenirs, postcards
}
```

生成步骤（全部使用 `mulberry32(seed)`，seed = hash(saveId+tripNo)）：
1. 世界映射：`weightedPick(unlockedWorlds, baseWeight × 罗盘修正 × 相性修正)`
2. 读该世界 `world.json`：节点图 + 时长模型 + 事件池（含配方随机重抽开关）
3. 目的地/途径/绕路抽取（世界自定义权重字段）
4. `graph.dijkstra` 计算路线；地形消耗表结算体力（休息 3h 事件内联生成）
5. 沿途事件按时间戳展开，明信片在拍照事件处调 composer 的**模板 ID**（不渲染，归家时才渲染）

### 4.3 明信片合成管线

统一管线、按世界换皮：`composer.compose(cardId)` → 依世界 `cardStyle` 取样式包：
- 层：背景模板 → 装饰层 → 恐龙（姿势/世界皮肤：水彩/像素/水墨…）→ 伙伴 → 边框/滤镜（显微镜刻度、邮戳、图纸标注）。
- 全部 SVG 节点，导出时 `canvas.drawImage` 序列化成 PNG 下载。

### 4.4 时间作弊策略

单次补算封顶 24h；检测 `delta > 7d` 时在庭院给一只戴墨镜的小恐龙彩蛋（承认并幽默化，不惩罚——同人项目原则）。

## 5. 数据表 Schema（关键）

```jsonc
// data/worlds/w1_jurassic.json
{
  "id": "w1", "name": "侏罗纪丛林", "unlockCost": 0,
  "duration": { "min": 6, "max": 24, "unit": "h" },     // W4:{24,72} W5:{1,6}
  "stamina": { "terrainMul": 1.5, "model": "stamina" }, // W4:"fuel"
  "map": {
    "gen": "static",                                    // W2:"grid-procedural" W7:"linear"
    "nodes": [{ "id":"hot-spring", "name":"火山温泉",
                "souvenirs":["fossil-fern"], "events":["bath-restore"],
                "postcardBg":"bg-valley" }],
    "edges": [{ "a":"camp", "b":"hot-spring", "terrain":"volcano", "cost": 30 }]
  },
  "weights": { "base": 10, "season": {}, "compass": { "rust-compass": 1 } },
  "features": { "dayNight": false, "companions": false, "climateGear": false },
  "cardStyle": { "skin": "watercolor", "frame": "plain" },
  "stamp": "jurassic-stamp", "title": "初始之森"
}

// items.json（装备）
{ "id":"star-compass", "slot":"compass", "price": 800,
  "weights": { "w4": 3.0 }, "duration": { "mul": 1.2 } }

// save（localStorage 单键，带版本迁移）
{ "ver": 1, "saveId", "lastSeen", "clovers":[...20],
  "trip": null | {...预计算}, "inventory":{}, "luggage":{},
  "album":{}, "stamps":[], "knowledge":[], "titles":[], "tripsDone":0 }
```

## 6. 里程碑计划

| 里程碑 | 内容 | 验收 |
|---|---|---|
| M1 骨架 | 目录/引擎骨架/存档/庭院场景（收草、挖沙坑、居家动画） | 关页 24h 补算正确；存档码可迁移 |
| M2 旅行闭环 | 旅行生成器 + W1 完整数据 + 归家回放 + 明信片合成/导出 | 需求文档 §10 全项通过 |
| M3 世界差异化 | W2/W5（程序化地图、时间加速）+ 商店装备 + 世界映射 | 装备组合可稳定改变世界选择 |
| M4 十世界集齐 | W3~W10 + 印章/知识卡/伙伴/昼夜 + 81 难进度 | 全图鉴可达；终章明信片触发 |
| M5 发布 | PWA、性能优化、README 降险声明、部署 GitHub Pages（`.nojekyll`） | Lighthouse PWA 通过；移动端流畅 |

依赖关系：M2 是最大风险点（引擎核心），M4 纯内容生产（可并行/裁剪），M5 独立。
裁剪预案：若范围失控，首发只上 W1/W2/W5（教学+差异两档），其余世界作为后续 JSON 热更新。

## 7. 风险与对策

| 风险 | 对策 |
|---|---|
| 美术工作量爆炸（10 世界×皮肤） | 单画师单风格；恐龙世界皮肤=同一 SVG 换配色/描边；像素风用 CSS 缩放复用 |
| 结算逻辑 bug 导致进度损坏 | 引擎纯函数化 + 单测 + 每日自动存档快照（localStorage 双键轮换） |
| localStorage 清库 | 存档码导出兜底 + PWA 缓存 |
| 时间作弊 | 封顶补算 + 彩蛋化处理（见 4.4） |
| 版权 | 通用化命名/自绘美术/无商业化（需求 §1） |

## 8. 部署方案

- 仓库结构 = 上述目录，`gh-pages` 或 main 分支 `/docs` 均可；根放 `.nojekyll`。
- 相对路径引用全部资源；自定义域名可选。
- 更新流程：改 `data/worlds/*.json` → push → 玩家端 service worker 缓存版本升级后拿到新世界（"世界热更新"）。
