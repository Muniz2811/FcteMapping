"""Importação do SIGAA com matrícula e senha: CAS e SIGAA simulados (fixtures adaptadas do
Followw, MIT). Nenhum teste usa senha real. A senha marcadora não pode aparecer em log, resposta
nem 422, e nada pode ser gravado."""
import logging
from urllib.parse import parse_qs

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from backend.main import create_app
from backend.sigaa import leitura as L
from backend.sigaa.cliente import SigaaIndisponivel, montar_login
from tests.conftest import make_settings

SENHA = 'SENHA-MARCADORA-123'
MATRICULA = '231000000'

LOGIN_FORM = """<html><body><form action="/sso-server/login;jsessionid=ABC?service=x" method="post">
  <input type="text" name="username" /><input type="password" name="password" />
  <input type="hidden" name="lt" value="LT-1" /><input type="submit" name="submit" value="Entrar" />
</form></body></html>"""
REJEITADO = LOGIN_FORM.replace('method="post">', 'method="post"><p id="errors">Credenciais inválidas.</p>')

PORTAL = """<html><body>
<div id="perfil-docente"><div class="info-docente"><span class="nome">FULANA DE TAL</span></div>
<table><tr><td>Matrícula:</td><td>231000000</td></tr>
<tr><td>Curso:</td><td>ENGENHARIA DE SOFTWARE/FCTE - Bacharelado - D</td></tr>
<tr><td>Entrada:</td><td>2023.1</td></tr><tr><td>IRA:</td><td>4.1234</td></tr></table>
<div class="progress"><div class="progress-bar">72% Integralizado</div></div></div>
<form id="menu:form_menu_discente" name="menu:form_menu_discente" action="/sigaa/portais/discente/discente.jsf">
  <input type="hidden" name="menu:form_menu_discente" value="menu:form_menu_discente"/>
  <input type="hidden" name="jscook_action" value=""/>
  <input type="hidden" name="javax.faces.ViewState" value="j_id9"/></form>
<table>
  <tr><td colspan="5">2026.2</td></tr>
  <tr class="odd"><td class="descricao">
      <form id="form_acessarTurmaVirtual" name="form_acessarTurmaVirtual">
        <a href="#" onclick="jsfcljs(x,{'frontEndIdTurma':'AAA'},'');">ESTRUTURAS DE DADOS 1</a></form></td>
    <td class="info">FCTE - I1</td>
    <td class="info"><center>35M12 (10/08/2026 - 14/12/2026)
      <span><div class="popUp">Terça-feira 08:00 às 09:50</div></span></center></td><td></td></tr>
  <tr><td colspan="5" id="linha_1617644" style="display: none;"></td></tr>
  <tr class="odd"><td class="descricao">
      <form id="form_acessarTurmaVirtual2" name="form_acessarTurmaVirtual2">
        <a href="#" onclick="jsfcljs(x,{'frontEndIdTurma':'BBB'},'');">CÁLCULO 2</a></form></td>
    <td class="info">FCTE - S9</td><td class="info">246T23</td><td></td></tr>
</table></body></html>"""

TURMAS = """<html><body><form id="form" name="form" action="/sigaa/portais/discente/turmas.jsf">
<input type="hidden" name="javax.faces.ViewState" value="j_id3"/>
<table class="listagem">
  <tr><td class="periodo">2026.2</td></tr>
  <tr><td>FGA0146 - ESTRUTURAS DE DADOS 1</td><td>01</td><td>60h</td><td>35M12 (10/08/2026 - 14/12/2026)</td>
    <td><a href="#" title="Acessar Turma Virtual" onclick="jsfcljs(x,{'form:acessar':'form:acessar','frontEndIdTurma':'AAA'},'');">x</a></td></tr>
  <tr><td>MAT0026 - CÁLCULO 2</td><td>03</td><td>90h</td><td>246T23</td>
    <td><a href="#" title="Acessar Turma Virtual" onclick="jsfcljs(x,{'frontEndIdTurma':'BBB'},'');">x</a></td></tr>
  <tr><td class="periodo">2025.2</td></tr>
  <tr><td>FGA0158 - ORIENTAÇÃO A OBJETOS</td><td>02</td><td>60h</td><td>24T23</td>
    <td><a href="#" title="Acessar Turma Virtual" onclick="jsfcljs(x,{'frontEndIdTurma':'CCC'},'');">x</a></td></tr>
</table></form></body></html>"""

