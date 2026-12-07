(function (root) {
  'use strict';

  function mount(app) {
    const { $, el, button, iconButton } = BoardUI;
    const { palettes } = BoardModel;
    const { world } = app;
    const plannerWidgets = [];
    const noteWidgets = new Map();

    function render() {
      BoardInk.migrate(app.state);
      plannerWidgets.forEach((widget) => widget.destroy?.());
      plannerWidgets.length = 0;
      noteWidgets.clear();
      world.replaceChildren();
      $('#board-title').value = app.state.title;
      for (let item of app.state.items) {
        renderCard(item);
      }
      app.select(app.selected);
      app.navigation?.refreshBookmarks();
      app.applyCamera();
    }

    function refreshPlanner() {
      plannerWidgets.forEach((widget) => widget.refresh());
    }

    function metadataChanged() {
      refreshPlanner();
      app.save();
    }

    function resizeImage(item, card, width = item.w, height) {
      const image = card.querySelector('.card-content > img');
      if (!image || !item.imageRatio) {
        return;
      }
      const overhead = card.offsetHeight - card.querySelector('.card-content').offsetHeight;
      let imageHeight = Math.max(
        48,
        height === undefined ? (width - 2) / item.imageRatio : height - overhead,
      );
      item.w = Math.max(190, imageHeight * item.imageRatio + 2);
      imageHeight = (item.w - 2) / item.imageRatio;
      item.h = Math.max(120, overhead + imageHeight);
      card.style.width = item.w + 'px';
      card.style.height = item.h + 'px';
    }

    function renderCard(item) {
      const card = el('article', 'card ' + item.type);
      card.tabIndex = -1;
      card.dataset.id = item.id;
      Object.assign(card.style, {
        left: item.x + 'px',
        top: item.y + 'px',
        width: item.w + 'px',
        height: item.h + 'px',
      });
      if (item.type === 'drawing') {
        card.classList.add('drawing-object');
        BoardInk.renderObject(item, card);
        card.onpointerdown = (event) => {
          if (event.altKey || event.target.closest('.resize')) {
            app.select(item.id);
          }
        };
        const handle = el('div', 'resize');
        handle.setAttribute('aria-label', 'Изменить размер рисунка');
        card.append(handle);
        world.append(card);
        return;
      }
      if (item.type === 'note') {
        card.style.background = palettes[item.color || 0] || palettes[0];
      }
      card.onpointerdown = () => app.select(item.id);
      const header = el('div', 'card-header');
      const labels = {
        note: 'ЗАМЕТКА',
        tasks: 'СПИСОК ЗАДАЧ',
        link: 'ССЫЛКА',
        image: 'ИЗОБРАЖЕНИЕ',
        calendar: 'КАЛЕНДАРЬ',
        day: 'ОБЗОР ДНЯ',
      };
      header.append(el('span', '', labels[item.type]));
      const actions = el('div', 'actions');
      const bookmark = iconButton(
        item.bookmark ? 'star-filled' : 'star',
        'Закладка на виджет',
        () => {
          if (item.bookmark) {
            delete item.bookmark;
          } else {
            item.bookmark = item.title.trim().slice(0, 120) || 'Закладка';
          }
          BoardIcons.set(bookmark, item.bookmark ? 'star-filled' : 'star');
          bookmark.setAttribute('aria-pressed', String(!!item.bookmark));
          app.navigation.refreshBookmarks();
          app.save();
        },
      );
      bookmark.className = 'bookmark-toggle';
      bookmark.setAttribute('aria-pressed', String(!!item.bookmark));
      actions.append(bookmark);
      if (item.type === 'note') {
        actions.append(
          iconButton('color', 'Изменить цвет', () => {
            item.color = ((item.color || 0) + 1) % palettes.length;
            card.style.background = palettes[item.color];
            app.save();
          }),
        );
      }
      actions.append(iconButton('close', 'Удалить', () => app.remove(item.id)));
      header.append(actions);
      card.append(header);
      const title = el('input', 'card-title');
      title.value = item.title;
      title.setAttribute('aria-label', 'Название карточки');
      title.oninput = () => {
        item.title = title.value;
        const image = card.querySelector('.card-content > img');
        if (image) {
          image.alt = item.title;
        }
        metadataChanged();
      };
      card.append(title);
      if (BoardPlanner.contentTypes.includes(item.type)) {
        app.makeMetadata(item, card);
      }
      const content = el('div', 'card-content');
      if (item.type === 'note') {
        noteWidgets.set(
          item.id,
          BoardNotes.mount(card, item, app.save),
        );
      }
      if (item.type === 'tasks') {
        for (let task of item.tasks) {
          const row = el('div', 'task-row' + (task.done ? ' done' : ''));
          const checkbox = el('input');
          checkbox.type = 'checkbox';
          checkbox.checked = task.done;
          checkbox.setAttribute('aria-label', 'Задача выполнена');
          checkbox.onchange = () => {
            task.done = checkbox.checked;
            row.classList.toggle('done', task.done);
            app.save();
          };
          const textInput = el('input');
          textInput.type = 'text';
          textInput.value = task.text;
          textInput.setAttribute('aria-label', 'Текст задачи');
          textInput.oninput = () => {
            task.text = textInput.value;
            app.save();
          };
          row.append(
            checkbox,
            textInput,
            iconButton('close', 'Удалить задачу', () => {
              item.tasks.splice(item.tasks.indexOf(task), 1);
              render();
              app.select(item.id);
              app.save();
            }),
          );
          content.append(row);
        }
        const add = button('Добавить задачу', 'Добавить задачу', () => {
          item.tasks.push({
            text: '',
            done: false,
          });
          render();
          app.select(item.id);
          const inputs = world
            .querySelector(`[data-id="${item.id}"]`)
            .querySelectorAll('.task-row input[type=text]');
          inputs[inputs.length - 1].focus();
          app.save();
        });
        add.className = 'add-task';
        add.prepend(BoardIcons.create('plus'));
        content.append(add);
      }
      if (item.type === 'link') {
        const input = el('input', 'link-field');
        input.value = item.url || '';
        input.setAttribute('aria-label', 'Адрес ссылки');
        const a = el('a', 'open-link', 'Открыть ссылку');
        a.target = '_blank';
        a.rel = 'noopener noreferrer';

        function update() {
          try {
            const u = new URL(input.value);
            if (!['https:', 'http:'].includes(u.protocol)) {
              throw Error();
            }
            a.href = u.href;
            a.hidden = false;
            a.textContent = 'Открыть ' + u.hostname;
            a.append(BoardIcons.create('external'));
          } catch {
            a.removeAttribute('href');
            a.hidden = true;
          }
        }
        input.oninput = () => {
          item.url = input.value;
          update();
          app.save();
        };
        update();
        content.append(input, a);
      }
      if (item.type === 'image') {
        const img = el('img');
        img.src = item.src;
        img.alt = item.title;
        img.draggable = false;
        img.onload = () => {
          if (!card.isConnected || !img.naturalWidth || !img.naturalHeight) {
            return;
          }
          item.imageRatio = img.naturalWidth / img.naturalHeight;
          resizeImage(item, card);
          app.save();
        };
        img.onerror = () => {
          if (!card.isConnected) {
            return;
          }
          content.replaceChildren(
            el(
              'p',
              'empty-message',
              'Не удалось отобразить изображение. Удалите его и выберите другой файл.',
            ),
          );
        };
        content.append(img);
      }
      if (item.type !== 'note') {
        card.append(content);
      }
      const resize = el('div', 'resize');
      resize.setAttribute('aria-label', 'Изменить размер');
      card.append(resize);
      world.append(card);
      if (item.type === 'calendar') {
        content.classList.add('calendar-content');
        plannerWidgets.push(
          BoardCalendar.mount(content, item, () => app.state.items, app.save, app.openDay),
        );
      }
      if (item.type === 'day') {
        plannerWidgets.push(
          BoardPlanner.mountDay(
            content,
            item,
            () => app.state.items,
            app.save,
            (id) => app.navigation.navigate(id),
          ),
        );
      }
      if (item.type === 'note') {
        noteWidgets.get(item.id).fit();
      }
    }

    function fitNote(id) {
      noteWidgets.get(id)?.fit();
    }

    function fitNotes() {
      noteWidgets.forEach((widget) => widget.fit());
    }
    return {
      render,
      refreshPlanner,
      metadataChanged,
      resizeImage,
      fitNote,
      fitNotes,
    };
  }
  const api = {
    mount,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardCards = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
