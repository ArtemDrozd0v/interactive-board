(function (root) {
  'use strict';

  function mount(app, panzoom, updateCamera) {
    const { viewport } = app;
    const pointers = new Set();

    viewport.addEventListener('pointerdown', (event) => {
      if (![0, 1].includes(event.button)) {
        return;
      }
      const space = viewport.classList.contains('ink-pan');
      if (!space && (app.ink?.getTool() !== 'hand' ||
          event.target.closest('.card:not(.drawing-object)'))) {
        return;
      }
      if (!space && event.target.closest('.drawing-object') &&
          (event.altKey || event.target.closest('.resize'))) {
        return;
      }
      app.navigation?.stop();
      app.select(null);
      pointers.add(event.pointerId);
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('panning');
      panzoom.handleDown(event);
    });

    window.addEventListener('pointermove', (event) => {
      if (!pointers.has(event.pointerId)) {
        return;
      }
      panzoom.handleMove(event);
      updateCamera();
    });

    function finish(event) {
      if (!pointers.delete(event.pointerId)) {
        return;
      }
      panzoom.handleUp(event);
      updateCamera();
      if (!pointers.size) {
        viewport.classList.remove('panning');
        app.save();
      }
    }

    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    viewport.addEventListener('lostpointercapture', finish);
    window.addEventListener('blur', () => {
      for (const pointerId of pointers) {
        panzoom.handleUp(new PointerEvent('pointercancel', { pointerId }));
      }
      if (pointers.size) {
        updateCamera();
        app.save();
      }
      pointers.clear();
      viewport.classList.remove('panning');
    });
  }

  root.BoardCameraInput = { mount };
})(window);
