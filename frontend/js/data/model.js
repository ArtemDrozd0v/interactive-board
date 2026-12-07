(function (root) {
  'use strict';

  const uuid = () =>
    crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  const initial = () => ({
    version: 2,
    title: 'Моя доска',
    camera: {
      x: 0,
      y: 0,
      scale: 1,
    },
    items: [],
  });
  const types = ['note', 'tasks', 'link', 'image', 'calendar', 'day', 'drawing'];

  function valid(board) {
    return (
      board &&
      [1, 2].includes(board.version) &&
      BoardInk.validLegacy(board.strokes) &&
      typeof board.title === 'string' &&
      board.camera &&
      ['x', 'y', 'scale'].every((key) => Number.isFinite(board.camera[key])) &&
      board.camera.scale >= 0.2 &&
      board.camera.scale <= 2.5 &&
      Array.isArray(board.items) &&
      board.items.length <= 10000 &&
      board.items.every(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          /^[a-zA-Z0-9-]+$/.test(item.id) &&
          (types.includes(item.type) || ['clock', 'timer', 'graph'].includes(item.type)) &&
          ['x', 'y', 'w', 'h'].every((key) => Number.isFinite(item[key])) &&
          item.w >= (item.type === 'drawing' ? 1 : 190) &&
          item.h >= (item.type === 'drawing' ? 1 : 120) &&
          (item.type !== 'drawing' || BoardInk.validObject(item)) &&
          typeof item.title === 'string' &&
          (item.description === undefined || typeof item.description === 'string') &&
          (item.dueDate === undefined ||
            item.dueDate === '' ||
            BoardPlanner.validDate(item.dueDate)) &&
          (item.bookmark === undefined ||
            (typeof item.bookmark === 'string' && item.bookmark.length <= 120)) &&
          (item.type !== 'calendar' || BoardPlanner.validMonth(item.month)) &&
          (item.type !== 'day' || BoardPlanner.validDate(item.dayDate)) &&
          (item.type !== 'tasks' ||
            (Array.isArray(item.tasks) &&
              item.tasks.every(
                (task) => task && typeof task.text === 'string' && typeof task.done === 'boolean',
              ))) &&
          (item.type !== 'image' ||
            (typeof item.src === 'string' &&
              /^data:image\/(png|jpeg|webp|gif|avif|bmp);base64,/i.test(item.src))) &&
          (item.type !== 'note' ||
            (typeof item.text === 'string' && BoardNotes.valid(item.noteStyle))) &&
          (item.imageRatio === undefined ||
            (Number.isFinite(item.imageRatio) && item.imageRatio > 0)) &&
          (item.type !== 'link' || typeof item.url === 'string') &&
          (item.type !== 'timer' ||
            (Number.isFinite(item.remaining) &&
              Number.isFinite(item.minutes) &&
              item.minutes > 0 &&
              (!item.endAt || Number.isFinite(item.endAt)))),
      ) &&
      new Set(board.items.map((item) => item.id)).size === board.items.length
    );
  }

  function migrate(board) {
    board.version = 2;
    board.items = board.items.filter((item) => !['clock', 'timer', 'graph'].includes(item.type));
    for (const item of board.items) {
      if (item.type === 'note') {
        delete item.noteStyle;
      }
    }
    BoardInk.migrate(board);
    return board;
  }
  const palettes = ['#fff1b7', '#f2dfe5', '#e1ebdb', '#dceafa'];
  const api = {
    uuid,
    initial,
    types,
    palettes,
    valid,
    migrate,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardModel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
