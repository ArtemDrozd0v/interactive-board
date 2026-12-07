(function (root) {
  'use strict';

  function mount(app) {
    const { $ } = BoardUI;
    const key = 'salzu-draft:' + app.user.email;
    let revision = 0;
    let change = 0;
    let dirty = false;
    let pending = null;
    let timer;
    let halted = false;
    let lastError;
    let retryDelay = 3000;
    let backupSaved = true;

    function status(text, message = '') {
      $('#save-state').textContent = text;
      $('#save-alert').textContent = message;
      $('#save-alert').hidden = !message;
    }

    function backup(content = app.state) {
      try {
        localStorage.setItem(key, JSON.stringify({ content, revision }));
        backupSaved = true;
      } catch {
        backupSaved = false;
        status('Не сохранено', 'Не удалось сохранить резервную копию в браузере. Оставьте страницу открытой до сохранения на сервере.');
      }
    }

    function discardBackup() {
      try { localStorage.removeItem(key); } catch {}
    }

    async function load() {
      const remote = await BoardAPI.request('/board');
      if (!remote || !BoardModel.valid(remote.content) || !Number.isSafeInteger(remote.revision)) {
        throw new Error('Не удалось прочитать доску с сервера. Попробуйте обновить страницу.');
      }
      revision = remote.revision;
      let restored;
      try {
        const draft = JSON.parse(localStorage.getItem(key) || 'null');
        if (draft && BoardModel.valid(draft.content) &&
            JSON.stringify(draft.content) !== JSON.stringify(remote.content) &&
            confirm('Остались несохранённые изменения этой доски. Восстановить их? После сохранения они заменят текущую версию на сервере.')) {
          restored = draft.content;
        }
      } catch {}
      if (!restored) discardBackup();
      status('Сохранено');
      return BoardModel.migrate(restored || remote.content);
    }

    function save() {
      change += 1;
      dirty = true;
      clearTimeout(timer);
      if (halted) { backup(); return; }
      status('Сохранение…');
      timer = setTimeout(() => { flush().catch(() => {}); }, 700);
    }

    async function send(leaving) {
      const sentChange = change;
      const content = JSON.parse(JSON.stringify(app.state));
      backup(content);
      status('Сохранение…');
      const body = { content, revision };
      try {
        const result = await BoardAPI.request('/board', {
          method: 'PUT', body,
          keepalive: !!leaving && new Blob([JSON.stringify(body)]).size < 60000,
        });
        revision = result.revision;
        retryDelay = 3000;
        lastError = null;
        if (change === sentChange) {
          dirty = false;
          discardBackup();
          status('Сохранено');
        } else { backup(); }
      } catch (error) {
        lastError = error;
        halted = [401, 409].includes(error.status);
        status('Не сохранено', error.status === 0
          ? (backupSaved
            ? 'Нет связи с сервером. Изменения сохранены в этом браузере; повторим отправку автоматически.'
            : 'Нет связи с сервером и память браузера недоступна. Не закрывайте страницу до восстановления связи.')
          : error.message);
        if (error.status === 0 || error.status >= 500) {
          timer = setTimeout(() => { flush().catch(() => {}); }, retryDelay);
          retryDelay = Math.min(retryDelay * 2, 60000);
        }
        throw error;
      }
    }

    async function flush(options = {}) {
      clearTimeout(timer);
      if (!dirty && !pending) return;
      backup();
      if (halted) throw lastError;
      if (pending) { await pending; }
      else if (dirty) {
        pending = send(options.leaving).finally(() => { pending = null; });
        await pending;
      }
      if (dirty) return flush(options);
    }

    $('#save-state').onclick = () => {
      if (halted) {
        app.notify(lastError.message);
        if (lastError.status === 401 && confirm('Сессия истекла. Перейти ко входу? Несохранённая копия останется в этом браузере.')) location.reload();
      } else flush().catch((error) => app.notify(error.message));
    };
    window.addEventListener('online', () => { flush().catch(() => {}); });
    return { load, save, flush, hasPending: () => dirty || !!pending };
  }
  const api = {
    mount,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardStorage = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
