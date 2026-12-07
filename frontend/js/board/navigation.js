(function (root) {
  'use strict';

  function mount(getState, viewport, changed, applyCamera, select) {
    const list = document.getElementById('bookmark-list');
    let animation = 0;
    const stop = () => {
      cancelAnimationFrame(animation);
      animation = 0;
    };

    function navigate(id) {
      const state = getState();
      const item = state.items.find((i) => i.id === id);
      if (!item) {
        return;
      }
      stop();
      select(id);
      const start = {
        ...state.camera,
      };
      const area = viewport.getBoundingClientRect();
      const left = Math.min(240, area.width * 0.2);
      const right = Math.min(260, area.width * 0.22);
      const top = 30;
      const bottom = 90;
      const width = Math.max(200, area.width - left - right);
      const height = Math.max(150, area.height - top - bottom);
      const scale = Math.max(
        0.2,
        Math.min(start.scale, width / (item.w + 40), height / (item.h + 40)),
      );
      const target = {
        x: left + width / 2 - (item.x + item.w / 2) * scale,
        y: top + height / 2 - (item.y + item.h / 2) * scale,
        scale,
      };
      const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300;
      const began = performance.now();

      function step(now) {
        const progress = duration ? Math.min(1, (now - began) / duration) : 1;
        const easedProgress = 1 - (1 - progress) ** 3;
        for (const key of ['x', 'y', 'scale']) {
          state.camera[key] = start[key] + (target[key] - start[key]) * easedProgress;
        }
        applyCamera();
        if (progress < 1) {
          animation = requestAnimationFrame(step);
        } else {
          animation = 0;
          changed();
          document.querySelector(`#world [data-id="${id}"]`)?.focus({
            preventScroll: true,
          });
        }
      }
      animation = requestAnimationFrame(step);
    }

    function refreshBookmarks() {
      list.replaceChildren();
      const items = getState().items.filter((i) => i.bookmark);
      for (const item of items) {
        const row = document.createElement('div');
        row.className = 'bookmark-row';
        const goButton = document.createElement('button');
        goButton.type = 'button';
        goButton.className = 'bookmark-go';
        goButton.textContent = item.bookmark;
        goButton.setAttribute('aria-label', 'Перейти: ' + item.bookmark);
        goButton.onclick = () => navigate(item.id);
        const editButton = document.createElement('button');
        editButton.type = 'button';
        BoardIcons.set(editButton, 'pen');
        editButton.setAttribute('aria-label', 'Переименовать закладку');
        editButton.onclick = () => {
          if (row.querySelector('input')) {
            return;
          }
          const name = document.createElement('input');
          name.className = 'bookmark-name';
          name.value = item.bookmark;
          name.maxLength = 120;
          name.setAttribute('aria-label', 'Название закладки');
          let done = false;
          const finish = (commit) => {
            if (done) {
              return;
            }
            done = true;
            if (commit && name.value.trim()) {
              item.bookmark = name.value.trim();
              changed();
            }
            refreshBookmarks();
          };
          name.onblur = () => finish(true);
          name.onkeydown = (event) => {
            if (event.key === 'Enter' && !event.isComposing) {
              event.preventDefault();
              finish(true);
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              finish(false);
            }
          };
          goButton.replaceWith(name);
          name.focus();
          name.select();
        };
        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        BoardIcons.set(removeButton, 'close');
        removeButton.setAttribute('aria-label', 'Убрать закладку');
        removeButton.onclick = () => {
          delete item.bookmark;
          document
            .querySelector(`#world [data-id="${item.id}"] .bookmark-toggle`)
            ?.setAttribute('aria-pressed', 'false');
          const toggle = document.querySelector(`#world [data-id="${item.id}"] .bookmark-toggle`);
          if (toggle) {
            BoardIcons.set(toggle, 'star');
          }
          refreshBookmarks();
          changed();
        };
        row.append(goButton, editButton, removeButton);
        list.append(row);
      }
    }

    return {
      navigate,
      refreshBookmarks,
      stop,
    };
  }
  root.BoardNavigation = {
    mount,
  };
})(window);
