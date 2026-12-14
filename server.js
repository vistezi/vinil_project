
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Загружаем настройки из .env
const ENV_FILE = path.join(__dirname, '.env');

if (fs.existsSync(ENV_FILE)) {
  const envLines = fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/);

  for (const line of envLines) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith('#')) continue;

    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();

    if (key && process.env[key] === undefined) {
      process.env[key] = value.replace(/^(['"])(.*)\1$/, '$2');
    } 
  }
}

console.log('Telegram token:', process.env.TELEGRAM_BOT_TOKEN ? 'OK' : 'MISSING');
console.log('Telegram chat ID:', process.env.TELEGRAM_CHAT_ID ? 'OK' : 'MISSING');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const REQUESTS_FILE = path.join(DATA_DIR, 'requests.json');
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const UPLOADS_DIR = path.join(ROOT, 'uploads');
const PORT = Number(process.env.PORT) || 3000;
const adminApi = require('./admin-server');


async function sendTelegramMessage(message) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.log('Telegram не настроен');
    return false;
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const telegramResponse = await fetch(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            chat_id: chatId,
            text: message,
          }),
          signal: AbortSignal.timeout(15000),
        }
      );

      const result = await telegramResponse.json();

      if (!result.ok) {
        console.error('Ошибка Telegram:', result.description);
        return false;
      }

      console.log('Уведомление отправлено в Telegram');
      return true;

    } catch (error) {
      console.error(`Попытка ${attempt}:`, error.message);
      console.error('Причина:', error.cause || 'Неизвестна');

      if (attempt < 3) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
  }

  console.log('Не удалось отправить уведомление после 3 попыток');
  return false;
}

// Формируем сообщение о заказе
function formatOrderMessage(order) {
  const items = order.items.map((item) => {
    const itemTotal = item.price * item.quantity;

    return `• ${item.artist} — ${item.title}
  ${item.quantity} шт. × ${item.price.toLocaleString('ru-RU')} ₸ = ${itemTotal.toLocaleString('ru-RU')} ₸`;
  }).join('\n');

  return `🎵 НОВЫЙ ЗАКАЗ SIDE B

Номер: ${order.orderId}

👤 Покупатель: ${order.customer.name}
📞 Телефон: ${order.customer.phone}
📍 Город: ${order.customer.city}

💿 ПЛАСТИНКИ:
${items}

💰 ИТОГО: ${order.total.toLocaleString('ru-RU')} ₸

💬 Комментарий: ${order.comment || 'Нет'}`;
}

// Формируем сообщение о заявке
function formatRequestMessage(recordRequest) {
  return `🔎 НОВАЯ ЗАЯВКА НА ПОИСК ПЛАСТИНКИ

Номер: ${recordRequest.requestId}

👤 Имя: ${recordRequest.name}
📞 Контакт: ${recordRequest.contact}
💿 Что ищут: ${recordRequest.record}

📝 Дополнительно:
${recordRequest.details || 'Нет дополнительных пожеланий'}`;
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    return [];
  }
}

function saveJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  const temporaryFile = `${filePath}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(temporaryFile, filePath);
}

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });

  response.end(JSON.stringify(data));
}

function makeId(prefix) {
  const timePart = Date.now().toString(36).toUpperCase();
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();

  return `${prefix}-${timePart}-${randomPart}`;
}

function readRequestBody(request, response, limit) {
  return new Promise((resolve, reject) => {
    let body = '';

    request.on('data', (chunk) => {
      body += chunk;

      if (body.length > limit) {
        sendJson(response, 413, {
          error: 'Данные слишком большие',
        });

        request.destroy();
        reject(new Error('Request body is too large'));
      }
    });

    request.on('end', () => resolve(body));
    request.on('error', reject);
  });
}

// Обработка заявки на поиск пластинки
async function handleNewRequest(request, response) {
  try {
    const body = await readRequestBody(request, response, 20_000);
    const data = JSON.parse(body);

    const name = String(data.name || '').trim();
    const contact = String(data.contact || '').trim();
    const record = String(data.record || '').trim();
    const details = String(data.details || '').trim();

    if (name.length < 2 || contact.length < 5 || record.length < 2) {
      sendJson(response, 400, {
        error: 'Укажи имя, контакт и какую пластинку ищешь',
      });
      return;
    }

    const requests = readJson(REQUESTS_FILE);

    const newRequest = {
      requestId: makeId('REQ'),
      createdAt: new Date().toISOString(),
      status: 'new',
      name: name.slice(0, 80),
      contact: contact.slice(0, 100),
      record: record.slice(0, 180),
      details: details.slice(0, 700),
    };

    requests.push(newRequest);
    saveJson(REQUESTS_FILE, requests);

    // Отправляем уведомление после сохранения заявки
    const notified = await sendTelegramMessage(
      formatRequestMessage(newRequest)
    );

    sendJson(response, 201, {
      ok: true,
      requestId: newRequest.requestId,
      notified,
    });
  } catch (error) {
    const message = error instanceof SyntaxError
      ? 'Неверный формат данных'
      : 'Не удалось сохранить заявку';

    if (!response.headersSent) {
      sendJson(response, 400, { error: message });
    }
  }
}

// Строгая проверка данных клиента
function isValidPersonName(value) {
  return value.length >= 2 && value.length <= 60 && /^\p{L}[\p{L}\s'’-]*$/u.test(value);
}

function isValidCity(value) {
  return value.length >= 2 && value.length <= 60 && /^\p{L}[\p{L}\s.'’-]*$/u.test(value);
}

// Возвращает телефон в виде «+7 777 123 45 67» или '' если номер некорректен
function normalizePhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');

  if (digits.length === 11 && /^[78]/.test(digits)) digits = digits.slice(1);
  if (digits.length !== 10 || !/^[79]/.test(digits) || /^(\d)\1+$/.test(digits)) return '';

  return `+7 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 8)} ${digits.slice(8)}`;
}

// Обработка нового заказа
async function handleNewOrder(request, response) {
  try {
    const body = await readRequestBody(request, response, 100_000);
    const data = JSON.parse(body);

    const customer = data.customer || {};
    const items = Array.isArray(data.items) ? data.items : [];

    const name = String(customer.name || '').replace(/\s+/g, ' ').trim();
    const city = String(customer.city || '').replace(/\s+/g, ' ').trim();
    const phone = normalizePhone(customer.phone);

    const customerError = !isValidPersonName(name)
      ? 'Имя: только буквы, пробел и дефис, от 2 до 60 символов'
      : !phone
        ? 'Телефон: нужен номер в формате +7 777 123 45 67'
        : !isValidCity(city)
          ? 'Город: только буквы, пробел и дефис, от 2 до 60 символов'
          : items.length === 0
            ? 'Корзина пуста'
            : '';

    if (customerError) {
      sendJson(response, 400, { error: customerError });
      return;
    }

    const catalog = readJson(PRODUCTS_FILE);
    const cleanItems = [];

    for (const item of items) {
      const id = Number(item.id);
      const quantity = Number(item.quantity);

      if (
        !Number.isInteger(id) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 50
      ) {
        sendJson(response, 400, {
          error: 'Некорректные товары в заказе',
        });
        return;
      }

      const product = catalog.find((entry) => entry.id === id);

      if (!product || product.hidden) {
        sendJson(response, 400, {
          error: 'Одна из пластинок больше недоступна. Обнови страницу.',
        });
        return;
      }

      if (product.soldOut) {
        sendJson(response, 400, {
          error: `Пластинки «${product.title}» сейчас нет в наличии. Убери её из корзины.`,
        });
        return;
      }

      cleanItems.push({
        id,
        artist: product.artist,
        title: product.title,
        price: product.price,
        quantity,
      });
    }

    const total = cleanItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    if (total > 100_000_000) {
      sendJson(response, 400, {
        error: 'Слишком большая сумма заказа',
      });
      return;
    }

    const orders = readJson(ORDERS_FILE);

    const newOrder = {
      orderId: makeId('SB'),
      createdAt: new Date().toISOString(),
      status: 'new',
      customer: {
        name,
        phone,
        city,
      },
      comment: String(data.comment || '').trim().slice(0, 500),
      items: cleanItems,
      total,
      currency: 'KZT',
    };

    orders.push(newOrder);
    saveJson(ORDERS_FILE, orders);

    // Отправляем уведомление после сохранения заказа
    const notified = await sendTelegramMessage(
      formatOrderMessage(newOrder)
    );

    sendJson(response, 201, {
      ok: true,
      orderId: newOrder.orderId,
      notified,
    });
  } catch (error) {
    const message = error instanceof SyntaxError
      ? 'Неверный формат данных'
      : 'Не удалось сохранить заказ';

    if (!response.headersSent) {
      sendJson(response, 400, { error: message });
    }
  }
}

// Отображение страниц сайта: отдаём только файлы из белого списка.
// .env, data/, server.js и прочее снаружи недоступны.
const PUBLIC_FILES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/styles.css': 'styles.css',
  '/script.js': 'script.js',
  '/favicon.svg': 'favicon.svg',
  '/apple-touch-icon.png': 'apple-touch-icon.png',
  '/admin': 'admin.html',
  '/admin/': 'admin.html',
  '/admin.html': 'admin.html',
  '/admin.css': 'admin.css',
  '/admin.js': 'admin.js',
};
const UPLOAD_PATTERN = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/;
const imageTypes = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};
const ADMIN_CSP = [
  "default-src 'self'",
  "img-src 'self' https: data:",
  "style-src 'self'",
  "script-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

function notFound(response) {
  response.writeHead(404, {
    'Content-Type': 'text/plain; charset=utf-8',
  });
  response.end('Страница не найдена');
}

function servePage(request, response) {
  let pagePath;

  try {
    pagePath = decodeURIComponent((request.url || '/').split('?')[0]);
  } catch (error) {
    notFound(response);
    return;
  }

  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
  };
  let filePath;

  if (Object.prototype.hasOwnProperty.call(PUBLIC_FILES, pagePath)) {
    const fileName = PUBLIC_FILES[pagePath];
    filePath = path.join(ROOT, fileName);
    headers['Content-Type'] = mimeTypes[path.extname(fileName)];

    if (fileName.startsWith('admin')) {
      headers['Cache-Control'] = 'no-store';
    }

    if (fileName === 'admin.html') {
      headers['Content-Security-Policy'] = ADMIN_CSP;
      headers['X-Frame-Options'] = 'DENY';
      headers['X-Robots-Tag'] = 'noindex';
    }
  } else if (UPLOAD_PATTERN.test(pagePath)) {
    filePath = path.join(UPLOADS_DIR, path.basename(pagePath));
    headers['Content-Type'] = imageTypes[path.extname(pagePath)];
    headers['Cache-Control'] = 'public, max-age=86400';
  } else {
    notFound(response);
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      notFound(response);
      return;
    }

    response.writeHead(200, headers);
    response.end(request.method === 'HEAD' ? undefined : content);
  });
}

// Запуск сервера
const adminHelpers = {
  sendJson,
  readJson,
  saveJson,
  PRODUCTS_FILE,
  ORDERS_FILE,
  REQUESTS_FILE,
  UPLOADS_DIR,
};

const server = http.createServer((request, response) => {
  const pathname = (request.url || '/').split('?')[0];

  if (pathname.startsWith('/api/admin/')) {
    adminApi.handle(request, response, pathname, adminHelpers).catch((error) => {
      console.error('Admin error:', error);
      if (!response.headersSent) {
        sendJson(response, 500, { error: 'Ошибка сервера' });
      }
    });
    return;
  }

  if (request.method === 'GET' && pathname === '/api/products') {
    const visible = readJson(PRODUCTS_FILE).filter((product) => !product.hidden);
    sendJson(response, 200, { products: visible });
    return;
  }

  if (
    request.method === 'POST' &&
    request.url === '/api/requests'
  ) {
    handleNewRequest(request, response);
    return;
  }

  if (
    request.method === 'POST' &&
    request.url === '/api/orders'
  ) {
    handleNewOrder(request, response);
    return;
  }

  if (
    request.method === 'GET' &&
    request.url === '/api/health'
  ) {
    sendJson(response, 200, {
      ok: true,
      service: 'SIDE B demo shop',
    });
    return;
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405);
    response.end('Method Not Allowed');
    return;
  }

  servePage(request, response);
});

server.listen(PORT, () => {
  console.log(`SIDE B is running: http://localhost:${PORT}`);
});
