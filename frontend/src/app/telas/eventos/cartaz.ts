/* A foto do cartaz entre a câmera e o "Confere": fica só no aparelho (URL local). Só sai se a pessoa tocar
   em "Ler com IA": vai borrada ao backend (/api/eventos/ler-cartaz), é lida e descartada. */
let foto = '';
/** O cartaz de exemplo da demonstração já chega lendo (a banca vê a IA trabalhar sem mais um toque). */
let lerAoAbrir = false;

export const fotoDoCartaz = () => foto;

/** Troca a foto (libera a anterior). Também usada pela câmera da busca do mapa (telas/mapa). */
export function definirFotoDoCartaz(url: string, ler = false) {
  if (foto && foto !== url) URL.revokeObjectURL(foto);
  foto = url;
  lerAoAbrir = ler;
}

/** Se o Confere deve ler sozinho ao abrir (uma vez). */
export function pedirLeituraAoAbrir(): boolean {
  const sim = lerAoAbrir;
  lerAoAbrir = false;
  return sim;
}

/** (11/12) Demonstração: um cartaz desenhado na hora (o mesmo evento que a leitura de exemplo devolve em
    backend/demo.py), para mostrar a IA lendo sem precisar de um cartaz de verdade. É uma imagem (canvas),
    não tela: as cores são as do cartaz impresso. */
export async function cartazDeExemplo(): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 600; c.height = 840;
  const g = c.getContext('2d');
  if (!g) return '';
  g.fillStyle = '#1f3a5f'; g.fillRect(0, 0, 600, 840);
  g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(560, 40, 150, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f2c14e'; g.font = 'bold 30px sans-serif'; g.fillText('SEMANA DE', 48, 170);
  g.fillText('ENGENHARIA DE SOFTWARE', 48, 210);
  g.fillStyle = '#ffffff'; g.font = 'bold 50px sans-serif';
  ['Oficina de', 'testes', 'automatizados'].forEach((t, i) => g.fillText(t, 48, 320 + i * 62));
  const dia = new Date(Date.now() + 4 * 864e5).toLocaleDateString('pt-BR', {day: 'numeric', month: 'long'});
  g.font = '32px sans-serif'; g.fillStyle = '#dbe7f5';
  g.fillText(`${dia}, 14h às 17h`, 48, 560);
  g.fillText('UED, Lab. de Software', 48, 606);
  g.font = '24px sans-serif'; g.fillStyle = '#f2c14e';
  g.fillText('Inscrições: even3.com.br/semana-software-fcte', 48, 760);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
  return blob ? URL.createObjectURL(blob) : '';
}
