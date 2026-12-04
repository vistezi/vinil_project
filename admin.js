'use strict';

// SIDE B admin UI. Every value from the server is inserted with textContent, never innerHTML.

const ORDER_LABELS = { new: 'Новый', processing: 'В работе', shipped: 'Отправлен', done: 'Выполнен', cancelled: 'Отменён' };
const REQUEST_LABELS = { new: 'Новая', processing: 'В работе', found: 'Нашли', closed: 'Закрыта' };
const NEW_STATUS = 'new';

const $ = (id) => document.getElementById(id);
const money = (value) => new Intl.NumberFormat('ru-RU').format(value) + ' ₸';
const dateTime = (iso) => new Date(iso).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });

let categories = [];
let products = [];
let orders = [];
let requests = [];
let editingId = null;
let toastTimer;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value !== false && value !== null && value !== undefined) node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

function toast(message) {
  const node = $('toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 2400);
}

async function api(method, url, body, raw) {
  const options = { method, credentials: 'same-origin', headers: {} };
  if (raw) {
    options.body = raw;
    options.headers['Content-Type'] = raw.type || 'application/octet-stream';
  } else if (body !== undefined) {
    options.body = JSON.stringify(body);
    options.headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, options);
  let data = {};
  try { data = await response.json(); } catch (error) { /* empty body */ }

  if (response.status === 401 && url !== '/api/admin/login') {
    showLogin();
    throw new Error('Сессия закончилась, войди снова');
  }
  if (!response.ok) throw new Error(data.error || 'Что-то пошло не так');
  return data;
}

// ---------- Login / shell ----------

function showLogin(message) {
  $('appView').hidden = true;
  $('loginView').hidden = false;
  $('loginError').textContent = message || '';
}

async function showApp() {
  $('loginView').hidden = true;
  $('appView').hidden = false;
  await Promise.all([loadProducts(), loadOrders(), loadRequests()]);
}

async function init() {
  try {
    const me = await api('GET', '/api/admin/me');
    categories = me.categories || [];
    if (me.authenticated) await showApp();
    else showLogin(me.configured ? '' : 'Админка не настроена. Запусти npm run admin:password и перезапусти сервер.');
  } catch (error) {
    showLogin(error.message);
  }
}

$('loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button');
  button.disabled = true;
  $('loginError').textContent = '';
  try {
    await api('POST', '/api/admin/login', { username: form.username.value, password: form.password.value });
    form.password.value = '';
    await showApp();
  } catch (error) {
    $('loginError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

$('logoutButton').addEventListener('click', async () => {
  try { await api('POST', '/api/admin/logout'); } catch (error) { /* already logged out */ }
  showLogin();
});

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
    for (const name of ['products', 'orders', 'requests']) {
      $(`tab-${name}`).hidden = name !== tab.dataset.tab;
    }
  });
});

// ---------- Products ----------

async function loadProducts() {
  const data = await api('GET', '/api/admin/products');
  products = data.products;
  categories = data.categories || categories;
  fillSelect(document.querySelector('#productForm [name="category"]'), categories.map((c) => [c, c]));
  renderProducts();
}

function productStatus(product) {
  if (product.hidden) return el('span', { class: 'chip chip-muted', text: 'Скрыта' });
  if (product.soldOut) return el('span', { class: 'chip chip-warn', text: 'Нет в наличии' });
  return el('span', { class: 'chip chip-ok', text: 'В продаже' });
}

