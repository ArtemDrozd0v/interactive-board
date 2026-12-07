(function (root) {
  'use strict';

  const colorPattern = /^#[0-9a-f]{6}$/i;

  function valid(style) {
    return (
      style === undefined ||
      (!!style &&
        typeof style === 'object' &&
        ['bold', 'italic', 'underline', 'list'].every(
          (key) => style[key] === undefined || typeof style[key] === 'boolean',
        ) &&
        (style.color === undefined || colorPattern.test(style.color)))
    );
  }

  function mount(card, item, changed) {
    const text = document.createElement('textarea');
    text.className = 'note-text';
    text.value = item.text;
    text.setAttribute('aria-label', 'Текст заметки');
    text.spellcheck = true;

    function fit() {
      if (!card.isConnected) {
        return;
      }
      text.style.height = '0px';
      text.style.height = Math.max(64, text.scrollHeight) + 'px';
      card.style.height = 'auto';
      item.h = card.offsetHeight;
    }
    text.oninput = () => {
      item.text = text.value;
      fit();
      changed();
    };
    card.append(text);
    return {
      fit,
    };
  }
  const api = {
    mount,
    valid,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardNotes = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
