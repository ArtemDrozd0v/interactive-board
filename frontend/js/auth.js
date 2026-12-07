(function (root) {
  'use strict';

  async function start(onReady) {
    const $ = (selector) => document.querySelector(selector);
    const form = $('#auth-form');
    const email = $('#auth-email');
    const password = $('#auth-password');
    const confirmation = $('#auth-password-confirm');
    const submit = $('#auth-submit');
    const error = $('#auth-error');
    const loading = $('#auth-loading');
    const retry = $('#auth-retry');
    let mode = 'login';
    let busy = false;

    function setMode(next) {
      if (busy) return;
      mode = next;
      form.reset();
      error.textContent = '';
      $('#auth-confirm').hidden = mode !== 'register';
      confirmation.required = mode === 'register';
      password.minLength = mode === 'register' ? 10 : 1;
      password.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
      submit.textContent = mode === 'register' ? 'Создать аккаунт' : 'Войти';
      document.querySelectorAll('[data-auth-mode]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.authMode === mode));
      });
    }

    function setBusy(value) {
      busy = value;
      form.querySelectorAll('input,button').forEach((element) => { element.disabled = value; });
      document.querySelectorAll('[data-auth-mode]').forEach((button) => { button.disabled = value; });
      form.setAttribute('aria-busy', String(value));
    }

    async function open(user) {
      await onReady(user);
      form.reset();
      $('#auth-screen').hidden = true;
      document.body.classList.remove('auth-pending');
    }

    form.onsubmit = async (event) => {
      event.preventDefault();
      if (busy) return;
      confirmation.setCustomValidity('');
      if (mode === 'register' && password.value !== confirmation.value) {
        confirmation.setCustomValidity('Пароли не совпадают.');
        confirmation.reportValidity();
        return;
      }
      error.textContent = '';
      setBusy(true);
      let authenticated = false;
      try {
        const address = email.value.trim();
        if (mode === 'register') {
          await BoardAPI.request('/auth/register', { method: 'POST', body: { email: address, password: password.value } });
        }
        const user = await BoardAPI.login(address, password.value);
        authenticated = true;
        await open(user);
      } catch (failure) {
        error.textContent = failure.message;
        if (authenticated) {
          form.hidden = true;
          $('#auth-tabs').hidden = true;
          retry.hidden = false;
          form.reset();
        }
      }
      finally { setBusy(false); }
    };
    confirmation.oninput = () => confirmation.setCustomValidity('');
    password.oninput = () => confirmation.setCustomValidity('');
    document.querySelectorAll('[data-auth-mode]').forEach((button) => {
      button.onclick = () => setMode(button.dataset.authMode);
    });

    async function boot() {
      loading.hidden = false;
      form.hidden = true;
      retry.hidden = true;
      $('#auth-tabs').hidden = true;
      error.textContent = '';
      try { await open(await BoardAPI.request('/auth/me')); }
      catch (failure) {
        if (failure.status === 401) {
          form.hidden = false;
          $('#auth-tabs').hidden = false;
          email.focus();
        } else {
          error.textContent = failure.message;
          retry.hidden = false;
        }
      } finally { loading.hidden = true; }
    }
    retry.onclick = boot;
    setMode('login');
    await boot();
  }
  root.BoardAuth = { start };
})(window);
