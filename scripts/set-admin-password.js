'use strict';

// Sets the admin password: asks for it (hidden), writes only a hash to .env.
// Usage: npm run admin:password

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { Writable } = require('stream');
const { hashPassword } = require('../admin-server');

const ENV_FILE = path.join(__dirname, '..', '.env');

function askHidden(question) {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const silent = new Writable({ write(chunk, encoding, callback) { callback(); } });
    const rl = readline.createInterface({ input: process.stdin, output: silent, terminal: true });
    rl.question('', (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

function upsertEnv(key, value) {
  const existing = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : '';
  const lines = existing.split(/\r?\n/).filter((line, index, all) => !(line === '' && index === all.length - 1));
  const next = `${key}=${value}`;
  const index = lines.findIndex((line) => line.trim().startsWith(`${key}=`));

  if (index === -1) lines.push(next);
  else lines[index] = next;

  fs.writeFileSync(ENV_FILE, lines.join('\n') + '\n', 'utf8');
}

(async () => {
  const password = await askHidden('Новый пароль админа (минимум 10 символов): ');

  if (password.length < 10) {
    console.error('Пароль слишком короткий. Ничего не изменено.');
    process.exit(1);
  }

  const repeat = await askHidden('Повтори пароль: ');

  if (password !== repeat) {
    console.error('Пароли не совпали. Ничего не изменено.');
    process.exit(1);
  }

  upsertEnv('ADMIN_PASSWORD_HASH', hashPassword(password));
  console.log('Готово: хеш пароля записан в .env (сам пароль нигде не хранится).');
  console.log('Логин по умолчанию: admin (можно поменять через ADMIN_USER в .env).');
  console.log('Перезапусти сервер: npm start, затем открой http://localhost:3000/admin');
})();