function renderProducts() {
  const term = $('productSearch').value.trim().toLowerCase();
  const list = products.filter((p) => `${p.artist} ${p.title}`.toLowerCase().includes(term));
  const body = $('productRows');
  body.replaceChildren();

  $('productsSummary').textContent =
    `Всего: ${products.length}, в продаже: ${products.filter((p) => !p.hidden && !p.soldOut).length}, ` +
    `скрыто: ${products.filter((p) => p.hidden).length}`;

  if (!list.length) {
    body.append(el('tr', {}, el('td', { colspan: 7, class: 'empty', text: 'Ничего не найдено' })));
    return;
  }

  for (const product of list) {
    body.append(el('tr', { class: product.hidden ? 'row-hidden' : '' },
      el('td', {}, el('img', { src: product.image, alt: '', width: 48, height: 48, loading: 'lazy' })),
      el('td', { text: product.artist }),
      el('td', { text: product.title }),
      el('td', { text: product.category }),
      el('td', { class: 'num', text: money(product.price) }),
      el('td', {}, productStatus(product)),
      el('td', {}, el('div', { class: 'row-actions' },
        el('button', { class: 'btn btn-small', type: 'button', text: 'Изменить', onclick: () => openProductDialog(product) }),
        el('button', { class: 'btn btn-small', type: 'button', text: product.hidden ? 'Показать' : 'Скрыть', onclick: () => quickToggle(product, 'hidden') }),
        el('button', { class: 'btn btn-small', type: 'button', text: product.soldOut ? 'В наличии' : 'Нет в наличии', onclick: () => quickToggle(product, 'soldOut') }),
        el('button', { class: 'btn btn-small btn-danger', type: 'button', text: 'Удалить', onclick: () => removeProduct(product) }),
      ),
    )));
  }
}

async function quickToggle(product, field) {
  try {
    await api('PUT', `/api/admin/products/${product.id}`, { ...product, [field]: !product[field] });
    await loadProducts();
    toast('Сохранено');
  } catch (error) { toast(error.message); }
}

async function removeProduct(product) {
  if (!confirm(`Удалить «${product.artist}: ${product.title}»? Это нельзя отменить. Чтобы просто убрать с сайта, используй «Скрыть».`)) return;
  try {
    await api('DELETE', `/api/admin/products/${product.id}`);
    await loadProducts();
    toast('Удалено');
  } catch (error) { toast(error.message); }
}

function fillSelect(select, pairs) {
  if (!select) return;
  select.replaceChildren(...pairs.map(([value, label]) => el('option', { value, text: label })));
}

function openProductDialog(product) {
  const form = $('productForm');
  form.reset();
  editingId = product ? product.id : null;
  $('productDialogTitle').textContent = product ? 'Изменить пластинку' : 'Новая пластинка';
  $('productError').textContent = '';

  const values = product || { category: categories[0], hidden: false, soldOut: false, image: '' };
  for (const name of ['artist', 'title', 'price', 'category', 'format', 'tag', 'year', 'genre', 'image']) {
    form.elements[name].value = values[name] ?? '';
  }
  form.elements.hidden.checked = Boolean(values.hidden);
  form.elements.soldOut.checked = Boolean(values.soldOut);
  updatePreview();
  $('productDialog').showModal();
}

function updatePreview() {
  const value = $('productForm').elements.image.value.trim();
  const image = $('imagePreview');
  if (/^https:\/\/\S+$/.test(value) || /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(value)) image.src = value;
  else image.removeAttribute('src');
}

$('addProduct').addEventListener('click', () => openProductDialog(null));
$('productSearch').addEventListener('input', renderProducts);
$('closeProductDialog').addEventListener('click', () => $('productDialog').close());
$('cancelProduct').addEventListener('click', () => $('productDialog').close());
$('productForm').elements.image.addEventListener('input', updatePreview);

$('imageFile').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  $('productError').textContent = '';
  try {
    const data = await api('POST', '/api/admin/upload', undefined, file);
    $('productForm').elements.image.value = data.url;
    updatePreview();
    toast('Обложка загружена');
  } catch (error) {
    $('productError').textContent = error.message;
  } finally {
    event.target.value = '';
  }
});

$('productForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = {
    artist: form.elements.artist.value,
    title: form.elements.title.value,
    price: form.elements.price.value,
    category: form.elements.category.value,
    format: form.elements.format.value,
    tag: form.elements.tag.value,
    year: form.elements.year.value,
    genre: form.elements.genre.value,
    image: form.elements.image.value,
    hidden: form.elements.hidden.checked,
    soldOut: form.elements.soldOut.checked,
  };
  try {
    if (editingId) await api('PUT', `/api/admin/products/${editingId}`, payload);
    else await api('POST', '/api/admin/products', payload);
    $('productDialog').close();
    await loadProducts();
    toast('Сохранено');
  } catch (error) {
    $('productError').textContent = error.message;
  }
});

// ---------- Orders and requests ----------