VIRTUAL = """<html><body><script>var nomeTurma = "<div>Turma: {codigo} - X (2026.2 - T01)</div>";</script>
<form id="formMenu" name="formMenu" action="/sigaa/ava/index.jsf">
<input type="hidden" name="javax.faces.ViewState" value="j_id5"/>
<a href="#" onclick="jsfcljs(x,{{'formMenu:freq':'formMenu:freq'}},'');">Frequência</a></form></body></html>"""

FREQUENCIA = """<html><body><script>var nomeTurma = "<div>Turma: {codigo} - X (2026.2 - T01)</div>";</script>
<div id="conteudo"><table class="listing">
<tr><td>12/08/2026</td><td>Presente</td></tr>
<tr><td>14/08/2026</td><td>2 Faltas</td></tr>
<tr><td>19/08/2026</td><td>Não Registrada</td></tr>
</table><div class="botoes-show"><b>Presenças Registradas:</b> 1</div></div></body></html>"""


def pdf_historico(linhas):
    """PDF mínimo com uma linha de texto por item (como no teste de histórico do Followw)."""
    from io import BytesIO
    from pypdf import PdfWriter
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
    writer = PdfWriter()
    page = writer.add_blank_page(width=750, height=842)
    page[NameObject('/Resources')] = DictionaryObject({NameObject('/Font'): DictionaryObject({NameObject('/F1'): DictionaryObject({
        NameObject('/Type'): NameObject('/Font'), NameObject('/Subtype'): NameObject('/Type1'),
        NameObject('/BaseFont'): NameObject('/Helvetica'), NameObject('/Encoding'): NameObject('/WinAnsiEncoding')})})})
    conteudo = DecodedStreamObject()
    conteudo.set_data(('BT /F1 10 Tf 35 800 Td 16 TL\n' + '\n'.join(f"<{l.encode('cp1252').hex()}> Tj T*" for l in linhas) + '\nET').encode('ascii'))
    page.replace_contents(conteudo)
    saida = BytesIO()
    writer.write(saida)
    return saida.getvalue()


HISTORICO = pdf_historico([
    'Matrícula: 231000000', 'Componentes Curriculares Cursados/Cursando',
    '2023.1 * MAT0025 CÁLCULO 1 90 01 80,0 MM APR',
    '2023.2 FGA0158 ORIENTAÇÃO A OBJETOS 60 02 70,0 MS REP',
    '2024.1 FGA0158 ORIENTAÇÃO A OBJETOS 60 01 90,0 SS APR',
    '-- # FGA0001 ALGUMA COISA 60 -- -- -- CUMP',
    '2026.2 FGA0146 ESTRUTURAS DE DADOS 1 60 01 -- -- MATR',
])


