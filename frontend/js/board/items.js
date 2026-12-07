(function (root) {
  'use strict';

  function mount(app) {
    const { $ } = BoardUI;
    const { uuid, types } = BoardModel;
    const { viewport, world } = app;

    function openDay(date, source) {
      const existing = app.state.items.find((item) => item.type === 'day' && item.dayDate === date);
      if (existing) {
        app.ink?.setTool('hand');
        app.navigation.navigate(existing.id);
        return;
      }
      const point = source
        ? {
            x: source.x + source.w + 35,
            y: source.y,
          }
        : null;
      const item = add('day', point, null, {
        dayDate: date,
      });
      if (item) {
        app.navigation.navigate(item.id);
      }
    }

    function remove(id) {
      app.navigation?.stop();
      app.state.items = app.state.items.filter((item) => item.id !== id);
      app.selected = null;
      app.render();
      app.save();
    }

    function add(type, point, src, extra = {}) {
      app.ink?.setTool('hand');
      if (!types.includes(type)) {
        return;
      }
      if (app.state.items.length >= 10000) {
        app.notify('На доске уже 10 000 объектов. Удалите ненужные объекты.');
        return;
      }
      if (type === 'image' && !src) {
        $('#image-file').click();
        return;
      }
      const camera = app.state.camera;
      const position = point || {
        x: (viewport.clientWidth / 2 - camera.x) / camera.scale - 130,
        y: (viewport.clientHeight / 2 - camera.y) / camera.scale - 100,
      };
      const item = {
        id: uuid(),
        type,
        x: position.x,
        y: position.y,
        w: 280,
        h: 220,
        title: {
          note: 'Заметка',
          tasks: 'Мои задачи',
          link: 'Полезная ссылка',
          image: 'Моё изображение',
          calendar: 'Месячный календарь',
          day: 'Обзор дня',
        }[type],
      };
      if (type === 'note') {
        item.text = '';
        item.color = 0;
      }
      if (type === 'tasks') {
        item.tasks = [
          {
            text: 'Первая задача',
            done: false,
          },
        ];
      }
      if (type === 'link') {
        item.url = '';
      }
      if (type === 'image') {
        item.src = src;
        item.h = 260;
      }
      if (type === 'calendar') {
        item.month = BoardPlanner.dateKey().slice(0, 7);
        item.w = 350;
        item.h = 400;
      }
      if (type === 'day') {
        item.dayDate = BoardPlanner.dateKey();
        item.w = 340;
        item.h = 340;
      }
      Object.assign(item, extra);
      app.state.items.push(item);
      app.render();
      app.select(item.id);
      app.save();
      if (type === 'note') {
        world.querySelector(`[data-id="${item.id}"] .note-text`).focus();
      }
      return item;
    }
    return {
      openDay,
      remove,
      add,
    };
  }
  const api = {
    mount,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardItems = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
