"""Traces das IAs no MLflow do Grupo 09 (backend/telemetria_ia.py): sem conteúdo e fail-open."""
import asyncio
import json
import sys
import types

import pytest
from pydantic import BaseModel

from backend.ia import IA, IAError
from backend import telemetria_ia
from backend.telemetria_ia import atributos_de_uso

from .conftest import make_settings


class Saida(BaseModel):
    fala: str


class MlflowFalso(types.ModuleType):
    def __init__(self):
        super().__init__('mlflow')
        self.spans, self.experimento = [], None

    def set_tracking_uri(self, uri):
        self.uri = uri

    def set_experiment(self, nome):
        self.experimento = nome

    def update_current_trace(self, tags):
        self.spans[-1]['tags'] = tags

    def start_span(self, name, span_type, attributes):
        registro = {'nome': name, 'tipo': span_type, 'atributos': dict(attributes), 'erro': None}
        self.spans.append(registro)
        falso = self

        class Span:
            def set_attributes(self, valores):
                registro['atributos'].update(valores)

        class Gerenciador:
            def __enter__(self):
                return Span()

            def __exit__(self, tipo, exc, tb):
                registro['erro'] = tipo.__name__ if tipo else None
                return False
        return Gerenciador()


@pytest.fixture
def mlflow_falso(monkeypatch):
    falso = MlflowFalso()
    monkeypatch.setitem(sys.modules, 'mlflow', falso)
    monkeypatch.setattr(telemetria_ia, 'DESLIGAR_EM_TESTES', False)   # desligada em teste por padrão
    for chave in ('MLFLOW_TRACKING_URI', 'DATABRICKS_HOST', 'DATABRICKS_TOKEN'):
        monkeypatch.delenv(chave, raising=False)
    return falso


def ia_com(tmp_path, *respostas, **campos):
    fila = list(respostas)

    def gerar(sistema, texto, imagem, esquema, max_tokens):
        return fila.pop(0)
    return IA(make_settings(tmp_path, **campos), gerar)


def test_trace_sem_conteudo_com_tokens_e_erro(tmp_path, mlflow_falso):
    ia = ia_com(tmp_path, (json.dumps({'fala': 'Aula de Cálculo às 8h na I4'}), {'entrada': 900, 'saida': 40, 'raciocinio': 10, 'total': 950}),
                ('nao e json', 12), mlflow_tracking_uri='databricks', databricks_host='https://exemplo.cloud.databricks.com')
    assert ia.telemetria.ativa(esperar=True)     # no app, liga numa thread sem travar o pedido
    asyncio.run(ia.gerar('fala_do_dia', 'prompt', {'grade': 'Cálculo 1 · I4 · 08:00'}, Saida))
    with pytest.raises(IAError):
        asyncio.run(ia.gerar('moderar', 'prompt', 'comentário com nome', Saida, imagem=b'jpeg'))
    assert mlflow_falso.experimento == '/Shared/coleta-ia'
    ok, falha = mlflow_falso.spans
    assert ok['tags'] == {'origem': 'coleta-fcte', 'modo': 'fala_do_dia'} and ok['tipo'] == 'LLM' and ok['erro'] is None
    assert ok['atributos']['mlflow.chat.tokenUsage'] == {'input_tokens': 900, 'output_tokens': 50, 'total_tokens': 950}
    assert ok['atributos']['mlflow.llm.provider'] == 'gemini' and ok['atributos']['coleta.esquema_ok'] is True
    assert falha['erro'] == 'IAError' and falha['atributos']['coleta.erro'] == 'fora do esquema'
    assert falha['atributos']['coleta.imagem'] is True and falha['tags']['modo'] == 'moderar'
    tudo = json.dumps(mlflow_falso.spans, ensure_ascii=False)
    assert 'Cálculo' not in tudo and 'comentário' not in tudo and 'prompt' not in tudo   # nada do conteúdo
    assert ia.estado()['funcoes']['fala_do_dia']['tokens'] == 950


def test_sem_uri_nao_liga_e_a_ia_segue(tmp_path, mlflow_falso):
    ia = ia_com(tmp_path, (json.dumps({'fala': 'oi'}), 5))
    assert asyncio.run(ia.gerar('fala_do_dia', 'p', {}, Saida)).fala == 'oi'
    assert mlflow_falso.spans == []


def test_mlflow_quebrado_nao_derruba(tmp_path, mlflow_falso, monkeypatch):
    def explode(*a, **k):
        raise RuntimeError('fora do ar')
    monkeypatch.setattr(mlflow_falso, 'set_experiment', explode)
    ia = ia_com(tmp_path, (json.dumps({'fala': 'oi'}), 5), mlflow_tracking_uri='databricks')
    assert not ia.telemetria.ativa(esperar=True)
    assert asyncio.run(ia.gerar('fala_do_dia', 'p', {}, Saida)).fala == 'oi'
    # Servidor HTTP fora do ar: nem chega ao mlflow, e a IA responde na hora.
    fora = ia_com(tmp_path, (json.dumps({'fala': 'oi'}), 5), mlflow_tracking_uri='http://127.0.0.1:9')
    assert not fora.telemetria.ativa(esperar=True) and mlflow_falso.spans == []
    assert asyncio.run(fora.gerar('fala_do_dia', 'p', {}, Saida)).fala == 'oi'


def test_atributos_de_uso_aceita_total_simples():
    assert atributos_de_uso(None) == {'gen_ai.usage.reportado': False}
    assert atributos_de_uso(42) == {'gen_ai.usage.total_tokens': 42}
