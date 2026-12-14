# Estrela-Guia

![Estrela-Guia](marca/logo-estrela-guia-readme.svg)

Painel pessoal para encontrar e acompanhar oportunidades remuneradas/acadêmicas: estágios, bolsas de pesquisa, summer jobs, pesquisa no exterior, congressos e revistas para publicação.

Back-end em **Python + Django**, front-end em **TypeScript**, mesmo visual e mesmas funções do painel original, e responsivo no celular.

## O que ele faz

- **Vagas da semana:** as vagas novas da busca mais recente, com o motivo da escolha, o prazo, o local, a remuneração e as competências.
- **Todas as vagas:** tabela com busca e filtros. Cada vaga aparece uma vez só, sem repetição pelo mesmo link ou pelo mesmo nome e organização.
- **Acompanhamento:** depois da inscrição, registra a fase de cada candidatura (em análise, entrevista, aprovada etc.) e uma linha do tempo com datas e anotações.
- **Adicionar vaga:** formulário para incluir à mão uma vaga encontrada fora da busca.
- **Excluir vaga:** tira do painel o que não interessa (e dá para restaurar pelo filtro "Excluídas por mim").
- **Instalar como app:** no celular ou no computador, o navegador oferece instalar o painel (PWA).
- **Regras:** só entram oportunidades remuneradas. Cada pessoa escolhe a sua região: as vagas nessa região ou 100% remotas têm prioridade, e as de outras cidades aparecem marcadas "Fora da região". A região é definida pela variável `ESTRELA_REGIAO` (veja abaixo).

## Escolher a sua região

Defina as cidades na variável de ambiente `ESTRELA_REGIAO`, separadas por vírgula, no arquivo `.env` ou nas variáveis do Vercel:

```
ESTRELA_REGIAO=Recife (PE), Olinda (PE)
```

As vagas nessas cidades, ou 100% remotas, aparecem como "Na região", e as demais como "Fora da região". O texto da aba Perfil acompanha a escolha. Sem a variável, o padrão é Petrolina (PE) e Juazeiro (BA).

## Estrutura

```
estrela_guia/            configurações do Django (settings, urls, wsgi)
oportunidades/           o app
  models.py              Vaga e Busca
  views.py               página, API JSON (/api/vagas/, /api/buscas/), manifest e service worker
  templates/             index.html (o painel) e registration/login.html
  static/oportunidades/  css/estilo.css, js/app.js (gerado pelo TypeScript), img/
  fixtures/              dados_iniciais.json (as vagas e buscas do painel)
  migrations/            0002 carrega os dados iniciais automaticamente
  management/commands/   importar_vagas (importa novas buscas de um JSON)
frontend/src/app.ts      código-fonte TypeScript do front-end
marca/                   logo Estrela-Guia (claro e escuro), ícone do app e as opções estudadas
referencia/              o index.html original, para comparação
vercel.json              configuração de deploy no Vercel
```

## Rodar no computador (Windows)

Pré-requisitos: Python 3.12+ e Node.js 20+.

```powershell
cd C:\Users\Kathelean\Documents\Estrela_guia
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
npm install
npm run build                     # compila frontend/src/app.ts para static/oportunidades/js/app.js
python manage.py migrate          # cria o banco e já carrega as 48 vagas
python manage.py createsuperuser  # seu usuário e senha para entrar no painel
python manage.py runserver
```

Abra http://127.0.0.1:8000 e entre com o usuário criado. O admin do Django fica em http://127.0.0.1:8000/admin.

Ao editar o TypeScript, deixe `npm run watch` rodando para recompilar a cada alteração.

## Importar uma busca nova

Salve as vagas num arquivo JSON no formato `{"vagas": [...], "buscas": [...]}` (os mesmos campos de `oportunidades/fixtures/dados_iniciais.json`) e rode:

```powershell
python manage.py importar_vagas busca-2026-12-19.json
```

Vagas com o mesmo id ou o mesmo link de uma já listada não entram de novo. Com `--atualizar`, os dados são atualizados, mas a sua inscrição, a fase, as etapas e as exclusões são preservadas.

## API

Todas as rotas exigem login.

| Método | Rota | O que faz |
| --- | --- | --- |
| GET | `/api/vagas/` | lista as vagas |
| POST | `/api/vagas/` | cria uma vaga (409 se o id já existe) |
| PATCH | `/api/vagas/<id>/` | altera inscrição, fase, etapas ou exclusão |
| GET | `/api/buscas/` | histórico de buscas |

## Hospedagem

Veja [DEPLOY_VERCEL.md](DEPLOY_VERCEL.md).

## Tecnologias

Python, Django, TypeScript, HTML e CSS sem frameworks de interface. Fontes: Sora e Hanken Grotesk (Google Fonts, licença OFL).

## Autora

Kathelean Suyane Norberto, graduanda em Engenharia Mecânica na UNIVASF.
[Lattes](https://lattes.cnpq.br/4799608294201421) · [LinkedIn](https://www.linkedin.com/in/kathelean-suyane-6b866330b/)
