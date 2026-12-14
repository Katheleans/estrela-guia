from django.db import models


class Vaga(models.Model):
    """Uma oportunidade (estágio, bolsa, summer job, congresso ou revista).

    Os campos variáveis (titulo, org, prazo, etapas, fase...) ficam em `dados`,
    no mesmo formato que o painel original usava, para o front-end ler e gravar
    sem conversões.
    """

    id = models.CharField(primary_key=True, max_length=120)
    dados = models.JSONField(default=dict)
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.dados.get("titulo") or self.id

    def como_json(self):
        return {**self.dados, "id": self.id}


class Busca(models.Model):
    """Registro de cada busca semanal (data e resumo)."""

    id = models.CharField(primary_key=True, max_length=40)
    data = models.CharField(max_length=10)
    resumo = models.TextField(blank=True)

    class Meta:
        ordering = ["-data"]
        verbose_name_plural = "buscas"

    def __str__(self):
        return self.data

    def como_json(self):
        return {"id": self.id, "data": self.data, "resumo": self.resumo}