function statusChip(status, labels) {
  const kind = status === NEW_STATUS ? 'chip-new' : status === 'cancelled' || status === 'closed' ? 'chip-muted' : 'chip-ok';
  return el('span', { class: `chip ${kind}`, text: labels[status] || status });
}

function controls(record, labels, url, reload) {
  const select = el('select', {}, ...Object.entries(labels).map(([value, label]) => el('option', { value, text: label, selected: value === record.status })));
  const note = el('textarea', { rows: 2, maxlength: 1000, placeholder: 'Заметка для себя' });
  note.value = record.note || '';
  const button = el('button', { class: 'btn btn-primary', type: 'button', text: 'Сохранить' });
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await api('PATCH', url, { status: select.value, note: note.value });
      await reload();
      toast('Сохранено');
    } catch (error) { toast(error.message); }
    finally { button.disabled = false; }
  });
  return el('div', { class: 'card-controls' },
    el('label', {}, 'Статус', select),
    el('label', {}, 'Заметка', note),
    button);
}

function fillFilter(select, labels) {
  if (select.options.length) return;
  select.append(el('option', { value: '', text: 'Все статусы' }), ...Object.entries(labels).map(([value, label]) => el('option', { value, text: label })));
}

function setBadge(badge, count) {
  badge.hidden = count === 0;
  badge.textContent = String(count);
}

async function loadOrders() {
  orders = (await api('GET', '/api/admin/orders')).orders;
  fillFilter($('orderFilter'), ORDER_LABELS);
  renderOrders();
}

function renderOrders() {
  const filter = $('orderFilter').value;
  const list = orders.filter((o) => !filter || o.status === filter);
  const root = $('orderList');
  root.replaceChildren();
  setBadge($('ordersBadge'), orders.filter((o) => o.status === NEW_STATUS).length);

  if (!list.length) { root.append(el('p', { class: 'empty', text: 'Заказов пока нет' })); return; }

  for (const order of list) {
    root.append(el('details', { class: 'card' },
      el('summary', {},
        el('span', { class: 'grow' }, order.customer.name, el('br'), el('span', { class: 'muted', text: `${order.orderId}, ${dateTime(order.createdAt)}` })),
        el('span', { class: 'num', text: money(order.total) }),
        statusChip(order.status, ORDER_LABELS)),
      el('div', { class: 'card-body' },
        el('dl', {},
          el('dt', { text: 'Телефон' }), el('dd', { text: order.customer.phone }),
          el('dt', { text: 'Город' }), el('dd', { text: order.customer.city }),
          el('dt', { text: 'Комментарий' }), el('dd', { text: order.comment || 'Нет' })),
        el('ul', {}, ...order.items.map((item) => el('li', { text: `${item.artist}: ${item.title}, ${item.quantity} шт. × ${money(item.price)}` }))),
        controls(order, ORDER_LABELS, `/api/admin/orders/${encodeURIComponent(order.orderId)}`, loadOrders))));
  }
}

async function loadRequests() {
  requests = (await api('GET', '/api/admin/requests')).requests;
  fillFilter($('requestFilter'), REQUEST_LABELS);
  renderRequests();
}

function renderRequests() {
  const filter = $('requestFilter').value;
  const list = requests.filter((r) => !filter || r.status === filter);
  const root = $('requestList');
  root.replaceChildren();
  setBadge($('requestsBadge'), requests.filter((r) => r.status === NEW_STATUS).length);

  if (!list.length) { root.append(el('p', { class: 'empty', text: 'Заявок пока нет' })); return; }

  for (const item of list) {
    root.append(el('details', { class: 'card' },
      el('summary', {},
        el('span', { class: 'grow' }, item.record, el('br'), el('span', { class: 'muted', text: `${item.name}, ${dateTime(item.createdAt)}` })),
        statusChip(item.status, REQUEST_LABELS)),
      el('div', { class: 'card-body' },
        el('dl', {},
          el('dt', { text: 'Контакт' }), el('dd', { text: item.contact }),
          el('dt', { text: 'Пожелания' }), el('dd', { text: item.details || 'Нет' })),
        controls(item, REQUEST_LABELS, `/api/admin/requests/${encodeURIComponent(item.requestId)}`, loadRequests))));
  }
}

$('orderFilter').addEventListener('change', renderOrders);
$('requestFilter').addEventListener('change', renderRequests);

init();
