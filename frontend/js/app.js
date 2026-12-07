'use strict';

BoardAuth.start(async function (user) {
  const { $, notify } = BoardUI;
  const app = {
    user,
    viewport: $('#viewport'),
    world: $('#world'),
    state: null,
    selected: null,
    ink: null,
    navigation: null,
    notify,
  };
  app.select = (id) => {
    app.selected = id;
    app.world
      .querySelectorAll('.card')
      .forEach((card) => card.classList.toggle('selected', card.dataset.id === id));
  };
  const storage = BoardStorage.mount(app);
  app.state = await storage.load();
  app.save = storage.save;
  Object.assign(app, BoardCamera.mount(app));
  Object.assign(app, BoardCards.mount(app));
  Object.assign(app, BoardMetadata.mount(app));
  Object.assign(app, BoardItems.mount(app));
  BoardInteractions.mount(app);
  BoardImages.mount(app);
  app.navigation = BoardNavigation.mount(
    () => app.state,
    app.viewport,
    app.save,
    app.applyCamera,
    app.select,
  );
  app.ink = BoardInk.mount(app.viewport, () => app.state, app.save, notify, app.render);
  document
    .querySelectorAll('[data-add]')
    .forEach((b) => (b.onclick = () => app.add(b.dataset.add)));
  $('#board-title').oninput = (event) => {
    app.state.title = event.target.value;
    app.save();
  };
  window.addEventListener('keydown', (event) => {
    if (event.target.closest('input,textarea,[contenteditable]')) {
      return;
    }
    if ((event.key === 'Delete' || event.key === 'Backspace') && app.selected) {
      event.preventDefault();
      app.remove(app.selected);
    }
    if (event.key === 'Escape') {
      app.select(null);
    }
  });
  window.addEventListener('resize', app.applyCamera);
  window.addEventListener('pagehide', () => {
    app.ink.finish();
    storage.flush({ leaving: true }).catch(() => {});
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      app.ink.finish();
      storage.flush({ leaving: true }).catch(() => {});
    }
  });
  window.addEventListener('beforeunload', (event) => {
    if (storage.hasPending()) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
  $('#account-email').textContent = user.email;
  $('#logout').onclick = async () => {
    const button = $('#logout');
    button.disabled = true;
    try {
      app.ink.finish();
      await storage.flush();
      await BoardAPI.logout();
      location.reload();
    } catch (error) {
      app.notify(error.message);
      button.disabled = false;
    }
  };
  app.render();
  if (innerWidth < 1000) {
    app.fit();
  }
  app.save();
  let lastToday = BoardPlanner.dateKey();
  setInterval(() => {
    const today = BoardPlanner.dateKey();
    if (today !== lastToday) {
      lastToday = today;
      app.refreshPlanner();
    }
  }, 60000);
  document.fonts?.ready.then(() => {
    app.fitNotes();
    app.save();
  });
});
