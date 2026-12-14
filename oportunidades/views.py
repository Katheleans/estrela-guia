import json
import re

from django.conf import settings

from django.contrib.auth.decorators import login_required
from django.http import HttpResponse, JsonResponse
from django.shortcuts import render
from django.templatetags.static import static
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods

from .models import Busca, Vaga

# Campos que o painel pode alterar numa vaga existente.
CAMPOS_EDITAVEIS = {"inscrita", "inscritaEm", "fase", "etapas", "descartada", "descartadaEm"}
# Campos aceitos ao adicionar uma vaga à mão.
CAMPOS_NOVA = {
    "titulo", "org", "tipo", "link", "prazo", "prazoTexto", "remuneracao", "local", "modalidade",
    "horario", "periodo", "porque", "encaixe", "aderencia", "competencias", "requisitos", "fonte",
    "origem", "semana", "status", "inscrita",
}


def _nao_autenticada():
    return JsonResponse({"erro": "Entre na sua conta para ver e salvar as vagas."}, status=401)


def _ler_json(request):
    try:
        corpo = json.loads(request.body or b"{}")
    except (ValueError, UnicodeDecodeError):
        return None
    return corpo if isinstance(corpo, dict) else None


@login_required
@ensure_csrf_cookie
def index(request):
    regiao = settings.ESTRELA_REGIAO
    texto = " e ".join([", ".join(regiao[:-1]), regiao[-1]]) if len(regiao) > 1 else "".join(regiao)
    cidades = [re.sub(r"\s*\(.*?\)\s*", "", c).strip() for c in regiao]
    return render(request, "oportunidades/index.html", {
        "regiao_texto": texto,
        "regiao_exemplo": regiao[0] if regiao else "",
        "regiao_cidades": cidades,
    })


def api_raiz(request):
    return JsonResponse({"vagas": "vagas/", "buscas": "buscas/"})


@require_http_methods(["GET", "POST"])
def vagas(request):
    if not request.user.is_authenticated:
        return _nao_autenticada()
    if request.method == "GET":
        return JsonResponse({"vagas": [v.como_json() for v in Vaga.objects.all()]})

    corpo = _ler_json(request)
    if corpo is None:
        return JsonResponse({"erro": "JSON inválido"}, status=400)
    vid = str(corpo.get("id") or "").strip()[:120]
    if not vid:
        return JsonResponse({"erro": "Falta o id"}, status=400)
    if Vaga.objects.filter(pk=vid).exists():
        return JsonResponse({"erro": "Essa vaga já está na lista."}, status=409)
    dados = {k: v for k, v in corpo.items() if k in CAMPOS_NOVA}
    vaga = Vaga.objects.create(id=vid, dados=dados)
    return JsonResponse(vaga.como_json(), status=201)


@require_http_methods(["GET", "PATCH"])
def vaga(request, vid):
    if not request.user.is_authenticated:
        return _nao_autenticada()
    try:
        obj = Vaga.objects.get(pk=vid)
    except Vaga.DoesNotExist:
        return JsonResponse({"erro": "Vaga não encontrada"}, status=404)
    if request.method == "GET":
        return JsonResponse(obj.como_json())

    patch = _ler_json(request)
    if patch is None:
        return JsonResponse({"erro": "JSON inválido"}, status=400)
    obj.dados.update({k: v for k, v in patch.items() if k in CAMPOS_EDITAVEIS})
    obj.save(update_fields=["dados", "atualizado_em"])
    return JsonResponse(obj.como_json())


@require_http_methods(["GET"])
def buscas(request):
    if not request.user.is_authenticated:
        return _nao_autenticada()
    return JsonResponse({"buscas": [b.como_json() for b in Busca.objects.all()]})


def manifest(request):
    icone = request.build_absolute_uri(static("oportunidades/img/icone-app.svg"))
    dados = {
        "name": "Estrela-Guia",
        "short_name": "Estrela-Guia",
        "description": "Estágios, bolsas, summer jobs, congressos e revistas escolhidos pelo seu perfil.",
        "lang": "pt-BR",
        "start_url": "/",
        "scope": "/",
        "display": "standalone",
        "background_color": "#f4effc",
        "theme_color": "#2e1650",
        "icons": [{"src": icone, "sizes": "any", "type": "image/svg+xml", "purpose": "any"}],
    }
    return JsonResponse(dados, content_type="application/manifest+json")


SERVICE_WORKER = """
// Service worker mínimo: permite instalar o Estrela-Guia como app.
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
"""


def service_worker(request):
    resp = HttpResponse(SERVICE_WORKER, content_type="application/javascript")
    resp["Service-Worker-Allowed"] = "/"
    resp["Cache-Control"] = "no-cache"
    return resp