class FakeUnB:
    """CAS + SIGAA de mentira: valida a senha, emite JSESSIONID, exige o cookie depois."""

    def __init__(self, senha=SENHA, form=LOGIN_FORM):
        self.senha, self.form = senha, form
        self.logado = False
        self.saiu = False
        self.turma = None
        self.pedidos: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.pedidos.append(request)
        host, caminho = request.url.host, request.url.path.partition(';')[0]
        if host == 'autenticacao.unb.br':
            if request.method == 'GET':
                return httpx.Response(200, text=self.form)
            dados = {k: v[0] for k, v in parse_qs(request.content.decode()).items()}
            if dados.get('password') != self.senha:
                return httpx.Response(200, text=REJEITADO)
            return httpx.Response(302, headers={'location': 'https://sig.unb.br/sigaa/login/cas?ticket=ST-1'})
        if host == 'sig.unb.br' and caminho == '/sigaa/login/cas':
            return httpx.Response(302, headers={'location': 'https://sigaa.unb.br/sigaa/login/cas?ticket=ST-1'})
        if caminho == '/sigaa/login/cas':
            self.logado = True
            return httpx.Response(302, headers={'location': L.PORTAL, 'set-cookie': 'JSESSIONID=TOK; Path=/'})
        if caminho == '/sigaa/logar.do':
            self.saiu, self.logado = True, False
            return httpx.Response(200, text='saiu')
        if 'JSESSIONID=TOK' not in request.headers.get('cookie', '') or not self.logado:
            return httpx.Response(302, headers={'location': 'https://sigaa.unb.br/sigaa/verTelaLogin.do'})
        if caminho == L.PORTAL and request.method == 'POST':
            return httpx.Response(200, content=HISTORICO, headers={'content-type': 'application/pdf'})
        if caminho == L.PORTAL:
            return httpx.Response(200, text=PORTAL)
        if caminho == L.TURMAS and request.method == 'POST':
            corpo = parse_qs(request.content.decode())
            self.turma = {'AAA': 'FGA0146', 'BBB': 'MAT0026'}[corpo['frontEndIdTurma'][0]]
            return httpx.Response(200, text='ok')
        if caminho == L.TURMAS:
            return httpx.Response(200, text=TURMAS)
        if caminho == L.TURMA_VIRTUAL and request.method == 'GET':
            return httpx.Response(200, text=VIRTUAL.format(codigo=self.turma))
        if caminho == L.TURMA_VIRTUAL:
            return httpx.Response(200, text=FREQUENCIA.format(codigo=self.turma))
        return httpx.Response(404)


def turnstile_ok(request):
    corpo = parse_qs(request.content.decode())
    return httpx.Response(200, json={'success': corpo.get('response') == ['ok']})


@pytest.fixture
def criar(tmp_path):
    def _criar(unb=None, **campos):
        unb = unb or FakeUnB()
        campos.setdefault('sigaa_importacao', True)
        app = create_app(make_settings(tmp_path, **campos), sigaa_transport=httpx.MockTransport(unb),
                         chat_transport=httpx.MockTransport(turnstile_ok))
        return TestClient(app), unb
    return _criar


def pedido(**campos):
    return {'matricula': MATRICULA, 'senha': SENHA, 'consentimento': True} | campos


def test_importa_grade_curso_fluxo_e_faltas_e_sai_do_sigaa(criar, caplog, tmp_path):
    caplog.set_level(logging.DEBUG)
    antes = sorted(p.name for p in tmp_path.rglob('*'))
    c, unb = criar()
    with c:
        r = c.post('/api/sigaa/importar', json=pedido(faltas=True))
    assert r.status_code == 200, r.text
    assert r.headers['cache-control'] == 'no-store'
    d = r.json()
    assert d['perfil'] == {'curso': 'ENGENHARIA DE SOFTWARE', 'semestre': 8, 'integralizacao': 72, 'formado': False}
    assert d['fluxo'] == {'aprovadas': ['FGA0001', 'FGA0158', 'MAT0025'], 'cursando': ['FGA0146']}
    g = d['grade']
    assert g['semestre'] == '2026.2' and g['origem'] == 'sigaa'
    ed, calc = g['turmas']
    assert (ed['codigoComponente'], ed['turma'], ed['locaisDeclarados'][0]['codigo']) == ('FGA0146', '01', 'I1')
    assert ed['encontros'] == [{'dia': 'ter', 'inicio': '08:00', 'fim': '09:50'}, {'dia': 'qui', 'inicio': '08:00', 'fim': '09:50'}]
    assert calc['encontros'][0] == {'dia': 'seg', 'inicio': '14:00', 'fim': '15:50'}
    assert ed['frequencia'] == {'faltas': ['2026-08-14'], 'presencas': ['2026-08-12'], 'horasFalta': 2}
    texto = r.text
    for proibido in (SENHA, MATRICULA, 'FULANA', '4.1234'):
        assert proibido not in texto                       # nem senha, nem nome, matrícula ou IRA
    assert SENHA not in caplog.text and MATRICULA not in caplog.text
    assert unb.saiu and not unb.logado                     # logout no SIGAA
    # a senha só foi para o CAS, e uma vez
    com_senha = [p for p in unb.pedidos if SENHA.encode() in p.content]
    assert [p.url.host for p in com_senha] == ['autenticacao.unb.br']
    assert sorted(p.name for p in tmp_path.rglob('*')) == antes   # nada gravado


