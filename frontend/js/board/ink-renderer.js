(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';

  function svg(tag, attrs = {}) {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) {
      node.setAttribute(key, value);
    }
    return node;
  }

  function renderObject(item, container, extra = null) {
    const image = svg('svg', {
      viewBox: `0 0 ${item.viewWidth} ${item.viewHeight}`,
      preserveAspectRatio: 'none',
      width: '100%',
      height: '100%',
      'aria-label': 'Рисунок',
    });
    image.classList.add('drawing-svg');
    const id = `drawing-mask-${item.id}`;
    const defs = svg('defs');
    const mask = svg('mask', {
      id,
      maskUnits: 'userSpaceOnUse',
      x: 0,
      y: 0,
      width: item.viewWidth,
      height: item.viewHeight,
      'mask-type': 'luminance',
    });
    mask.append(
      svg('rect', {
        x: 0,
        y: 0,
        width: item.viewWidth,
        height: item.viewHeight,
        fill: 'white',
      }),
    );
    for (const erase of extra ? [...item.erasures, extra] : item.erasures) {
      mask.append(
        svg('path', {
          d: erase.path,
          fill: 'none',
          stroke: 'black',
          'stroke-width': erase.width,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          transform: `scale(1 ${erase.height / erase.width})`,
        }),
      );
      const path = mask.lastChild;
      path.setAttribute('d', BoardInkGeometry.maskPath(erase));
    }
    defs.append(mask);
    image.append(
      defs,
      svg('path', {
        d: item.path,
        fill: 'none',
        stroke: item.color,
        'stroke-width': item.size,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        mask: `url(#${id})`,
      }),
    );
    container.querySelector('.drawing-svg')?.remove();
    container.prepend(image);
  }
  const api = {
    renderObject,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardInkRenderer = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
