(function (root) {
  'use strict';

  function mount(app) {
    function findItem(event) {
      return app.state.items.find(item => item.id === event.target.dataset.id);
    }

    function start(event) {
      const item = findItem(event);
      if (!item) {
        return;
      }
      app.navigation?.stop();
      app.select(item.id);
    }

    function drag(event) {
      const item = findItem(event);
      if (!item) {
        return;
      }
      const scale = app.state.camera.scale;
      item.x += event.dx / scale;
      item.y += event.dy / scale;
      event.target.style.left = item.x + 'px';
      event.target.style.top = item.y + 'px';
    }

    function resize(event) {
      const item = findItem(event);
      if (!item) {
        return;
      }
      const scale = app.state.camera.scale;
      const card = event.target;
      const width = event.rect.width / scale;
      const height = event.rect.height / scale;

      if (item.type === 'image') {
        const horizontal = Math.abs(event.deltaRect.width);
        const vertical = Math.abs(event.deltaRect.height) * (item.imageRatio || 1);
        if (vertical > horizontal) {
          app.resizeImage(item, card, undefined, height);
        } else {
          app.resizeImage(item, card, width);
        }
      } else {
        const minWidth = item.type === 'drawing' ? 1 : item.type === 'calendar' ? 290 : 190;
        const minHeight = item.type === 'drawing' ? 1 : item.type === 'calendar' ? 380 : 120;
        item.w = Math.max(minWidth, width);
        card.style.width = item.w + 'px';
        if (item.type === 'note') {
          app.fitNote(item.id);
        } else {
          item.h = Math.max(minHeight, height);
          card.style.height = item.h + 'px';
        }
      }
    }

    interact('.card')
      .draggable({
        allowFrom: '.card-header, .drawing-object',
        ignoreFrom: 'button, input, textarea, select, a, .resize',
        listeners: { start, move: drag, end: app.save },
      })
      .resizable({
        edges: { right: '.resize', bottom: '.resize' },
        listeners: { start, move: resize, end: app.save },
      })
      .actionChecker((pointer, event, action, interactable, element) => {
        if (!action || app.viewport.classList.contains('ink-pan')) {
          return null;
        }
        if (action.name === 'drag' && element.classList.contains('drawing-object') && !pointer.altKey) {
          return null;
        }
        if (action.name === 'resize' && element.classList.contains('note')) {
          action.edges.bottom = false;
        }
        return action;
      });
  }

  root.BoardInteractions = { mount };
})(window);
