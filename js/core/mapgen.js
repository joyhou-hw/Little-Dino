/**
 * 程序化地图生成（core/mapgen.js）
 * map.gen === "grid"（W2 方块世界）：瓦片池洗牌铺进矩形网格，4 邻接连边。
 * 确定性：同 spec + 同 seed → 同图（种子在 trip.js 由 hash(seed+':map:'+worldId) 派生，
 * 与主 rng 消耗顺序解耦，保证预计算模型的重放一致性）。
 *
 * spec 结构（data/worlds/w2_block.json 的 map）：
 * {
 *   gen: "grid", start: "hub",
 *   grid: { w: 4, h: 4 },                       // 网格尺寸（瓦片池需 ≥ w×h）
 *   tiles: [ { id, name, souvenirs, events, postcardBg, poses, weight } ],
 *   edges: { minCost: 6, maxCost: 16 },         // 边 cost 随机区间
 *   terrains: [ { terrain: "plain", weight: 3 }, ... ]  // 边地形加权抽取
 * }
 */
import { mulberry32, weightedPick, randInt } from './rng.js';

/** Fisher-Yates 洗牌（rng 驱动，不修改原数组） */
function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 展开 grid 地图 → 标准 { gen, start, nodes, edges }。
 * start 瓦片钉在网格中心（菱形扩散的出发点），其余瓦片洗牌铺放。
 * @param {object} mapSpec  世界 JSON 的 map 节点
 * @param {number} seed     32 位种子
 */
export function expandGrid(mapSpec, seed) {
  const rng = mulberry32(seed >>> 0);
  const { w = 4, h = 4 } = mapSpec.grid ?? {};
  const tiles = mapSpec.tiles ?? [];
  if (!tiles.length) {
    return { gen: 'static', start: mapSpec.start, nodes: [], edges: [] };
  }

  // start 瓦片单独取出；池子洗牌后按序填充其余格子（不足时循环复用，数据兜底）
  const startTile = tiles.find((t) => t.id === mapSpec.start) ?? tiles[0];
  const rest = shuffle(rng, tiles.filter((t) => t.id !== startTile.id));

  const cells = new Array(w * h);
  const center = Math.floor(h / 2) * w + Math.floor(w / 2);
  let k = 0;
  for (let i = 0; i < w * h; i++) {
    cells[i] = i === center ? startTile : rest[k++ % rest.length];
  }

  // 网格坐标 → 节点 id
  const idAt = (x, y) => cells[y * w + x].id;

  // 边：右 / 下 4 邻接，地形加权抽取，cost 区间随机
  const terrains = mapSpec.terrains?.length
    ? mapSpec.terrains
    : [{ terrain: 'plain', weight: 1 }];
  const { minCost = 6, maxCost = 16 } = mapSpec.edges ?? {};
  const mkEdge = (a, b) => ({
    a,
    b,
    terrain: weightedPick(rng, terrains).terrain,
    cost: randInt(rng, minCost, maxCost),
  });

  const edges = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x + 1 < w) edges.push(mkEdge(idAt(x, y), idAt(x + 1, y)));
      if (y + 1 < h) edges.push(mkEdge(idAt(x, y), idAt(x, y + 1)));
    }
  }

  return {
    gen: 'grid',
    start: startTile.id,
    nodes: cells.map((t) => ({ ...t })),
    edges,
  };
}
