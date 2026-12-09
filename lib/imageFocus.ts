/**
 * Punto focal de una foto: la parte que tiene que quedar a la vista cuando se recorta.
 * La misma foto se muestra en formas distintas (la tarjeta de la web es 16:9, el avatar
 * es un círculo, el fondo de la app es casi cuadrado y el de la web es 3:1), y recortar
 * siempre al centro le cortaba la cara a una foto de perfil con la persona arriba.
 *
 * El punto va dentro de la misma URL, como fragmento: `…/foto.jpg#focus=50,25` (x e y en
 * % del ancho y del alto). El fragmento nunca sale del navegador ni del teléfono —Storage
 * sirve el mismo archivo y su caché no cambia— y así el punto llega solo a la web, la app
 * y los portales, sin columnas nuevas ni cambios en cada consulta.
 *
 * Se aplica como `object-position: x% y%`, que pone el punto x,y de la foto en el punto
 * x,y del recuadro: el punto queda siempre a la vista, cualquiera sea la forma.
 *
 * Hay una copia idéntica en provider-portal/src/lib, vendor-portal/src/lib, website/lib y
 * shopflow/lib (esta última suma `focusContentPosition`): si cambia el formato, cambiar las cuatro.
 */
export type Focus = { x: number; y: number };

const FOCUS_RE = /#focus=(\d{1,3}),(\d{1,3})$/;

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

export function focusOf(url: string | null | undefined): Focus | null {
  const m = url ? FOCUS_RE.exec(url) : null;
  return m ? { x: clamp(Number(m[1])), y: clamp(Number(m[2])) } : null;
}

/** La URL sin el fragmento: para guardar en otro lado o pasarla a next/image. */
export function plainUrl(url: string): string {
  const i = url.indexOf("#");
  return i === -1 ? url : url.slice(0, i);
}

/** La URL con el punto focal. El centro no lleva fragmento: es lo que ya pasa sin él. */
export function withFocus(url: string, focus: Focus): string {
  const x = clamp(focus.x);
  const y = clamp(focus.y);
  const base = plainUrl(url);
  return x === 50 && y === 50 ? base : `${base}#focus=${x},${y}`;
}

/** Valor para `object-position`, o undefined si la foto no tiene punto focal. */
export function focusPosition(url: string | null | undefined): string | undefined {
  const f = focusOf(url);
  return f ? `${f.x}% ${f.y}%` : undefined;
}
