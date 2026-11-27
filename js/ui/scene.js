/**
 * hash 路由（ui/scene.js）
 * 六屏：#/yard #/home #/shop #/luggage #/album #/collection
 * 无 history API，GitHub Pages 零配置。
 */
import { renderYard } from './scenes/yard.js';
import { renderHome } from './scenes/home.js';
import { renderPlaceholder } from './scenes/placeholder.js';
import { renderLuggage } from './scenes/luggage.js';
import { renderAlbum } from './scenes/album.js';
import { renderCollection } from './scenes/collection.js';

export const ROUTES = {
  yard: { title: '庭院', render: renderYard },
  home: { title: '屋内', render: renderHome },
  shop: { title: '商店', render: (el, state, actions) => renderPlaceholder(el, state, actions, {
    icon: 'shop', title: '小商店备货中',
    desc: '旅行装备将在下次更新上架：便当、时空罗盘、防护服…',
  }) },
  luggage: { title: '打包行李', render: renderLuggage },
  album: { title: '明信片', render: renderAlbum },
  collection: { title: '图鉴', render: renderCollection },
};

/** 当前路由 id（非法 hash 回落庭院） */
export function currentRouteId() {
  const id = location.hash.replace(/^#\/?/, '');
  return ROUTES[id] ? id : 'yard';
}

export function navigate(routeId) {
  if (ROUTES[routeId]) location.hash = '#/' + routeId;
}

/** hashchange → 回调 */
export function startRouter(onChange) {
  window.addEventListener('hashchange', () => onChange(currentRouteId()));
}
