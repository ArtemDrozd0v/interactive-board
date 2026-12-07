# Размещение Salzu Board

Схема для Ubuntu и сервера с 2 ГБ памяти: Caddy принимает запросы на `salzu.space`, приложение работает во внутренней Docker-сети, PostgreSQL хранит данные в отдельном томе. Код обновляется через Git. На сервере достаточно Docker Engine с Compose plugin, Git и OpenSSL; Java и Maven устанавливаются внутри образа.

Сборочный образ закреплён на Java 21 с Ubuntu 24.04 LTS (`eclipse-temurin:21-jdk-noble`), чтобы обновление базовой Ubuntu не меняло совместимость сборки с ядром VPS.

## 1. Отправить код с компьютера

В проекте уже настроен `origin`: `https://github.com/ArtemDrozd0v/interactive-board.git`, текущая ветка `master`. Репозиторий должен существовать в GitHub; для закрытого проекта выберите Private.

В PowerShell на компьютере:

```powershell
cd D:\interactive-board
git add .
git commit -m "Prepare Salzu Board deployment"
git push -u origin master
```

В Git включены `.env.example` и пример локальных настроек с пустыми или учебными значениями. Настоящие `.env`, `application-local.properties`, настройки IDE и резервные копии исключены через `.gitignore`.

## 2. Подготовить Ubuntu

Подключитесь к серверу по SSH. Установите Docker Engine и Compose plugin по [официальной инструкции для Ubuntu](https://docs.docker.com/engine/install/ubuntu/#install-using-the-apt-repository). Дополнительно:

```sh
sudo apt-get update
sudo apt-get install -y git openssl
docker compose version
```

Дальнейшие команды выполняются одним пользователем, у которого есть доступ к Docker. Для обычного пользователя после установки Docker можно выполнить `sudo usermod -aG docker "$USER"` и заново подключиться по SSH. Затем проверьте `docker info`.

Для закрытого GitHub-репозитория создайте отдельный SSH-ключ на сервере:

```sh
ssh-keygen -t ed25519 -f ~/.ssh/salzu_github -C salzu-board-server
cat ~/.ssh/salzu_github.pub
```

Добавьте показанный публичный ключ в репозиторий: Settings > Deploy keys > Add deploy key. Доступа на чтение достаточно. Приватный файл `salzu_github` остаётся на сервере. Порядок работы с ключами описан в [документации GitHub](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys).

```sh
export GIT_SSH_COMMAND="ssh -i $HOME/.ssh/salzu_github -o IdentitiesOnly=yes"
git clone --branch master git@github.com:ArtemDrozd0v/interactive-board.git salzu-board
cd salzu-board
git config core.sshCommand "$GIT_SSH_COMMAND"
```

## 3. Направить домен на сервер

В панели DNS домена создайте или обновите запись:

| Тип | Имя | Значение |
| --- | --- | --- |
| A | `@` | Публичный IPv4 вашего сервера |

Если есть запись AAAA, она должна вести на рабочий IPv6 этого же сервера. Для первого запуска используйте прямую DNS-запись к серверу. Если домен управляется через Cloudflare, режим проксирования пока оставьте DNS only.

В панели хостинга разрешите входящие TCP-подключения на 80 и 443. Если UFW уже включён, также выполните `sudo ufw allow 80/tcp` и `sudo ufw allow 443/tcp`. Доступ по вашему SSH-порту должен оставаться разрешённым.

Caddy получает и продлевает HTTPS-сертификат автоматически, когда DNS указывает на сервер и порты доступны. См. [Automatic HTTPS](https://caddyserver.com/docs/automatic-https).

## 4. Первый запуск

В папке `salzu-board` на сервере:

```sh
sh deploy/init-env.sh
docker compose up -d --build --wait --wait-timeout 180
docker compose ps
```

Первый скрипт создаёт закрытый `.env` с доменом `salzu.space` и двумя разными случайными паролями. Повторный запуск скрипта не перезаписывает этот файл. Сохраните `.env` в своём менеджере паролей или другом закрытом месте.

Откройте `https://salzu.space` и зарегистрируйтесь. На сервере создаётся новая БД `salzu`: приложение подключается от отдельного пользователя без прав суперпользователя. Flyway создаёт таблицы. Локальная пустая база для этого не нужна. Если захотите перенести уже существующих локальных пользователей и доски, перенос данных выполняется отдельно до начала работы с серверной базой.

Приложение и PostgreSQL не публикуют свои порты в интернет. Caddy передаёт адрес клиента и HTTPS-протокол приложению; это используется для cookie и ограничения попыток входа. На локальном запуске обработка таких заголовков отключена.

Для диагностики:

```sh
docker compose logs --tail=100 app
docker compose logs --tail=100 caddy
docker compose logs --tail=100 db
```

## 5. Обновления

После изменений сначала выполните обычные проверки проекта, затем отправьте код с компьютера:

```powershell
cd D:\interactive-board
git add .
git commit -m "Update Salzu Board"
git push
```

На сервере:

```sh
cd ~/salzu-board
sh deploy/update.sh
```

Скрипт проверяет отсутствие локальных изменений кода, выполняет `git pull --ff-only`, собирает новый образ, сохраняет резервную копию БД и пересоздаёт только контейнер приложения. При ошибке сборки работающее приложение остаётся запущенным. Во время перезапуска будет короткая пауза; после обновления может понадобиться снова войти. Пользователи и доски хранятся в PostgreSQL и сохраняются между пересозданиями приложения. См. [обновление Compose-приложений](https://docs.docker.com/compose/how-tos/production/#deploying-changes).

Образы PostgreSQL и Caddy обновляются отдельно от обычных обновлений кода. Для изменения структуры БД добавляйте новые файлы миграций, а уже применённый `V1__accounts_and_boards.sql` оставляйте неизменным.

## Резервные копии и остановка

Сделать дополнительную резервную копию:

```sh
sh deploy/backup.sh
```

Копии лежат в `backups/` в формате PostgreSQL custom archive. Скрипт проверяет чтение оглавления архива. Периодически скачивайте копии и `.env` с сервера в своё закрытое хранилище; папка `backups/` не входит в Git и Docker-образ.

Остановка и повторный запуск:

```sh
docker compose stop
docker compose up -d --wait --wait-timeout 180
```

Данные находятся в именованном томе `salzu-board_postgres_data`. Команда `docker compose down -v` удаляет тома с БД и сертификатами, поэтому для обычной остановки она не используется. Изменение паролей в `.env` после создания БД требует соответствующей смены паролей в PostgreSQL; генератор настроек предназначен для первого запуска.
