(function (root) {
  'use strict';

  const $ = (s) => document.querySelector(s);
  let toastTimeout;

  function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) {
      element.className = className;
    }
    if (text !== undefined) {
      element.textContent = text;
    }
    return element;
  }

  function button(text, label, onClick) {
    const element = el('button', '', text);
    element.type = 'button';
    element.setAttribute('aria-label', label);
    element.onclick = onClick;
    return element;
  }

  function iconButton(name, label, onClick) {
    const element = button('', label, onClick);
    BoardIcons.set(element, name);
    return element;
  }

  function notify(t) {
    $('#toast').textContent = t;
    $('#toast').classList.add('visible');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => $('#toast').classList.remove('visible'), 3000);
  }
  const api = {
    $,
    el,
    button,
    iconButton,
    notify,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardUI = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
