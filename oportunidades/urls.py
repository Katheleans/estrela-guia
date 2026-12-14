from django.urls import path

from . import views

urlpatterns = [
    path("", views.index, name="index"),
    path("api/", views.api_raiz, name="api_raiz"),
    path("api/vagas/", views.vagas, name="api_vagas"),
    path("api/vagas/<str:vid>/", views.vaga, name="api_vaga"),
    path("api/buscas/", views.buscas, name="api_buscas"),
    path("manifest.webmanifest", views.manifest, name="manifest"),
    path("sw.js", views.service_worker, name="service_worker"),
]
