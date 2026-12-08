# Splat do voo de drone: o que ele mudou no modelo

Fonte: `lablivre_voo-drone-campus_splat-completo_v2.ply` (Lab Livre, Gaussian Splatting do voo de drone sobre o campus). O arquivo não vai no repositório (é grande). Todos os números saem de `scripts/splat_campus.py` e foram conferidos a olho, em ortofotos de 3 a 7 cm/px e em cortes verticais.

```
.venv/bin/python -m scripts.splat_campus --ply <caminho do .ply> --imagens docs/splat --aplicar
.venv/bin/python -m scripts.campus_osm --saida frontend/public/assets/data/campus.geojson --so-splat
.venv/bin/python -m scripts.modelos_exterior --saida <exteriores novo>   # e juntar só os prédios mudados
```

## Georreferência

O splat vem em coordenadas próprias. `config/splat_georef.json` guarda a similaridade 2D (escala 302,89 m por unidade, rotação −51,26°, espelho) ajustada com três pontos de controle: os cantos da UED, da UAC e do LDTEA. O erro fica em torno de 1 a 1,5 m. A escala vertical é a mesma da horizontal e confere com as alturas da UAC, da UED, do RU e do LDTEA.

## Alturas medidas

A altura do telhado é a moda dos pontos de cima menos a moda dos pontos do chão, num anel de 4 a 12 m em volta. A moda resiste às gaussianas soltas, que a média e o mínimo não aguentam.

| Prédio | Mapa (m) | Splat (m) | Observação |
|---|---|---|---|
| UAC | 9,3 | 10,4 | p90 11,1 (platibanda) |
| UED | 9,6 | 10,1 | p90 11,2 |
| RU | 6,7 | 5,5 | cumeeira (p90) 8,0 |
| LDTEA | 16,3 | 14,6 | p90 16,2: o mapa usa o topo |
| Lab. de Fundição | ~2,75 → **3,6** | 3,6 | corrigido |
| Lab. de Soldagem | ~2,75 → **3,1** | 3,2 | corrigido |
| Lab. de Biogás e Hidrogênio | ~2,75 → **3,3** | 3,6 | corrigido |
| Subestação | 3,6 | 4,0 | |
| Lab. de Foguetes | 3,0 | 2,8 | contorno pega só ~30% do telhado (abaixo) |

As alturas corrigidas ficam fixas em `config/exteriores/anexos.json`.

## Prédios que faltavam

Os volumes acima de 2,2 m sem contorno no mapa viraram prédios `splat-*` em `config/predios_splat.json`. Cada um tem o retângulo medido, a altura e uma nota `_splat` que diz como foi conferido. O `campus_osm.py` os junta ao `campus.geojson`, e o `anexos.json` dá o modelo de cada um.

- Cobertura entre os anexos e a Praça dos Contêineres: garagem, 3,1 m
- Contêineres a oeste da praça (S01–S06 do mapa interno): 3,7 m
- Contêineres soltos ao norte, no centro e a leste: 3,6 m e 2,9 m
- Bloco ao sul da praça: laje, 4,9 m
- Anexo estreito junto às oficinas: 3,7 m
- Galpão a leste do LDTEA: telhado de uma água de ~2,5 m (norte) a ~4,5 m (sul), ~10 × 10,6 m. O primeiro contorno, um retângulo girado de 5 × 9 m, pegava só a parte alta. Foi refeito com cortes N-S e L-O.
- Contêineres S7–S9 e S10–S11: 3,5 m e 4,1 m
- Galpão G1: 3,3 m

Os nomes são provisórios: falta confirmar no local.

## Árvores

`copas()` acha as copas como picos de altura sobre o chão nas manchas verdes. Dentro da área coberta pelo voo, a conferência (`conferir_arvores`, chamada pelo `--aplicar` e pelo `campus_chao.py`):

- troca as árvores que tinham sido adivinhadas pela cor do satélite pelas copas medidas, com `altura_m` e `fonte: splat`;
- tira as que não existem;
- mantém os arbustos de até 1,3 m de raio.

A conferência pode rodar de novo: as árvores `fonte: splat` de uma rodada anterior saem antes.

Resultado: 259 copas do splat. O `chao3d.ts` usa a `altura_m` medida no tronco e na copa.

A busca pela cor verde perde as copas brancas floridas. A leste, ao sul da via com carros (tile T13), há uma grade regular de 4 colunas a cada ~6 m por 4 fileiras a cada ~12,6 m, mais 3 soltas. São copas brancas de ~2,4 m, a ~3,5 m de altura, com tronco fino (conferido em corte). Essas 19 entraram a olho em `config/arvores_splat.json`, que o `splat_campus.py` junta às copas medidas.

## Conferido e sem mudança

A passada foi feita em tiles de 70 m a 7 cm/px, splat e modelo lado a lado, mais zooms e cortes onde houve dúvida.

- **Estacionamentos (norte, UED, leste):** as vagas e os carros do modelo batem com o splat.
- **Labs a oeste do LDTEA (fundição, soldagem, biogás):** são prédios separados. O corte no vão entre eles só pega árvore.
- **Disco branco de ~3,5 m ao sul dos labs:** está no nível do chão (corte). Não é caixa d'água nem estrutura.
- **Volume de 9,9 m em −48,04524, −15,99068:** é árvore seca, não prédio.
- **Cerrado ao sul e a oeste (T09, T10, T14, T15, T18–T20):** só vegetação e estradas de terra. Ali o splat é esparso.
- **Transitórios, que não entram no modelo:** carros e a cor de copas floridas (amarelas).

## Pendências

- **`osm-w1509170614`:** o telhado branco no splat fica 2 a 3 m a noroeste do contorno do OSM, e sobre o contorno a altura dá só 1,4 m. É coerente com um contorno deslocado. A estimativa automática de deslocamento (melhor sobreposição) não é confiável para prédios pequenos sob árvores, por isso nada foi movido. Conferir no local.
- **Lab. de Foguetes:** o contorno cobre ~30% de um telhado. Ao lado há uma mancha avermelhada que parece copa de árvore (flamboyant?), não telha.
- **Os retângulos dos `splat-*`** são o retângulo mínimo da mancha: a orientação pode errar alguns graus.

## Imagens

Em `docs/splat/`:

- `ortofoto.jpg`: vista de cima;
- `altura_sobre_chao.jpg`: altura sobre o chão;
- `diferenca_modelo.jpg`: splat menos modelo, em vermelho onde falta volume no modelo e em azul onde sobra;
- `conferencia.jpg`: contornos e copas sobre a ortofoto.
