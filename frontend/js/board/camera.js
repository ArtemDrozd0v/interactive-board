(function (root) {
  'use strict';

  function mount(app) {
    const { $ } = BoardUI;
    const { viewport, world } = app;
    const canvas = $('#grid');
    const ctx = canvas.getContext('2d');
    let cameraFrame = 0;
    const initial = app.state.camera;
    const panzoom = Panzoom(world, {
      noBind: true,
      canvas: true,
      cursor: '',
      origin: '0 0',
      minScale: 0.2,
      maxScale: 2.5,
      startScale: initial.scale,
      startX: initial.x / initial.scale,
      startY: initial.y / initial.scale,
      pinchAndPan: true,
      animate: false,
    });

    function redraw() {
      if (cameraFrame) {
        return;
      }
      cameraFrame = requestAnimationFrame(() => {
        cameraFrame = 0;
        $('#zoom-value').textContent = Math.round(app.state.camera.scale * 100) + '%';
        drawGrid();
        app.ink?.redraw();
      });
    }

    function applyCamera() {
      const camera = app.state.camera;
      const options = { animate: false, silent: true, force: true };
      if (panzoom.getScale() !== camera.scale) {
        panzoom.zoom(camera.scale, options);
      }
      panzoom.pan(camera.x / camera.scale, camera.y / camera.scale, options);
      redraw();
    }

    function updateCamera() {
      const position = panzoom.getPan();
      const scale = panzoom.getScale();
      app.state.camera = { x: position.x * scale, y: position.y * scale, scale };
      redraw();
    }

    BoardCameraInput.mount(app, panzoom, updateCamera);
    setTimeout(applyCamera, 0);

    function drawGrid() {
      const bounds = viewport.getBoundingClientRect();
      const pixelRatio = Math.min(2, devicePixelRatio || 1);
      const width = Math.round(bounds.width * pixelRatio);
      const height = Math.round(bounds.height * pixelRatio);
      if (canvas.width !== width) {
        canvas.width = width;
      }
      if (canvas.height !== height) {
        canvas.height = height;
      }
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, bounds.width, bounds.height);
      const camera = app.state.camera;
      let step = 24 * camera.scale;
      while (step < 18) {
        step *= 2;
      }
      ctx.fillStyle = '#cfd2d6';
      ctx.beginPath();
      for (let x = ((camera.x % step) + step) % step; x < bounds.width; x += step) {
        for (let y = ((camera.y % step) + step) % step; y < bounds.height; y += step) {
          ctx.rect(x, y, 1, 1);
        }
      }
      ctx.fill();
    }

    function zoom(factor, x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) {
      app.ink?.finish();
      app.navigation?.stop();
      const bounds = viewport.getBoundingClientRect();
      panzoom.zoomToPoint(panzoom.getScale() * factor, {
        clientX: bounds.left + x,
        clientY: bounds.top + y,
      });
      updateCamera();
      app.save();
    }

    viewport.addEventListener('wheel', (event) => {
      if (event.target.closest('textarea,.card-content') && !event.ctrlKey && !event.metaKey) {
        return;
      }
      app.ink?.finish();
      app.navigation?.stop();
      panzoom.zoomWithWheel(event);
      updateCamera();
      app.save();
    }, { passive: false });

    $('#zoom-in').onclick = () => zoom(1.2);
    $('#zoom-out').onclick = () => zoom(1 / 1.2);
    $('#zoom-value').onclick = () => zoom(1 / app.state.camera.scale);

    function fit() {
      app.ink?.finish();
      app.navigation?.stop();
      const objects = app.state.items;
      if (!objects.length) {
        return;
      }
      const minX = Math.min(...objects.map((i) => i.x));
      const minY = Math.min(...objects.map((i) => i.y));
      const maxX = Math.max(...objects.map((i) => i.x + i.w));
      const maxY = Math.max(...objects.map((i) => i.y + i.h));
      const left = innerWidth > 750 ? 240 : 75;
      const right = 30;
      const top = 30;
      const bottom = 90;
      const availableWidth = viewport.clientWidth - left - right;
      const availableHeight = viewport.clientHeight - top - bottom;
      const nextScale = Math.max(
        0.2,
        Math.min(1.2, availableWidth / (maxX - minX), availableHeight / (maxY - minY)),
      );
      app.state.camera = {
        scale: nextScale,
        x: left + (availableWidth - (maxX - minX) * nextScale) / 2 - minX * nextScale,
        y: top + (availableHeight - (maxY - minY) * nextScale) / 2 - minY * nextScale,
      };
      applyCamera();
      app.save();
    }
    $('#fit').onclick = fit;
    return {
      applyCamera,
      zoom,
      fit,
    };
  }
  const api = {
    mount,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardCamera = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
