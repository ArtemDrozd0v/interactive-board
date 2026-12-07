(function (root) {
  'use strict';

  const contentTypes = ['note', 'tasks', 'image', 'link'];
  const pad = (n) => String(n).padStart(2, '0');

  function dateKey(date = new Date()) {
    return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function parseDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return null;
    }
    const [year, month, day] = value.split('-').map(Number);
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) {
      return null;
    }
    const date = new Date(0);
    date.setHours(12, 0, 0, 0);
    date.setFullYear(year, month - 1, day);
    return dateKey(date) === value ? date : null;
  }
  const validDate = (value) => !!parseDate(value);
  const validMonth = (value) => typeof value === 'string' && validDate(value + '-01');
  const scheduled = (items, date) =>
    items.filter((item) => contentTypes.includes(item.type) && item.dueDate === date);

  function counts(items) {
    const result = new Map();
    for (const item of items) {
      if (contentTypes.includes(item.type) && validDate(item.dueDate)) {
        result.set(item.dueDate, (result.get(item.dueDate) || 0) + 1);
      }
    }
    return result;
  }

  function make(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) {
      node.className = cls;
    }
    if (text !== undefined) {
      node.textContent = text;
    }
    return node;
  }

  function action(text, label, handler) {
    const node = make('button', '', text);
    node.type = 'button';
    node.setAttribute('aria-label', label);
    node.onclick = handler;
    return node;
  }

  function mountDay(host, item, getItems, changed, navigate) {
    const label = make('label', 'day-date-label', 'Дата обзора');
    const input = make('input', 'day-date');
    input.type = 'date';
    input.min = '0001-01-01';
    input.max = '9999-12-31';
    input.value = item.dayDate;
    input.setAttribute('aria-label', 'Дата обзора');
    const list = make('div', 'day-list');
    list.setAttribute('aria-live', 'polite');
    input.onchange = () => {
      if (!validDate(input.value)) {
        input.value = item.dayDate;
        return;
      }
      item.dayDate = input.value;
      refresh();
      changed();
    };
    label.append(input);
    host.append(label, list);

    function refresh() {
      input.value = item.dayDate;
      list.replaceChildren();
      const items = scheduled(getItems(), item.dayDate);
      for (const source of items) {
        const row = make('div', 'day-entry');
        const link = action(
          source.title.trim() || 'Без названия',
          'Перейти к виджету: ' + (source.title.trim() || 'Без названия'),
          () => navigate(source.id),
        );
        link.className = 'day-link';
        link.dataset.target = source.id;
        row.append(link);
        if (source.description?.trim()) {
          row.append(make('p', 'day-description', source.description));
        }
        list.append(row);
      }
    }
    refresh();
    return {
      refresh,
    };
  }
  const api = {
    contentTypes,
    dateKey,
    parseDate,
    validDate,
    validMonth,
    scheduled,
    counts,
    mountDay,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardPlanner = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
