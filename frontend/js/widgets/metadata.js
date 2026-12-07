(function (root) {
  'use strict';

  function mount(app) {
    const { el, button, iconButton } = BoardUI;

    function makeMetadata(item, card) {
      const panel = el('div', 'widget-metadata');
      panel.hidden = true;
      const dateLabel = el('label', '', 'Дата дела');
      const date = el('input');
      date.type = 'date';
      date.min = '0001-01-01';
      date.max = '9999-12-31';
      date.value = item.dueDate || '';
      date.setAttribute('aria-label', 'Дата дела');
      const descriptionLabel = el('label', '', 'Краткое описание');
      const description = el('textarea', 'widget-description');
      description.rows = 2;
      description.value = item.description || '';
      description.setAttribute('aria-label', 'Краткое описание');
      const summary = button('', 'Открыть дату и описание', () => toggle());
      summary.className = 'metadata-summary';

      function updateSummary() {
        summary.textContent = item.dueDate
          ? BoardPlanner.parseDate(item.dueDate).toLocaleDateString('ru-RU')
          : 'Назначить дату и описание';
        summary.prepend(BoardIcons.create('calendar'));
      }

      function toggle() {
        const imageHeight =
          item.type === 'image' ? card.querySelector('.card-content').offsetHeight : 0;
        panel.hidden = !panel.hidden;
        summary.setAttribute('aria-expanded', String(!panel.hidden));
        if (item.type === 'note') {
          app.fitNote(item.id);
        } else if (item.type === 'image') {
          card.style.height = 'auto';
          const overhead = [...card.children]
            .filter(
              (node) => node.className !== 'resize' && !node.classList.contains('card-content'),
            )
            .reduce((sum, node) => sum + node.offsetHeight, 2);
          item.h = overhead + imageHeight;
          card.style.height = item.h + 'px';
        } else if (!panel.hidden) {
          item.h = Math.max(item.h, panel.offsetHeight + 210);
          card.style.height = item.h + 'px';
        }
        app.save();
      }
      date.onchange = () => {
        if (date.value && !BoardPlanner.validDate(date.value)) {
          date.value = item.dueDate || '';
          return;
        }
        item.dueDate = date.value;
        updateSummary();
        app.metadataChanged();
      };
      description.oninput = () => {
        item.description = description.value;
        app.metadataChanged();
      };
      dateLabel.append(
        date,
        iconButton('close', 'Снять дату', () => {
          item.dueDate = '';
          date.value = '';
          updateSummary();
          app.metadataChanged();
        }),
      );
      descriptionLabel.append(description);
      panel.append(dateLabel, descriptionLabel);
      summary.setAttribute('aria-expanded', 'false');
      updateSummary();
      card.append(summary, panel);
      return toggle;
    }
    return {
      makeMetadata,
    };
  }
  const api = {
    mount,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardMetadata = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
