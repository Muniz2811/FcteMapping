/* Mapinha desenhado nas cores da interface (tokens), com o radar do passo "Onde você está?" por cima.
   Ilustração genérica de bairro: quadras, ruas, praça com árvores, lago e um caminho até você. */
import './mapinha.css';

function Desenho() {
  const quadras: [number, number, number, number][] = [
    [8, 8, 92, 70], [116, 8, 88, 70], [220, 8, 132, 52],
    [8, 94, 92, 92], [220, 76, 60, 110], [296, 76, 56, 110],
    [8, 202, 60, 150], [84, 202, 120, 66], [220, 202, 132, 66],
    [84, 284, 120, 68], [220, 284, 132, 68],
  ];
  const predios: [number, number, number, number][] = [
    [18, 18, 30, 22], [56, 18, 34, 34], [126, 18, 40, 24], [174, 18, 22, 46], [232, 18, 44, 30], [286, 18, 54, 26],
    [18, 104, 36, 28], [230, 86, 40, 36], [306, 86, 36, 52], [306, 146, 36, 30], [230, 140, 40, 36],
    [18, 212, 40, 40], [18, 262, 40, 34], [94, 212, 44, 30], [148, 212, 46, 46], [232, 212, 52, 44], [296, 212, 46, 26],
    [94, 294, 34, 48], [138, 294, 56, 26], [232, 294, 40, 48], [282, 294, 60, 36],
  ];
  const arvores: [number, number, number][] = [[132, 112, 9], [150, 128, 7], [190, 110, 8], [128, 168, 8], [196, 172, 9], [176, 150, 6]];
  return (
    <svg className="mapinha" viewBox="0 0 360 360" preserveAspectRatio="xMidYMid slice">
      <rect className="mapinha-rua" width="360" height="360" />
      {quadras.map(([x, y, w, h], i) => <rect key={`q${i}`} className="mapinha-quadra" x={x} y={y} width={w} height={h} rx="10" />)}
      <rect className="mapinha-praca" x="116" y="94" width="88" height="92" rx="14" />
      <path className="mapinha-lago" d="M20 120c14-12 46-10 56 4 10 16 2 38-16 46-18 8-42 0-46-16-3-12-2-26 6-34z" />
      {predios.map(([x, y, w, h], i) => <rect key={`p${i}`} className="mapinha-predio" x={x} y={y} width={w} height={h} rx="5" />)}
      <path className="mapinha-trilha" d="M126 140c20-14 50-14 68 0" />
      {arvores.map(([x, y, r], i) => <circle key={`a${i}`} className="mapinha-arvore" cx={x} cy={y} r={r} />)}
      <path className="mapinha-avenida" d="M-10 194C80 186 140 196 212 192S320 180 370 186" />
      <path className="mapinha-caminho" d="M180 180C200 230 250 238 268 276" />
      <g className="mapinha-marca mapinha-marca--ru" transform="translate(268 276)"><circle r="9" /><circle className="mapinha-miolo" r="3.5" /></g>
      <g className="mapinha-marca mapinha-marca--eventos" transform="translate(70 230)"><circle r="7" /><circle className="mapinha-miolo" r="2.8" /></g>
      <g className="mapinha-marca mapinha-marca--perfil" transform="translate(300 40)"><circle r="7" /><circle className="mapinha-miolo" r="2.8" /></g>
    </svg>
  );
}

export function MapaDesenhado() {
  return <div className="mapinha-quadro" aria-hidden="true"><Desenho /><div className="radar"><i /><i /><i /><b /></div></div>;
}