def test_senha_errada_e_erros_nao_ecoam_a_senha(criar, caplog):
    caplog.set_level(logging.DEBUG)
    c, unb = criar(FakeUnB(senha='outra-senha'))
    with c:
        r = c.post('/api/sigaa/importar', json=pedido())
        assert r.status_code == 401 and r.json()['detail'] == 'Matrícula ou senha inválida.'
        invalido = c.post('/api/sigaa/importar', json=pedido(matricula='123', senha=SENHA, extra='x'))
        assert invalido.status_code == 422
        sem_aceite = c.post('/api/sigaa/importar', json=pedido(consentimento=False))
        assert sem_aceite.status_code == 422
    for resposta in (r, invalido, sem_aceite):
        assert SENHA not in resposta.text
    assert SENHA not in caplog.text


def test_nao_envia_a_senha_se_o_form_apontar_para_fora():
    fora = LOGIN_FORM.replace('/sso-server/login;jsessionid=ABC?service=x', 'https://evil.example/roubar')
    with pytest.raises(SigaaIndisponivel):
        montar_login(fora, 'https://autenticacao.unb.br/sso-server/login', MATRICULA, SecretStr(SENHA))


def test_redirecionamento_para_fora_da_unb_e_barrado(criar):
    class Desvio(FakeUnB):
        def __call__(self, request):
            if request.url.host == 'sig.unb.br':
                self.pedidos.append(request)
                return httpx.Response(302, headers={'location': 'https://evil.example/x'})
            return super().__call__(request)
    c, unb = criar(Desvio())
    with c:
        r = c.post('/api/sigaa/importar', json=pedido())
    assert r.status_code == 503
    assert all(p.url.host != 'evil.example' for p in unb.pedidos)


def test_desligado_por_padrao(criar):
    c, _ = criar(sigaa_importacao=False)
    with c:
        assert c.get('/api/sigaa/importacao').json() == {'ativo': False, 'turnstile': None, 'conectado': False}
        assert c.post('/api/sigaa/importar', json=pedido()).status_code == 404


def test_turnstile_bloqueia_antes_do_cas(criar):
    c, unb = criar(turnstile_site_key='0x4AAA', turnstile_secret_key='segredo')
    with c:
        assert c.post('/api/sigaa/importar', json=pedido(turnstile='errado')).status_code == 400
        assert not unb.pedidos                              # o CAS nem foi chamado
        assert c.post('/api/sigaa/importar', json=pedido(turnstile='ok')).status_code == 200
        assert 'challenges.cloudflare.com' in c.get('/api/sigaa/importacao').headers['content-security-policy']


def test_limite_por_matricula(criar):
    c, _ = criar(FakeUnB(senha='outra'), sigaa_limite_ip=100)
    with c:
        codigos = [c.post('/api/sigaa/importar', json=pedido()).status_code for _ in range(11)]
    assert codigos[:10] == [401] * 10 and codigos[10] == 429


def test_limite_por_ip(criar):
    c, _ = criar(FakeUnB(senha='outra'), sigaa_limite_ip=3)
    with c:
        codigos = [c.post('/api/sigaa/importar', json=pedido(matricula=f'23100000{i}')).status_code for i in range(4)]
    assert codigos == [401, 401, 401, 429]


