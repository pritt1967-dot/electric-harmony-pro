# Раздел «Работы» на REG.RU — автономная версия

Работы, фото и видео перенесены в базу и хранилище основного сайта S&M Electric. Сайт не обращается к Lovable Cloud, `lovable.app` или предпросмотру Lovable.

## Настройки (`.env.portfolio.production`, без секретов)

- `PORTFOLIO_SUPABASE_URL` — база основного сайта.
- `PORTFOLIO_SUPABASE_PUBLISHABLE_KEY` — её публичный ключ.
- `PORTFOLIO_MEDIA_ORIGIN` — тот же адрес: фото и видео выдаются из собственного хранилища основного сайта.
- `PORTFOLIO_SUPABASE_SERVER_KEY_VAR=FINANCE_SUPABASE_SERVICE_ROLE_KEY` — только ИМЯ уже существующей серверной переменной REG.RU. Значение остаётся на сервере и используется лишь для чтения опубликованных работ и выдачи их файлов.

Глобальные `SUPABASE_*`, `FINANCE_*`, вход, админка, финансы, цены, отзывы и заявки не меняются. Уже заданные переменные процесса имеют приоритет над файлом.

## Установка

1. Остановить текущий процесс Node и сохранить копию папки сайта целиком (например `cp -a site site-backup-YYYYMMDD`).
2. Распаковать ZIP в корень сайта: `.output/`, `scripts/`, `docs/`, `.env.portfolio.production`, `package.json` окажутся прямо в корне.
3. Убедиться, что в окружении процесса есть `FINANCE_SUPABASE_SERVICE_ROLE_KEY` (как и раньше для финансов).
4. Запуск из корня сайта: `sh scripts/start-portfolio-production.sh` (Node 24). Порт задаётся прежней переменной `PORT`.
5. Проверить `/raboty` (17 работ), любую работу с фото и страницу с видео.

## Откат

1. Остановить процесс.
2. Вернуть сохранённую копию папки (`rm -rf site && mv site-backup-YYYYMMDD site`) и запустить прежней командой (`node .output/server/index.mjs`).
Данные в базе откатывать не нужно: перенос только добавил и обновил записи работ; резервная копия прежних записей — `sm-electric-main-db-works-backup-before-migration.json`.

## Перенос данных

`scripts/portfolio-migration/migrate-to-main.ts` — повторяемый перенос из архива SM-ELECTRIC-WORKS-EXPORT: сверка по ID/slug, проверка SHA-256 каждого файла, без перезаписи и удаления. Повторный запуск: 0 новых файлов, 17 обновлённых работ, количество строк не меняется.

Сборка для REG.RU: `NITRO_PRESET=node-server`, без `LOVABLE_SANDBOX`/`DEV_SERVER__PROJECT_PATH`, и `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY`/`VITE_SUPABASE_PROJECT_ID` основного сайта — иначе браузерная часть подключится к базе предпросмотра.
