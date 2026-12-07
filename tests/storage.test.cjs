const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(request, email = 'first@example.test', drafts = new Map(), restore = false) {
  const elements = new Map();
  const calls = [];
  const app = { user: { email }, state: null, notify() {} };
  const context = {
    module: { exports: {} }, Blob, console,
    setTimeout: () => 1, clearTimeout() {},
    window: { addEventListener() {} },
    confirm: () => restore,
    localStorage: {
      getItem: key => drafts.get(key) || null,
      setItem: (key, value) => drafts.set(key, value),
      removeItem: key => drafts.delete(key),
    },
    BoardUI: { $: selector => {
      if (!elements.has(selector)) elements.set(selector, {});
      return elements.get(selector);
    } },
    BoardModel: { valid: value => !!value?.items, migrate: value => value },
    BoardAPI: { request: async (path, options) => {
      calls.push({ path, options });
      return request(path, options);
    } },
  };
  vm.runInNewContext(fs.readFileSync('frontend/js/data/storage.js', 'utf8'), context);
  const storage = context.module.exports.mount(app);
  return { app, storage, calls, drafts, elements };
}
const board = title => ({ version: 2, title, camera: { x: 0, y: 0, scale: 1 }, items: [] });

test('changes made during an in-flight save are sent next with the new revision', async () => {
  let release;
  let writes = 0;
  const h = setup((path, options) => {
    if (!options) return { content: board('initial'), revision: 4 };
    writes++;
    if (writes === 1) return new Promise(resolve => { release = resolve; });
    return { revision: 6 };
  });
  h.app.state = await h.storage.load();
  h.app.state.title = 'first edit';
  h.storage.save();
  const saving = h.storage.flush();
  h.app.state.title = 'second edit';
  h.storage.save();
  release({ revision: 5 });
  await saving;
  assert.equal(writes, 2);
  assert.equal(h.calls[1].options.body.content.title, 'first edit');
  assert.equal(h.calls[2].options.body.content.title, 'second edit');
  assert.equal(h.calls[2].options.body.revision, 5);
  assert.equal(h.storage.hasPending(), false);
  assert.equal(h.drafts.size, 0);
});

test('network failure retains a private draft and manual retry saves it', async () => {
  let offline = true;
  const h = setup((path, options) => {
    if (!options) return { content: board('initial'), revision: 2 };
    if (offline) throw Object.assign(new Error('offline'), { status: 0 });
    return { revision: 3 };
  });
  h.app.state = await h.storage.load();
  h.app.state.title = 'unsaved';
  h.storage.save();
  await assert.rejects(h.storage.flush(), /offline/);
  assert.equal(h.storage.hasPending(), true);
  assert.equal(JSON.parse(h.drafts.get('salzu-draft:first@example.test')).content.title, 'unsaved');
  offline = false;
  await h.storage.flush();
  assert.equal(h.storage.hasPending(), false);
  assert.equal(h.drafts.size, 0);
});

test('conflict stops retries and preserves further edits for recovery', async () => {
  const h = setup((path, options) => {
    if (!options) return { content: board('initial'), revision: 0 };
    throw Object.assign(new Error('conflict'), { status: 409 });
  });
  h.app.state = await h.storage.load();
  h.app.state.title = 'local';
  h.storage.save();
  await assert.rejects(h.storage.flush(), /conflict/);
  h.app.state.title = 'more local edits';
  h.storage.save();
  await assert.rejects(h.storage.flush(), /conflict/);
  assert.equal(h.calls.length, 2);
  assert.equal(JSON.parse(h.drafts.get('salzu-draft:first@example.test')).content.title, 'more local edits');
});

test('failed loading never substitutes an empty board or clears a draft', async () => {
  const drafts = new Map([['salzu-draft:first@example.test', JSON.stringify({ content: board('draft'), revision: 1 })]]);
  const h = setup(() => { throw new Error('server unavailable'); }, undefined, drafts);
  await assert.rejects(h.storage.load(), /server unavailable/);
  assert.equal(drafts.size, 1);
  assert.equal(h.calls.length, 1);
});

test('draft recovery is scoped to the signed-in email and requires consent', async () => {
  const drafts = new Map([['salzu-draft:first@example.test', JSON.stringify({ content: board('private draft'), revision: 1 })]]);
  const second = setup(() => ({ content: board('second user'), revision: 0 }), 'second@example.test', drafts, true);
  assert.equal((await second.storage.load()).title, 'second user');
  assert.equal(drafts.size, 1);
  const first = setup(() => ({ content: board('server'), revision: 2 }), 'first@example.test', drafts, true);
  assert.equal((await first.storage.load()).title, 'private draft');
});
