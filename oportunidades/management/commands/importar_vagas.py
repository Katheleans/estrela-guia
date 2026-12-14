"""Importa vagas e buscas de um arquivo JSON.

Uso:
    python manage.py importar_vagas                      # carrega os dados iniciais do projeto
    python manage.py importar_vagas novas.json           # importa uma busca nova
    python manage.py importar_vagas novas.json --atualizar

Formato do arquivo: {"vagas": [{"id": "...", "titulo": "...", ...}], "buscas": [{"id": "...", "data": "AAAA-MM-DD", "resumo": "..."}]}

Regras (as mesmas do painel):
- vaga com o mesmo id ou o mesmo link de uma já listada não entra de novo;
- com --atualizar, os dados da vaga são atualizados, mas o que você marcou no
  painel (inscrição, fase, etapas, exclusão) é preservado.
"""
import json
import re
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from oportunidades.models import Busca, Vaga

ARQUIVO_PADRAO = Path(__file__).resolve().parents[2] / "fixtures" / "dados_iniciais.json"
CAMPOS_DA_KAT = {"inscrita", "inscritaEm", "fase", "etapas", "descartada", "descartadaEm"}


def norm_link(u):
    u = str(u or "").strip().lower()
    u = re.sub(r"^https?://(www\.)?", "", u)
    u = re.sub(r"[?#].*$", "", u)
    return re.sub(r"/+$", "", u)


def importar(dados, atualizar=False):
    novas = atualizadas = ignoradas = 0
    links = {norm_link(v.dados.get("link")): v.id for v in Vaga.objects.all() if v.dados.get("link")}
    for item in dados.get("vagas", []):
        item = dict(item)
        vid = str(item.pop("id", "")).strip()
        if not vid:
            continue
        existente = Vaga.objects.filter(pk=vid).first()
        if existente is None:
            link = norm_link(item.get("link"))
            if link and link in links:
                ignoradas += 1
                continue
            Vaga.objects.create(id=vid, dados=item)
            if link:
                links[link] = vid
            novas += 1
        elif atualizar:
            preservado = {k: existente.dados[k] for k in CAMPOS_DA_KAT if k in existente.dados}
            existente.dados = {**existente.dados, **item, **preservado}
            existente.save()
            atualizadas += 1
        else:
            ignoradas += 1
    for b in dados.get("buscas", []):
        Busca.objects.update_or_create(
            id=str(b.get("id") or b.get("data")),
            defaults={"data": b.get("data", ""), "resumo": b.get("resumo", "")},
        )
    return novas, atualizadas, ignoradas


class Command(BaseCommand):
    help = "Importa vagas e buscas de um arquivo JSON (padrão: dados iniciais do projeto)."

    def add_arguments(self, parser):
        parser.add_argument("arquivo", nargs="?", default=str(ARQUIVO_PADRAO))
        parser.add_argument("--atualizar", action="store_true", help="Atualiza vagas que já existem.")

    def handle(self, arquivo, atualizar, **opts):
        caminho = Path(arquivo)
        if not caminho.exists():
            raise CommandError(f"Arquivo não encontrado: {caminho}")
        dados = json.loads(caminho.read_text(encoding="utf-8"))
        novas, atualizadas, ignoradas = importar(dados, atualizar)
        self.stdout.write(self.style.SUCCESS(
            f"{novas} vagas novas, {atualizadas} atualizadas, {ignoradas} já existiam."
        ))
