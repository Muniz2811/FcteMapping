"""Traces das IAs do app (backend/ia.py) no MLflow do Grupo 09, o mesmo do RAG.

Cada chamada à IA vira um trace no experimento `coleta-ia` (no Databricks, `/Shared/coleta-ia`),
com tags `origem=coleta-fcte` e `modo=<função>` (moderar, ler_cartaz, onde_estou...). O monitor
semanal do FCTE-Campus (scripts/monitorar_traces.py --traces coleta-ia) separa latência, tokens,
custo e erros por `modo`, e a detecção de drift compara com as semanas anteriores.

Sem conteúdo, sempre: nem o texto enviado, nem a foto, nem a resposta. Elas podem ter dado da
pessoa (grade do dia, comentário, foto de cartaz). O trace guarda só função, modelo, tempo,
tokens, se passou no esquema e o tipo do erro.

Opcional e fail-open, como rag/telemetria.py do FCTE-Campus: sem MLFLOW_TRACKING_URI ou sem o
pacote `mlflow-tracing`, vira no-op; servidor fora do ar não atrasa nem derruba a resposta.
"""
from __future__ import annotations

import logging
import os
import threading
import time
from contextlib import contextmanager
from typing import Any

from .config import Settings

log = logging.getLogger('coleta.telemetria')
_ESPERA_RELIGAR_S = 60.0
# Nos testes não: eles sobem o app de verdade e mandariam traces falsos para o Databricks.
DESLIGAR_EM_TESTES = True


class Telemetria:
    def __init__(self, settings: Settings):
        self.settings = settings
        self._mlflow = None
        self._ultima_tentativa = 0.0
        self._trava = threading.Lock()

    @property
    def configurada(self) -> bool:
        return bool(self.settings.mlflow_tracking_uri.strip())

    def experimento(self) -> str:
        nome = self.settings.ia_mlflow_experimento
        uri = self.settings.mlflow_tracking_uri.strip()
        pasta = self.settings.ia_mlflow_pasta.strip() or ('/Shared' if uri.startswith('databricks') else '')
        return f"{pasta.rstrip('/')}/{nome}" if pasta and not nome.startswith('/') else nome

    def ativa(self, esperar: bool = False) -> bool:
        """Já ligada? Se não, tenta ligar numa thread: a conexão com o MLflow é síncrona e não pode
        travar o loop do servidor. Até ligar, as chamadas seguem sem trace. `esperar` é para testes."""
        if self._mlflow is not None:
            return True
        if not self.configurada or (DESLIGAR_EM_TESTES and 'PYTEST_CURRENT_TEST' in os.environ):
            return False
        agora = time.monotonic()
        if self._trava.locked() or (self._ultima_tentativa and agora - self._ultima_tentativa < _ESPERA_RELIGAR_S):
            return False
        self._ultima_tentativa = agora
        tarefa = threading.Thread(target=self._ligar, name='telemetria-ia', daemon=True)
        tarefa.start()
        if esperar:
            tarefa.join(15)
        return self._mlflow is not None

    def _ligar(self) -> None:
        with self._trava:
            self._conectar()

    def _conectar(self) -> None:
        # O cliente do MLflow lê o destino do ambiente; o .env do app chega pelas Settings.
        destino = {'MLFLOW_TRACKING_URI': self.settings.mlflow_tracking_uri.strip(),
                   'DATABRICKS_HOST': self.settings.databricks_host.strip(),
                   'DATABRICKS_TOKEN': self.settings.databricks_token.get_secret_value().strip()}
        for chave, valor in destino.items():
            if valor and not os.environ.get(chave):
                os.environ[chave] = valor
        os.environ.setdefault('MLFLOW_ENABLE_ASYNC_TRACE_LOGGING', 'true')
        os.environ.setdefault('MLFLOW_ASYNC_TRACE_LOGGING_MAX_QUEUE_SIZE', '500')
        os.environ.setdefault('MLFLOW_HTTP_REQUEST_MAX_RETRIES', '1')
        os.environ.setdefault('MLFLOW_HTTP_REQUEST_TIMEOUT', '5')
        uri = destino['MLFLOW_TRACKING_URI']
        if uri.startswith(('http://', 'https://')) and not _servidor_responde(uri):
            log.warning('Telemetria das IAs desligada por enquanto: %s não respondeu.', uri)
            return
        try:
            import mlflow
        except ImportError:
            log.info('Telemetria das IAs desligada: pacote mlflow-tracing ausente.')
            return
        try:
            mlflow.set_tracking_uri(destino['MLFLOW_TRACKING_URI'])
            mlflow.set_experiment(self.experimento())
        except Exception as erro:  # servidor fora do ar, permissão, URI inválida
            log.warning('Telemetria das IAs desligada por enquanto (%s); tento de novo em %ss.',
                        type(erro).__name__, int(_ESPERA_RELIGAR_S))
            return
        self._mlflow = mlflow
        log.info('Telemetria das IAs ligada: experimento %s (sem conteúdo).', self.experimento())

    @contextmanager
    def chamada(self, funcao: str, modelo: str, *, com_imagem: bool):
        """Span de uma chamada à IA. Exceção que atravessa o bloco marca o trace como ERROR."""
        if not self.ativa():
            yield _Span()
            return
        attrs = {'gen_ai.system': 'gemini', 'gen_ai.request.model': modelo, 'gen_ai.operation.name': 'generate_content',
                 'mlflow.llm.model': modelo, 'mlflow.llm.provider': 'gemini', 'coleta.funcao': funcao,
                 'coleta.imagem': com_imagem}
        try:
            gerenciador = self._mlflow.start_span(name=f'ia.{funcao}', span_type='LLM', attributes=attrs)
            real = gerenciador.__enter__()
            self._mlflow.update_current_trace(tags={'origem': 'coleta-fcte', 'modo': funcao})
        except Exception as erro:
            log.debug('Telemetria: span não abriu (%s)', type(erro).__name__)
            yield _Span()
            return
        try:
            yield _Span(real)
        except BaseException as exc:
            try:
                gerenciador.__exit__(type(exc), exc, exc.__traceback__)
            except Exception:
                pass
            raise
        else:
            try:
                gerenciador.__exit__(None, None, None)
            except Exception as erro:
                log.debug('Telemetria: span não fechou (%s)', type(erro).__name__)


