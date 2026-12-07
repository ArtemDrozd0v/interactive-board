(function (root) {
  'use strict';

  const scope = new paper.PaperScope();
  scope.setup(new scope.Size(1, 1));
  const cache = new WeakMap();
  const MAX_SAMPLES = 4000;
  const finite = value => Number.isFinite(value) && Math.abs(value) <= 1e9;

  function makePath(data, options = {}) {
    scope.activate();
    return new scope.Path({ pathData: data, insert: false, ...options });
  }

  function validPath(data) {
    if (typeof data !== 'string' || data.length > 200000 ||
        !/^[MmLlHhVvCcSsQqTtAaZz0-9eE+.,\s-]+$/.test(data)) {
      return false;
    }
    const numbers = data.match(/[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g);
    if (!numbers?.every(number => finite(Number(number)))) {
      return false;
    }
    try {
      const path = makePath(data);
      return path.segments.length > 0 && path.segments.every(segment =>
        [segment.point, segment.handleIn, segment.handleOut].every(point => finite(point.x) && finite(point.y)));
    } catch {
      return false;
    }
  }

  function validObject(item) {
    return item && item.type === 'drawing' &&
      ['x', 'y', 'w', 'h', 'viewWidth', 'viewHeight', 'size'].every(key => finite(item[key])) &&
      item.w > 0 && item.h > 0 && item.viewWidth > 0 && item.viewHeight > 0 &&
      item.size >= 1 && item.size <= 180 && /^#[0-9a-f]{6}$/i.test(item.color) &&
      validPath(item.path) && Array.isArray(item.erasures) && item.erasures.length <= 5000 &&
      item.erasures.every(erasure => erasure && validPath(erasure.path) &&
        finite(erasure.width) && finite(erasure.height) && erasure.width > 0 && erasure.height > 0);
  }

  function validLegacy(strokes) {
    if (strokes === undefined) {
      return true;
    }
    let count = 0;
    return Array.isArray(strokes) && strokes.length <= 5000 && strokes.every(stroke =>
      stroke && ['pen', 'eraser'].includes(stroke.tool) && /^#[0-9a-f]{6}$/i.test(stroke.color) &&
      finite(stroke.size) && stroke.size >= 1 && stroke.size <= 180 &&
      Array.isArray(stroke.points) && stroke.points.length > 0 &&
      (count += stroke.points.length) <= 200000 &&
      stroke.points.every(point => Array.isArray(point) && point.length === 2 && point.every(finite)));
  }

  function toWorld(x, y, rect, camera) {
    return [(x - rect.left - camera.x) / camera.scale, (y - rect.top - camera.y) / camera.scale];
  }

  function strokePath(points, color, size, tolerance) {
    const segments = points.length === 1 ? [points[0], [points[0][0] + .001, points[0][1]]] : points;
    const path = makePath(undefined, { segments, strokeColor: color, strokeWidth: size,
      strokeCap: 'round', strokeJoin: 'round' });
    if (segments.length > 2) {
      path.simplify(tolerance);
    }
    return path;
  }

  function createObject(points, color, size, id, tolerance = .2) {
    const path = strokePath(points, color, size, tolerance);
    const bounds = path.strokeBounds.expand(2);
    path.translate(bounds.topLeft.negate());
    return { id, type: 'drawing', title: 'Рисунок', x: bounds.x, y: bounds.y,
      w: Math.max(1, bounds.width), h: Math.max(1, bounds.height),
      viewWidth: Math.max(1, bounds.width), viewHeight: Math.max(1, bounds.height),
      path: path.pathData, color, size, erasures: [] };
  }

  function drawingPath(item) {
    const keys = ['path', 'x', 'y', 'w', 'h', 'viewWidth', 'viewHeight', 'size'];
    const saved = cache.get(item);
    if (saved && keys.every(key => saved[key] === item[key])) {
      return saved.shape;
    }
    const shape = makePath(item.path, { strokeColor: item.color, strokeWidth: item.size,
      strokeCap: 'round', strokeJoin: 'round', applyMatrix: false });
    shape.matrix = new scope.Matrix(item.w / item.viewWidth, 0, 0, item.h / item.viewHeight, item.x, item.y);
    cache.set(item, { ...item, shape });
    return shape;
  }

  function touchesDrawing(item, points, diameter) {
    const path = drawingPath(item);
    const options = { stroke: true, fill: false, segments: false, tolerance: diameter / 2 };
    let previous = points[0];
    for (const point of points) {
      const distance = new scope.Point(point).getDistance(new scope.Point(previous));
      const steps = Math.max(1, Math.ceil(distance / Math.max(1, diameter / 3)));
      for (let step = 1; step <= steps; step++) {
        const center = new scope.Point(previous).add(new scope.Point(point).subtract(previous).multiply(step / steps));
        if (path.hitTest(center, options)) {
          return true;
        }
      }
      previous = point;
    }
    return false;
  }

  function maskPath(erasure) {
    const path = makePath(erasure.path);
    path.transform(new scope.Matrix(1, 0, 0, erasure.width / erasure.height, 0, 0));
    return path.pathData;
  }

  function migrate(state) {
    if (!state.strokes) {
      return;
    }
    for (const stroke of state.strokes) {
      if (stroke.tool === 'pen') {
        state.items.push(createObject(stroke.points, stroke.color, stroke.size, crypto.randomUUID()));
      } else {
        for (const item of state.items.filter(item => item.type === 'drawing')) {
          const path = makePath(undefined, { segments: stroke.points });
          path.transform(new scope.Matrix(item.viewWidth / item.w, 0, 0, item.viewHeight / item.h,
            -item.x * item.viewWidth / item.w, -item.y * item.viewHeight / item.h));
          item.erasures.push({ path: path.pathData, width: stroke.size * item.viewWidth / item.w,
            height: stroke.size * item.viewHeight / item.h });
        }
      }
    }
    delete state.strokes;
  }

  root.BoardInkGeometry = { MAX_SAMPLES, finite, validPath, validObject, validLegacy,
    toWorld, createObject, touchesDrawing, strokePath, maskPath, migrate };
})(window);
