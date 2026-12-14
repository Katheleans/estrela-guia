# Como hospedar o Estrela-Guia no Vercel

O Vercel reconhece projetos Django sozinho (ele acha o `manage.py`, lê o `WSGI_APPLICATION` e serve os arquivos estáticos pela CDN). Só falta um banco Postgres, porque o disco do Vercel não guarda o SQLite entre acessos.

## 1. Criar o banco Postgres (grátis, Neon)

1. Entre em https://vercel.com com a sua conta do GitHub.
2. Menu **Storage** → **Create Database** → **Neon (Postgres)** → plano gratuito, região **São Paulo (gru1)** se houver.
3. Ao terminar, o Vercel mostra a variável `DATABASE_URL`. Guarde-a (botão **Show secret**).

## 2. Importar o repositório

1. **Add New… → Project** → escolha o repositório **estrela-guia** → **Import**.
2. Framework Preset: **Django** (detectado pelo `manage.py`). Deixe Build Command e Install Command no padrão.
3. Em **Environment Variables**, adicione:

| Nome | Valor |
| --- | --- |
| `DJANGO_SECRET_KEY` | uma chave longa e aleatória (veja abaixo) |
| `DATABASE_URL` | a URL do Neon do passo 1 (se você conectar o banco ao projeto em Storage → Connect Project, ela entra sozinha) |
| `DJANGO_DEBUG` | `0` |

Para gerar a chave, no PowerShell:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

4. Clique em **Deploy**. O Vercel instala o `requirements.txt` e roda o `collectstatic` sozinho. O JavaScript compilado (`oportunidades/static/oportunidades/js/app.js`) vai junto no repositório, então não é preciso Node no Vercel: só lembre de rodar `npm run build` antes de cada commit em que você mudar o `frontend/src/app.ts`.

## 3. Criar as tabelas e o seu usuário (uma vez só)

As migrações rodam do seu computador, apontando para o banco do Vercel:

```powershell
cd C:\Users\Kathelean\Documents\Estrela_guia
.\.venv\Scripts\Activate.ps1
$env:DATABASE_URL = "cole-aqui-a-url-do-neon"
python manage.py migrate
python manage.py createsuperuser
Remove-Item Env:DATABASE_URL
```

O `migrate` cria as tabelas e já carrega as 48 vagas e o histórico de buscas.

## 4. Abrir

Acesse `https://estrela-guia.vercel.app` (ou o endereço que o Vercel mostrar), entre com o usuário criado e pronto. No celular, o navegador oferece **Instalar como app**.

## Atualizações

Cada `git push` na branch `main` gera um deploy novo automaticamente. Se você mudar os modelos (`models.py`), rode `python manage.py makemigrations`, faça o push e repita o passo 3 só com `migrate`.

## Domínio próprio (opcional)

Em **Settings → Domains**, adicione o domínio e depois a variável `DJANGO_ALLOWED_HOSTS=seu-dominio.com,.vercel.app` e `DJANGO_CSRF_TRUSTED_ORIGINS=https://seu-dominio.com,https://*.vercel.app`.