def _servidor_responde(uri: str) -> bool:
    try:
        import httpx
        return httpx.get(uri.rstrip('/') + '/health', timeout=1.0).is_success
    except Exception:
        return False


class _Span:
    """Fachada que nunca lança: falha de telemetria não muda a resposta."""

    def __init__(self, real=None):
        self._real = real

    def atributos(self, valores: dict[str, Any]):
        if self._real is None:
            return
        try:
            self._real.set_attributes({k: v for k, v in valores.items() if v is not None})
        except Exception as erro:
            log.debug('Telemetria: atributos falharam (%s)', type(erro).__name__)


def atributos_de_uso(tokens: dict | int | None) -> dict[str, Any]:
    """Tokens do Gemini -> atributos GenAI e o formato que o MLflow soma por trace (e usa no custo).
    O Gemini cobra o raciocínio como saída: entra em output_tokens, senão o custo sai subestimado."""
    if not isinstance(tokens, dict):
        return {'gen_ai.usage.total_tokens': tokens} if tokens else {'gen_ai.usage.reportado': False}
    entrada, saida, raciocinio = tokens.get('entrada') or 0, tokens.get('saida') or 0, tokens.get('raciocinio') or 0
    total = tokens.get('total') or entrada + saida + raciocinio
    return {'gen_ai.usage.input_tokens': entrada, 'gen_ai.usage.output_tokens': saida,
            'gen_ai.usage.reasoning_tokens': raciocinio, 'gen_ai.usage.total_tokens': total,
            'mlflow.chat.tokenUsage': {'input_tokens': entrada, 'output_tokens': saida + raciocinio, 'total_tokens': total}}
