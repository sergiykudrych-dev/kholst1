# Бот @twosomegames_bot (Cloudflare Worker)

Отвечает на личные сообщения боту приветствием и кнопкой «Играть». Это отдельная программа: на сайт (GitHub Pages) она не влияет.

## Подключение
1. Cloudflare → Workers & Pages → Create → Import a repository → этот репозиторий. Root directory: `telegram-bot`, имя: `twosome-bot`.
2. Settings → Variables and Secrets (тип Secret): `BOT_TOKEN` (токен от @BotFather) и `SECRET` (любая строка из латинских букв, цифр, `_`, `-`).
3. Один раз открыть `https://twosome-bot.<аккаунт>.workers.dev/setup?key=<SECRET>` — ответ `{"ok":true,...}`.
4. Написать боту `/start`.

Токен и SECRET в репозиторий не добавлять.

## Сборка
Worker собирается автоматически из этой папки при каждом коммите в ветку main (Cloudflare Workers Builds).

## Сообщения людям из панели владельца
Вкладка «Сообщения» в `panel.html` вызывает `/admin/reach` (кому можно написать) и `/admin/send` (отправить). Владельца Worker проверяет по доступу к `stats` в базе. Тем, кто вошёл через Telegram, пишет бот; остальным уходит push (Firebase Cloud Messaging) на устройства, где включены уведомления. Новых секретов не нужно: используются те же `FB_CLIENT_EMAIL` и `FB_PRIVATE_KEY`; у этого сервисного аккаунта должен быть доступ к Cloud Messaging.
