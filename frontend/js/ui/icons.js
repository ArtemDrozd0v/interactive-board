(function (root) {
  'use strict';

  function create(name) {
    const icon = document.createElement('img');
    icon.className = 'icon';
    icon.src = 'assets/icons/' + name + '.svg';
    icon.alt = '';
    icon.width = 20;
    icon.height = 20;
    icon.draggable = false;
    icon.setAttribute('aria-hidden', 'true');
    return icon;
  }

  function set(node, name) {
    node.replaceChildren(create(name));
  }
  root.BoardIcons = {
    create,
    set,
  };
})(window);
