'use strict';

// Admin API for SIDE B: login, sessions, products, orders, requests, image upload.
// No external dependencies. Nothing here starts a server; server.js calls handle().

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SESSION_COOKIE = 'sb_admin';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const CATEGORIES = ['Новинки', 'Классика', 'Инди', 'Саундтреки', 'Used'];
const ORDER_STATUSES = ['new', 'processing', 'shipped', 'done', 'cancelled'];
const REQUEST_STATUSES = ['new', 'processing', 'found', 'closed'];

const sessions = new Map(); // token -> expiry timestamp
const loginAttempts = new Map(); // ip -> { count, firstAt }

// ---------- Passwords ----------

// Stored format: scrypt$<salt hex>$<hash hex>
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  try {
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    return crypto.timingSafeEqual(actual, expected);
  } catch (error) {
    return false;
  }
}

function safeEqual(a, b) {
  const left = crypto.createHash('sha256').update(String(a)).digest();
  const right = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(left, right);
}

// ---------- Sessions and cookies ----------

function parseCookies(request) {
  const result = {};
  for (const part of String(request.headers.cookie || '').split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    result[part.slice(0, index).trim()] = part.slice(index + 1).trim();
  }
  return result;
}

function isSecureRequest(request) {
  if (process.env.NODE_ENV === 'production') return true;
  return process.env.TRUST_PROXY === '1' &&
    String(request.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

function clientIp(request) {
  if (process.env.TRUST_PROXY === '1') {
    const forwarded = String(request.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (forwarded) return forwarded;
  }
  return request.socket.remoteAddress || 'unknown';
}

function cookieHeader(request, value, maxAgeSeconds) {
  const flags = ['HttpOnly', 'SameSite=Strict', 'Path=/', `Max-Age=${maxAgeSeconds}`];
  if (isSecureRequest(request)) flags.push('Secure');
  return `${SESSION_COOKIE}=${value}; ${flags.join('; ')}`;
}

function isAuthenticated(request) {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token) return false;

  const expires = sessions.get(token);
  if (!expires) return false;

  if (expires < Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function pruneSessions() {
  const now = Date.now();
  for (const [token, expires] of sessions) {
    if (expires < now) sessions.delete(token);
  }
  for (const [ip, entry] of loginAttempts) {
    if (entry.firstAt + LOGIN_WINDOW_MS < now) loginAttempts.delete(ip);
  }
}

// ---------- Helpers ----------

function cleanText(value, maxLength) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function readBuffer(request, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let failed = false;

    request.on('data', (chunk) => {
      size += chunk.length;

      if (failed) {
        // Keep draining so the client can read our 413 answer, but never past a hard cap.
        if (size > limit + 10 * 1024 * 1024) request.destroy();
        return;
      }

      if (size > limit) {
        failed = true;
        chunks.length = 0;
        reject(Object.assign(new Error('too large'), { code: 'TOO_LARGE' }));
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => { if (!failed) resolve(Buffer.concat(chunks)); });
    request.on('error', reject);
  });
}

async function readJsonBody(request, limit = 50_000) {
  const buffer = await readBuffer(request, limit);
  return JSON.parse(buffer.toString('utf8') || '{}');
}

function imageExtension(buffer) {
  if (buffer.length > 12 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return '.jpg';
  if (buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buffer.length > 12 && buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP') return '.webp';
  return null;
}

function validateProduct(input, id) {
  const artist = cleanText(input.artist, 100);
  const title = cleanText(input.title, 120);
  const price = Number(input.price);
  const category = cleanText(input.category, 40);
  const image = cleanText(input.image, 500);

  if (!artist) return { error: 'Укажи исполнителя' };
  if (!title) return { error: 'Укажи название' };
  if (!Number.isInteger(price) || price < 1 || price > 100_000_000) {
    return { error: 'Цена должна быть целым числом больше нуля' };
  }
  if (!CATEGORIES.includes(category)) return { error: 'Выбери категорию из списка' };
  if (!/^https:\/\/\S+$/.test(image) && !/^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(image)) {
    return { error: 'Нужна обложка: ссылка https или загруженный файл' };
  }

  const product = {
    id,
    artist,
    title,
    price,
    category,
    tag: cleanText(input.tag, 40),
    format: cleanText(input.format, 60),
    image,
    hidden: Boolean(input.hidden),
    soldOut: Boolean(input.soldOut),
  };

  const genre = cleanText(input.genre, 40);
  if (genre) product.genre = genre;

  if (input.year !== undefined && input.year !== null && input.year !== '') {
    const year = Number(input.year);
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      return { error: 'Год должен быть числом от 1900 до 2100' };
    }
    product.year = year;
  }

  return { product };
}

function csvCell(value) {
  let text = String(value ?? '');
  // Stop spreadsheet programs from running a cell as a formula.
  const looksLikePhone = /^[+-]?[\d\s().-]+$/.test(text);
  if (/^[=@\t\r]/.test(text) || (/^[+-]/.test(text) && !looksLikePhone)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function ordersToCsv(orders) {
  const header = ['Номер', 'Дата', 'Статус', 'Имя', 'Телефон', 'Город', 'Состав', 'Сумма, ₸', 'Комментарий покупателя', 'Заметка магазина'];
  const rows = orders.map((order) => [
    order.orderId,
    order.createdAt,
    order.status,
    order.customer?.name,
    order.customer?.phone,
    order.customer?.city,
    (order.items || []).map((item) => `${item.artist}: ${item.title} x${item.quantity}`).join('; '),
    order.total,
    order.comment,
    order.note,
  ]);
  return '﻿' + [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

// ---------- Router ----------

async function handle(request, response, pathname, h) {
  const { sendJson } = h;
  const method = request.method;

  pruneSessions();

  // Basic CSRF defence: cookies are SameSite=Strict, and a request from another site is refused.
  if (method !== 'GET' && method !== 'HEAD') {
    const origin = request.headers.origin;
    if (origin) {
      let originHost = '';
      try { originHost = new URL(origin).host; } catch (error) { /* invalid origin */ }
      if (originHost !== request.headers.host) {
        sendJson(response, 403, { error: 'Запрос с другого сайта отклонён' });
        return;
      }
    }
  }

  const route = pathname.replace(/^\/api\/admin/, '') || '/';

  try {
    if (route === '/me' && method === 'GET') {
      sendJson(response, 200, {
        authenticated: isAuthenticated(request),
        configured: Boolean(process.env.ADMIN_PASSWORD_HASH),
        categories: CATEGORIES,
      });
      return;
    }

    if (route === '/login' && method === 'POST') {
      await handleLogin(request, response, h);
      return;
    }

    if (route === '/logout' && method === 'POST') {
      const token = parseCookies(request)[SESSION_COOKIE];
      if (token) sessions.delete(token);
      response.setHeader('Set-Cookie', cookieHeader(request, '', 0));
      sendJson(response, 200, { ok: true });
      return;
    }

    if (!isAuthenticated(request)) {
      sendJson(response, 401, { error: 'Нужно войти' });
      return;
    }

    if (route === '/products' && method === 'GET') {
      sendJson(response, 200, { products: h.readJson(h.PRODUCTS_FILE), categories: CATEGORIES });
      return;
    }

    if (route === '/products' && method === 'POST') {
      const products = h.readJson(h.PRODUCTS_FILE);
      const nextId = products.reduce((max, p) => Math.max(max, p.id), 0) + 1;
      const result = validateProduct(await readJsonBody(request), nextId);
      if (result.error) { sendJson(response, 400, { error: result.error }); return; }
      products.push(result.product);
      h.saveJson(h.PRODUCTS_FILE, products);
      sendJson(response, 201, { product: result.product });
      return;
    }

    const productMatch = route.match(/^\/products\/(\d+)$/);
    if (productMatch) {
      const id = Number(productMatch[1]);
      const products = h.readJson(h.PRODUCTS_FILE);
      const index = products.findIndex((p) => p.id === id);
      if (index === -1) { sendJson(response, 404, { error: 'Пластинка не найдена' }); return; }

      if (method === 'PUT') {
        const result = validateProduct(await readJsonBody(request), id);
        if (result.error) { sendJson(response, 400, { error: result.error }); return; }
        products[index] = result.product;
        h.saveJson(h.PRODUCTS_FILE, products);
        sendJson(response, 200, { product: result.product });
        return;
      }

      if (method === 'DELETE') {
        products.splice(index, 1);
        h.saveJson(h.PRODUCTS_FILE, products);
        sendJson(response, 200, { ok: true });
        return;
      }
    }

    if (route === '/upload' && method === 'POST') {
      const buffer = await readBuffer(request, MAX_IMAGE_BYTES);
      const extension = imageExtension(buffer);
      if (!extension) {
        sendJson(response, 400, { error: 'Подходят только JPG, PNG или WebP' });
        return;
      }
      fs.mkdirSync(h.UPLOADS_DIR, { recursive: true });
      const name = crypto.randomBytes(16).toString('hex') + extension;
      fs.writeFileSync(path.join(h.UPLOADS_DIR, name), buffer);
      sendJson(response, 201, { url: `/uploads/${name}` });
      return;
    }

    if (route === '/orders' && method === 'GET') {
      const orders = h.readJson(h.ORDERS_FILE).slice().reverse();
      sendJson(response, 200, { orders, statuses: ORDER_STATUSES });
      return;
    }

    if (route === '/orders.csv' && method === 'GET') {
      const csv = ordersToCsv(h.readJson(h.ORDERS_FILE).slice().reverse());
      response.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="orders.csv"',
        'Cache-Control': 'no-store',
      });
      response.end(csv);
      return;
    }

    const orderMatch = route.match(/^\/orders\/([A-Za-z0-9-]+)$/);
    if (orderMatch && method === 'PATCH') {
      await patchRecord(request, response, h, h.ORDERS_FILE, 'orderId', orderMatch[1], ORDER_STATUSES);
      return;
    }

    if (route === '/requests' && method === 'GET') {
      const requests = h.readJson(h.REQUESTS_FILE).slice().reverse();
      sendJson(response, 200, { requests, statuses: REQUEST_STATUSES });
      return;
    }

    const requestMatch = route.match(/^\/requests\/([A-Za-z0-9-]+)$/);
    if (requestMatch && method === 'PATCH') {
      await patchRecord(request, response, h, h.REQUESTS_FILE, 'requestId', requestMatch[1], REQUEST_STATUSES);
      return;
    }

    sendJson(response, 404, { error: 'Не найдено' });
  } catch (error) {
    if (response.headersSent) return;
    if (error && error.code === 'TOO_LARGE') {
      response.setHeader('Connection', 'close');
      sendJson(response, 413, { error: 'Файл слишком большой (максимум 5 МБ)' });
    } else if (error instanceof SyntaxError) {
      sendJson(response, 400, { error: 'Неверный формат данных' });
    } else {
      console.error('Admin API error:', error);
      sendJson(response, 500, { error: 'Ошибка сервера' });
    }
  }
}

async function patchRecord(request, response, h, file, idField, id, statuses) {
  const data = await readJsonBody(request);
  const records = h.readJson(file);
  const record = records.find((item) => item[idField] === id);
  if (!record) { h.sendJson(response, 404, { error: 'Запись не найдена' }); return; }

  if (data.status !== undefined) {
    if (!statuses.includes(data.status)) { h.sendJson(response, 400, { error: 'Неизвестный статус' }); return; }
    record.status = data.status;
  }
  if (data.note !== undefined) record.note = cleanText(data.note, 1000);
  record.updatedAt = new Date().toISOString();

  h.saveJson(file, records);
  h.sendJson(response, 200, { record });
}

async function handleLogin(request, response, h) {
  const { sendJson } = h;

  if (!process.env.ADMIN_PASSWORD_HASH) {
    sendJson(response, 503, { error: 'Админка не настроена. Запусти npm run admin:password и перезапусти сервер.' });
    return;
  }

  const ip = clientIp(request);
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (entry && entry.firstAt + LOGIN_WINDOW_MS > now && entry.count >= MAX_LOGIN_ATTEMPTS) {
    const minutes = Math.ceil((entry.firstAt + LOGIN_WINDOW_MS - now) / 60000);
    sendJson(response, 429, { error: `Слишком много попыток. Попробуй через ${minutes} мин.` });
    return;
  }

  const data = await readJsonBody(request, 5_000);
  const expectedUser = process.env.ADMIN_USER || 'admin';
  const userOk = safeEqual(data.username || '', expectedUser);
  const passOk = verifyPassword(String(data.password || ''), process.env.ADMIN_PASSWORD_HASH);

  if (!(userOk && passOk)) {
    const current = entry && entry.firstAt + LOGIN_WINDOW_MS > now ? entry : { count: 0, firstAt: now };
    current.count += 1;
    loginAttempts.set(ip, current);
    await new Promise((resolve) => setTimeout(resolve, 500));
    sendJson(response, 401, { error: 'Неверный логин или пароль' });
    return;
  }

  loginAttempts.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  response.setHeader('Set-Cookie', cookieHeader(request, token, SESSION_TTL_MS / 1000));
  sendJson(response, 200, { ok: true });
}

module.exports = { handle, hashPassword, verifyPassword };
