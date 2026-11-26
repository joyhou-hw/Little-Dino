/**
 * hash 路由（ui/scene.js）
 * 六屏：#/yard #/home #/shop #/luggage #/album #/collection
 * 无 history API，GitHub Pages 零配置。
 */
import { renderYard } from './scenes/yard.js';
import { renderHome } from './scenes/home.js';
import { renderPlaceholder } from './scenes/placeholder.js';

export const ROUTES = {
  yard: { title: '庭院', render: renderYard },
  home: { title: '屋内', render: renderHome },
  shop: { title: '商店', render: (el, state, actions) => renderPlaceholder(el, state, actions, {
    icon: 'shop', title: '小商店备货中',
    desc: '旅行装备将在下次更新上架：便当、时空罗盘、防护服…',
  }) },
  luggage: { title: '打包行李', render: (el, state, actions) => renderPlaceholder(el, state, actions, {
    icon: 'luggage', title: '打包行李即将开放',
    desc: '5 个行李槽与世界概率预览，等旅行系统一起上线。',
  }) },
  album: { title: '明信片', render: (el, state, actions) => renderPlaceholder(el, state, actions, {
    icon: 'album', title: '邮箱还没有来信',
    desc: '小恐龙的第一次旅行将从打包行李开始。',
  }) },
  collection: { title: '图鉴', render: (el, state, actions) => renderPlaceholder(el, state, actions, {
    icon: 'collection', title: '收集图鉴建设中',
    desc: '明信片墙、印章册、知识卡，都会收藏在这里。',
  }) },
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
