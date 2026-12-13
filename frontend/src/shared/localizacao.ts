/* A permissão de localização do navegador, sem pedir nada: "concedida" já dá para ler o GPS calado;
   "perguntar" mostra o pedido do navegador quando o app ler; "negada" só a pessoa desbloqueia nas
   configurações do site; "sem" é aparelho sem GPS; "desconhecida", navegador sem a API de permissões
   (só lendo para saber). */
export type PermissaoDeLocalizacao = 'concedida' | 'perguntar' | 'negada' | 'sem' | 'desconhecida';

export async function permissaoDaLocalizacao(): Promise<PermissaoDeLocalizacao> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return 'sem';
  try {
    const perm = await navigator.permissions?.query({name: 'geolocation' as PermissionName});
    if (!perm) return 'desconhecida';
    return perm.state === 'granted' ? 'concedida' : perm.state === 'denied' ? 'negada' : 'perguntar';
  } catch { return 'desconhecida'; }
}
