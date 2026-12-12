/* Confete curto para comemorar. Com movimento reduzido, não faz nada. */

/** Estouro curto de confete em DOM (CSS .confete em ui.css), para avaliar e chegar ao destino. */
export function estourarConfete(x = innerWidth / 2, y = innerHeight / 2): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cores = ['#F3D27A', '#C0582F', '#2E6390', '#7CCDBD', '#D3827F', '#8063A5'];
  const caixa = document.createElement('div');
  caixa.className = 'confete';
  caixa.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 28; i++) {
    const p = document.createElement('i');
    const ang = Math.random() * Math.PI * 2, forca = 90 + Math.random() * 140;
    p.style.cssText = `left:${x}px;top:${y}px;background:${cores[i % cores.length]};--dx:${Math.cos(ang) * forca}px;--dy:${Math.sin(ang) * forca - 120}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 80}ms`;
    caixa.append(p);
  }
  document.body.append(caixa);
  setTimeout(() => caixa.remove(), 1600);
}
