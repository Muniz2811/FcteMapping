/* Única porta para o backend: uma função tipada por endpoint. Tela não faz fetch, chama daqui.
   (Começou com as fotos da sala; os outros endpoints entram na fase 2.6 do plano.) */

interface RegistroComFotos {id: string; code: string | null; photo_count: number | null; updated_at?: string; created_at?: string}

/** Endereços das fotos da coleta de uma sala (até 8). Sem rede ou sem foto: lista vazia. */
export async function fotosDaSala(predioNome: string, codigo: string): Promise<string[]> {
  try {
    const r = await fetch(`/api/records/gallery?building=${encodeURIComponent(predioNome)}`, {credentials: 'same-origin', signal: AbortSignal.timeout(6000)});
    if (!r.ok) return [];
    const daSala = (await r.json() as RegistroComFotos[]).filter((x) => (x.code || '').toLowerCase() === codigo.toLowerCase() && (x.photo_count || 0) > 0);
    return daSala.flatMap((x) => Array.from({length: Math.min(6, x.photo_count || 0)},
      (_, i) => `/api/records/${x.id}/photo?index=${i}&v=${encodeURIComponent(x.updated_at || x.created_at || '')}`)).slice(0, 8);
  } catch { return []; }
}
