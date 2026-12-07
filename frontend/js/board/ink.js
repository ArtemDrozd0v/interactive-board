(function (root) {
  'use strict';

  const geometry = root.BoardInkGeometry;
  const renderer = root.BoardInkRenderer;
  const { MAX_SAMPLES, finite, createObject, touchesDrawing, toWorld } = geometry;

  function mount(viewport, getState, changed, notify, refresh) {
    const canvas = document.getElementById('ink');
    const preview = new paper.PaperScope();
    preview.setup(canvas);
    preview.view.autoUpdate = false;
    const cursor = document.getElementById('brush-cursor');
    const panel = document.getElementById('drawing-settings');
    const diameter = document.getElementById('brush-size');
    const output = document.getElementById('brush-size-value');
    const color = document.getElementById('brush-color');
    const buttons = [...document.querySelectorAll('[data-draw-tool]')];
    const eraserSize = 30;
    let penSize = 4;
    let tool = 'hand';
    let active = null;
    let pointerId = null;
    let space = false;
    let raf = 0;
    let lastPointer = null;
    let documentState = getState();

    function syncDocument() {
      if (documentState === getState()) {
        return;
      }
      active = null;
      documentState = getState();
    }

    function updateCursor() {
      cursor.hidden = tool === 'hand' || space || !lastPointer;
      if (cursor.hidden) {
        return;
      }
      const rect = viewport.getBoundingClientRect();
      const size = (tool === 'eraser' ? eraserSize : penSize) * getState().camera.scale;
      Object.assign(cursor.style, {
        width: size + 'px',
        height: size + 'px',
        left: lastPointer.x - rect.left + 'px',
        top: lastPointer.y - rect.top + 'px',
        borderColor: tool === 'pen' ? color.value : '#50645a',
      });
    }

    function redraw() {
      if (raf) {
        return;
      }
      raf = requestAnimationFrame(() => {
        raf = 0;
        syncDocument();
        const rect = viewport.getBoundingClientRect();
        const camera = getState().camera;
        preview.activate();
        if (preview.view.viewSize.width !== rect.width || preview.view.viewSize.height !== rect.height) {
          preview.view.viewSize = new preview.Size(rect.width, rect.height);
        }
        preview.view.matrix = new preview.Matrix(camera.scale, 0, 0, camera.scale, camera.x, camera.y);
        preview.project.clear();
        if (active?.tool === 'pen') {
          const path = geometry.strokePath(active.points, active.color, active.size, .2 / camera.scale);
          preview.project.activeLayer.addChild(path);
        }
        preview.view.update();
        updateCursor();
      });
    }

    function eraseTouched() {
      if (active?.tool !== 'eraser') {
        return;
      }
      const points = active.points.slice(active.checked || 0);
      active.checked = active.points.length - 1;
      let removed = false;
      getState().items = getState().items.filter((item) => {
        if (item.type !== 'drawing' || !touchesDrawing(item, points, active.size)) {
          return true;
        }
        removed = true;
        return false;
      });
      if (removed) {
        refresh();
        changed();
      }
    }

    function finish(event) {
      if (event && pointerId !== event.pointerId) {
        return;
      }
      if (!active) {
        return;
      }
      if (event?.type === 'pointerup') {
        appendSamples(event, true);
        eraseTouched();
      }
      const stroke = active;
      active = null;
      pointerId = null;
      const tolerance = 0.2 / getState().camera.scale;
      if (stroke.tool === 'pen') {
        const id =
          root.crypto?.randomUUID?.() ||
          `drawing-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const item = createObject(stroke.points, stroke.color, stroke.size, id, tolerance);
        getState().items.push(item);
      }
      refresh();
      changed();
      redraw();
    }

    function setTool(next) {
      syncDocument();
      finish();
      tool = next;
      viewport.dataset.drawTool = tool;
      panel.hidden = tool !== 'pen';
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.drawTool === tool)));
      diameter.value = penSize;
      output.value = diameter.value + ' px';
      updateCursor();
    }
    buttons.forEach((b) => (b.onclick = () => setTool(b.dataset.drawTool)));
    diameter.oninput = () => {
      if (tool !== 'pen') {
        return;
      }
      penSize = Number(diameter.value);
      output.value = diameter.value + ' px';
      updateCursor();
    };
    color.oninput = updateCursor;
    canvas.onpointerdown = (event) => {
      syncDocument();
      if (event.button !== 0 || space || tool === 'hand') {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (active) {
        return;
      }
      if (tool === 'pen' && getState().items.length >= 1000) {
        notify('На доске уже 1000 объектов. Удалите ненужные объекты.');
        return;
      }
      active = {
        tool,
        color: color.value,
        size: tool === 'eraser' ? eraserSize : penSize,
        points: [
          toWorld(
            event.clientX,
            event.clientY,
            viewport.getBoundingClientRect(),
            getState().camera,
          ),
        ],
      };
      pointerId = event.pointerId;
      canvas.setPointerCapture(pointerId);
      canvas.focus({
        preventScroll: true,
      });
      eraseTouched();
      redraw();
    };

    function appendSamples(event, includeEndpoint = false) {
      const c = getState().camera;
      const rect = viewport.getBoundingClientRect();
      const samples = event.getCoalescedEvents?.() || [];
      for (const sample of [...samples, event]) {
        const p = toWorld(sample.clientX, sample.clientY, rect, c);
        const last = active.points[active.points.length - 1];
        const distance = Math.hypot(p[0] - last[0], p[1] - last[1]);
        if (p.every(finite) && distance > 0 && (includeEndpoint || distance >= 0.25 / c.scale)) {
          active.points.push(p);
        }
      }
    }
    canvas.onpointermove = (event) => {
      lastPointer = {
        x: event.clientX,
        y: event.clientY,
      };
      updateCursor();
      if (!active || event.pointerId !== pointerId) {
        return;
      }
      appendSamples(event);
      eraseTouched();
      if (active.points.length >= MAX_SAMPLES) {
        finish();
        notify('Длинная линия завершена. Продолжите рисование новым штрихом.');
      }
      redraw();
    };
    canvas.onpointerleave = () => {
      lastPointer = null;
      updateCursor();
    };
    canvas.onpointerup = finish;
    canvas.onpointercancel = finish;
    canvas.onlostpointercapture = finish;
    canvas.ondblclick = (event) => event.stopPropagation();
    window.addEventListener('keydown', (event) => {
      if (event.target.closest('input,textarea,[contenteditable]')) {
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        finish();
        space = true;
        viewport.classList.add('ink-pan');
        updateCursor();
      }
      if (event.key === 'Escape') {
        setTool('hand');
      }
    });
    window.addEventListener('keyup', (event) => {
      if (event.code === 'Space') {
        space = false;
        viewport.classList.remove('ink-pan');
        updateCursor();
      }
    });
    window.addEventListener('blur', () => {
      finish();
      space = false;
      viewport.classList.remove('ink-pan');
      updateCursor();
    });
    window.addEventListener('pagehide', () => finish());
    setTool('hand');
    redraw();
    return {
      redraw,
      finish,
      setTool,
      getTool: () => tool,
    };
  }
  const api = {
    ...geometry,
    ...renderer,
    mount,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardInk = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
