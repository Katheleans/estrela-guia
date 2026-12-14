from django.contrib import admin

from .models import Busca, Vaga


@admin.register(Vaga)
class VagaAdmin(admin.ModelAdmin):
    list_display = ("id", "titulo", "tipo", "prazo", "inscrita", "atualizado_em")
    search_fields = ("id", "dados")

    @admin.display(description="Vaga")
    def titulo(self, obj):
        return obj.dados.get("titulo", "")

    @admin.display(description="Tipo")
    def tipo(self, obj):
        return obj.dados.get("tipo", "")

    @admin.display(description="Prazo")
    def prazo(self, obj):
        return obj.dados.get("prazo") or obj.dados.get("prazoTexto", "")

    @admin.display(description="Inscrita", boolean=True)
    def inscrita(self, obj):
        return bool(obj.dados.get("inscrita"))


@admin.register(Busca)
class BuscaAdmin(admin.ModelAdmin):
    list_display = ("data", "resumo")