def test_manter_conectado_guarda_cifrado_no_cookie_e_atualiza(criar, caplog):
    caplog.set_level(logging.DEBUG)
    c, unb = criar(sigaa_cookie_secret='x' * 40)
    with c:
        assert c.get('/api/sigaa/importacao').json()['conectado'] is False
        r = c.post('/api/sigaa/importar', json=pedido(lembrar=True))
        assert r.status_code == 200 and r.json()['conectado'] is True
        cabecalho = r.headers['set-cookie']
        assert 'HttpOnly' in cabecalho and 'Path=/api/sigaa' in cabecalho and 'samesite=lax' in cabecalho.lower()
        assert 'max-age' not in cabecalho.lower() and 'expires' not in cabecalho.lower()   # cookie de sessão
        token = c.cookies.get('coleta_sigaa')
        assert token and SENHA not in token and MATRICULA not in token     # cifrado
        assert c.get('/api/sigaa/importacao').json()['conectado'] is True
        unb.pedidos.clear()
        r2 = c.post('/api/sigaa/atualizar')                                 # sem digitar a senha
        assert r2.status_code == 200 and r2.json()['grade']['turmas'][0]['frequencia']['faltas'] == ['2026-08-14']
        assert any(SENHA.encode() in p.content for p in unb.pedidos)        # usou a senha do cookie no CAS
        assert SENHA not in r2.text and SENHA not in caplog.text
        assert c.post('/api/sigaa/sair').status_code == 204
        assert c.get('/api/sigaa/importacao').json()['conectado'] is False
        assert c.post('/api/sigaa/atualizar').status_code == 401


def test_cookie_adulterado_vencido_ou_de_outra_chave_nao_abre():
    from backend.sigaa.cofre import Cofre, VALIDADE_S
    cofre = Cofre('a' * 40)
    token = cofre.fechar(MATRICULA, SecretStr(SENHA), agora=1000)
    m, s = cofre.abrir(token, agora=1001)
    assert (m, s.get_secret_value()) == (MATRICULA, SENHA)
    assert cofre.abrir(token, agora=1000 + VALIDADE_S + 1) is None           # venceu
    assert Cofre('b' * 40).abrir(token, agora=1001) is None                   # outra chave
    partes = token.split('.')
    partes[3] = partes[3][:-2] + ('AA' if partes[3][-2:] != 'AA' else 'BB')
    assert cofre.abrir('.'.join(partes), agora=1001) is None                  # adulterado


def test_senha_trocada_apaga_o_cookie(criar):
    unb = FakeUnB()
    c, _ = criar(unb, sigaa_cookie_secret='y' * 40)
    with c:
        assert c.post('/api/sigaa/importar', json=pedido(lembrar=True)).status_code == 200
        unb.senha = 'senha-nova'
        r = c.post('/api/sigaa/atualizar')
        assert r.status_code == 401 and 'coleta_sigaa=""' in r.headers.get('set-cookie', '')


def test_sem_lembrar_nao_cria_cookie(criar):
    c, _ = criar()
    with c:
        r = c.post('/api/sigaa/importar', json=pedido())
        assert r.status_code == 200 and not c.cookies.get('coleta_sigaa')


def test_formado_nao_tem_semestre():
    html = PORTAL.replace('72% Integralizado', '100% Integralizado')
    assert L.perfil(html)['formado'] is True
    status = PORTAL.replace('<tr><td>Entrada:</td>', '<tr><td>Status:</td><td>FORMADO</td></tr><tr><td>Entrada:</td>')
    assert L.perfil(status)['formado'] is True and L.perfil(PORTAL)['formado'] is False


def test_semestre_sem_turma_usa_a_data():
    from datetime import date
    assert L.periodo_de_hoje(date(2026, 3, 1)) == '2026.1' and L.periodo_de_hoje(date(2026, 9, 1)) == '2026.2'
    assert L.semestre_do_curso('2023.1', L.periodo_de_hoje(date(2026, 9, 1))) == 8


def test_service_worker_nao_guarda_sigaa():
    from pathlib import Path
    sw = (Path(__file__).resolve().parents[1] / 'frontend' / 'src' / 'sw.ts').read_text(encoding='utf-8')
    linha = next(l for l in sw.splitlines() if l.startswith('const DATA_PATHS'))
    assert '/api/sigaa' not in linha
