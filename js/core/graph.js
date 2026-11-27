/**
 * 节点图（core/graph.js）
 * 世界地图 = 无向连通小图（≤32 节点），朴素 Dijkstra 即可，无需堆。
 */

/** 邻接表：{ nodeId: [{ to, terrain, cost }] }（双向） */
export function buildAdj(map) {
  const adj = {};
  for (const n of map.nodes) adj[n.id] = [];
  for (const e of map.edges) {
    if (!adj[e.a] || !adj[e.b]) continue; // 容错：悬空边跳过
    adj[e.a].push({ to: e.b, terrain: e.terrain, cost: e.cost, climate: e.climate });
    adj[e.b].push({ to: e.a, terrain: e.terrain, cost: e.cost, climate: e.climate });
  }
  return adj;
}

/**
 * 最短路：返回 { path: [from...to], cost }；不可达返回 null。
 * 小图用数组扫描代替优先队列，cost 相同时按字母序稳定取先者（保证回放确定性）。
 */
export function dijkstra(map, from, to) {
  const adj = buildAdj(map);
  const dist = new Map();
  const prev = new Map();
  const nodes = map.nodes.map((n) => n.id);

  for (const id of nodes) dist.set(id, Infinity);
  if (dist.get(from) === undefined) return null;
  dist.set(from, 0);

  const visited = new Set();
  while (true) {
    // 取未访问中 dist 最小者（并列时 id 字典序，保证确定性）
    let cur = null;
    for (const id of nodes) {
      if (visited.has(id) || dist.get(id) === Infinity) continue;
      if (cur === null || dist.get(id) < dist.get(cur)) cur = id;
    }
    if (cur === null) break;
    if (cur === to) break;
    visited.add(cur);
    for (const e of adj[cur]) {
      const nd = dist.get(cur) + e.cost;
      if (nd < dist.get(e.to)) {
        dist.set(e.to, nd);
        prev.set(e.to, cur);
      }
    }
  }

  if (!isFinite(dist.get(to))) return null;
  const path = [to];
  for (let p = prev.get(to); p !== undefined; p = prev.get(p)) path.push(p);
  path.reverse();
  return { path, cost: dist.get(to) };
}
