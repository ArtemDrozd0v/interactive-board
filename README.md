# Salzu Board

Личная доска с заметками, задачами, изображениями, календарём и рисованием. Вход по почте и паролю; у каждого пользователя одна доска. Spring Boot раздаёт фронтенд и API, PostgreSQL хранит пользователей и доски.

## Запуск

Нужны Java 21 и запущенная PostgreSQL, например существующий Docker-контейнер `interactive-board-postgres`.

Из корня проекта в PowerShell:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Откройте <http://localhost:8080>. Остановка — Ctrl+C в терминале. В IntelliJ IDEA также можно запускать `BackendApplication` из папки `backend`.

Настройки вашей БД находятся в `backend/application-local.properties`; файл исключён из Git и сборки. На другом компьютере создайте его из `backend/application-local.properties.example`. Альтернатива — переменные окружения `DB_URL`, `DB_USER`, `DB_PASSWORD`. Локальные настройки читаются при запуске из корня проекта или из `backend`.

Flyway создаёт таблицы `accounts`, `boards` и `flyway_schema_history` при первом запуске. Дальнейшие изменения схемы добавляются SQL-миграциями в `backend/src/main/resources/db/migration`.

## Структура

- `frontend/` — страница доски, стили, JavaScript, локальные библиотеки и лицензии.
- `backend/src/main/java/com/project/backend/account/` — пользователи и регистрация.
- `backend/src/main/java/com/project/backend/board/` — проверка и сохранение личной доски.
- `backend/src/main/java/com/project/backend/security/` — вход, сессии, CSRF и ограничение попыток.
- `backend/src/main/java/com/project/backend/web/` — ответы об ошибках.
- `backend/src/test/` и `tests/` — проверки API и автосохранения.

Сборка Maven включает фронтенд в приложение. Отдельная npm-сборка не требуется.

## API

| Метод | Путь | Назначение |
| --- | --- | --- |
| GET | `/api/auth/csrf` | CSRF-токен и имя заголовка |
| POST | `/api/auth/register` | Регистрация: JSON с `email`, `password` |
| POST | `/api/auth/login` | Вход: form data с `email`, `password` |
| GET | `/api/auth/me` | Почта текущего пользователя |
| POST | `/api/auth/logout` | Завершение сессии |
| GET | `/api/board` | Личная доска и её `revision` |
| PUT | `/api/board` | Сохранение JSON с `content`, `revision` |

Изменяющим запросам нужен CSRF-токен. После входа его получают заново. Доступ к доске определяется сессией, а устаревшая ревизия возвращает HTTP 409.

## Сохранение и доступ

Изменения автоматически отправляются на сервер. При обрыве связи копия остаётся в браузере отдельно для каждой почты; после перезагрузки её восстановление требует подтверждения. При конфликте между вкладками обновите страницу и выберите нужную версию доски. При выходе приложение дожидается сохранения. Лимиты интерфейса: 3 МБ на изображение, 15 МБ на доску.

Пароли хранятся как хеши PBKDF2 с солью. Авторизация использует HttpOnly-cookie с SameSite=Lax. Сессия истекает после 7 дней бездействия; перезапуск бэкенда потребует нового входа. На вход и регистрацию действует общий лимит 30 попыток за 10 минут на IP. Почта служит логином; отправка писем и восстановление пароля пока не подключены.

## Проверки

```powershell
cd backend
.\mvnw.cmd verify
cd ..
node --test tests/storage.test.cjs
```

Тесты API используют отдельную H2 в памяти. Проверки JavaScript покрывают сохранение во время редактирования, обрыв связи, конфликты и восстановление копий.

## Размещение и библиотеки

Для сервера с Ubuntu подготовлены Docker Compose, PostgreSQL, HTTPS через Caddy и обновление командой `sh deploy/update.sh`. Пошаговая инструкция находится в [deploy/README.md](deploy/README.md). Локальный запуск по-прежнему слушает `127.0.0.1`; обработка заголовков прокси включается только в серверной конфигурации.

Фронтенд использует Paper.js, Panzoom, Interact.js, Flatpickr и Bootstrap Icons. Лицензии сохранены в `frontend/assets/licenses` и включаются в сборку вместе с библиотеками.
