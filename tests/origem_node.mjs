// Testes das funções de "De onde veio" (frontend/src/campus/origem.ts), chamados por tests/test_origem.py.
import assert from 'node:assert/strict';
import {acharProva, afirmacaoDaFonte, documentosQueConcordam, juntarFontes, linkNoPonto} from '../frontend/src/campus/origem.ts';

const contato = ['Contato da FCTE', 'ADMINISTRAÇÃO', 'Atendimento Presencial:', 'Segunda a sexta-feira', 'Horário: 08h-12h e 14h-18h.', 'Local : prédio UED',
  'BIBLIOTECA', 'Atendimento Presencial:', 'Segunda a Sexta-feira', 'Horário: 07h às 19h', 'Local: Prédio UAC', 'Kathryn – 07h às 13h'].join('\n');
const resposta = 'A biblioteca funciona de segunda a sexta-feira, das 7h às 19h. [1]';
const prova = acharProva(contato, resposta, 'Contato da FCTE');
const marcadas = [...prova.marcadas].map((i) => prova.linhas[i]);
assert.ok(marcadas.includes('Horário: 07h às 19h') && marcadas.includes('BIBLIOTECA'), '7h e 07h são a mesma hora; pega o bloco certo');
assert.ok(!marcadas.includes('Horário: 08h-12h e 14h-18h.'), 'não marca o horário de outro setor');
assert.equal(linkNoPonto('https://fcte.unb.br/contato/', prova), 'https://fcte.unb.br/contato/#:~:text=Hor%C3%A1rio%3A%2007h%20%C3%A0s%2019h');
assert.equal(linkNoPonto('https://x.unb.br/a.pdf', null, 4), 'https://x.unb.br/a.pdf#page=4');
assert.equal(linkNoPonto('https://x.unb.br/a', null), 'https://x.unb.br/a');
assert.equal(linkNoPonto('/#ued/T-004', prova), '/#ued/T-004');
assert.equal(acharProva('Nada a ver com isso', 'preço do almoço R$ 4,50').marcadas.size, 0);

const f = (n, doc, chunk, trecho) => ({n, doc_id: doc, chunk_id: chunk, url: `https://u/${doc}`, trecho});
assert.equal(documentosQueConcordam([f(1, 'A', 'a1'), f(2, 'B', 'b1')], [{texto: 'x', chunk_ids: ['a1', 'b1']}]), 2);
assert.equal(documentosQueConcordam([f(1, 'A', 'a1'), f(2, 'A', 'a2')], [{texto: 'x', chunk_ids: ['a1', 'a2']}]), 1, 'dois trechos do mesmo documento não são concordância');
assert.deepEqual(juntarFontes([f(1, 'F04'), f(2, 'F04'), f(3, 'F05')]).map((x) => x.ns), [[1, 2], [3]]);
assert.equal(afirmacaoDaFonte(f(2, 'A'), '- Grupo I: grátis. [1]\n- Grupo II: R$ 4,50. [2]'), '- Grupo II: R$ 4,50. [2]');
console.log('ok');
