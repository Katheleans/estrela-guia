"""Carrega as vagas e buscas que já estavam no painel (dezembro de 2026)."""
import json
from pathlib import Path

from django.db import migrations

ARQUIVO = Path(__file__).resolve().parent.parent / "fixtures" / "dados_iniciais.json"


def carregar(apps, schema_editor):
    Vaga = apps.get_model("oportunidades", "Vaga")
    Busca = apps.get_model("oportunidades", "Busca")
    dados = json.loads(ARQUIVO.read_text(encoding="utf-8"))
    for item in dados["vagas"]:
        item = dict(item)
        vid = item.pop("id")
        Vaga.objects.get_or_create(id=vid, defaults={"dados": item})
    for b in dados["buscas"]:
        Busca.objects.get_or_create(id=b["id"], defaults={"data": b["data"], "resumo": b["resumo"]})


class Migration(migrations.Migration):
    dependencies = [("oportunidades", "0001_initial")]
    operations = [migrations.RunPython(carregar, migrations.RunPython.noop)]
