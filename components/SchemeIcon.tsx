import type { CSSProperties } from "react";
import { MONO_ICONS, MONO_MARK, MONO_MARK_B, STICKER_ICONS, type MonoName, type StickerName } from "@/lib/schemeIcons";

// Los mismos íconos que la app (esquema de 2026-12-04, como DoorDash y Skip): la interfaz va en
// un solo color y el color fuerte queda para las categorías y los estados vacíos. Los SVG los
// genera brand/drafts/iconos-esquema/build.py, que escribe el mismo módulo para la app y la web.
// En la app los dibuja shopflow/components/common/SchemeIcon.tsx.

export type { MonoName, StickerName };

const ELEMENT = /<(path|rect|circle|ellipse|line|polyline|polygon)\b([^>]*?)(\/?)>/g;
const B_PAINT = new RegExp(`\\s(fill|stroke)="${MONO_MARK_B}"`, "g");

/** Pinta las piezas claras con un tono sólido. Va en `style` para que acepte `color-mix`. */
function solidLight(svg: string, value: string): string {
  return svg.replace(ELEMENT, (whole, tag: string, attrs: string, close: string) => {
    if (!attrs.includes(MONO_MARK_B)) return whole;
    const props: string[] = [];
    const rest = attrs.replace(B_PAINT, (_m, prop: string) => {
      props.push(`${prop}:${value}`);
      return "";
    });
    return `<${tag}${rest.replace(' opacity="0.4"', "")} style="${props.join(";")}"${close}>`;
  });
}

function toSvg(xml: string, size: number, className?: string, style?: CSSProperties, label?: string) {
  const m = /^<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>$/.exec(xml);
  if (!m) return null;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={m[1]}
      width={size}
      height={size}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      focusable="false"
      className={className}
      style={style}
      dangerouslySetInnerHTML={{ __html: m[2] }}
    />
  );
}

type MonoProps = {
  name: MonoName;
  size?: number;
  /** Por defecto el color del texto (`currentColor`), como los íconos de Lucide. */
  color?: string;
  /**
   * Cómo van las piezas claras (la puerta de la casa, la estrella del boleto):
   * - `"auto"` (por defecto): el color mezclado con blanco. Es para fondos claros, que son casi
   *   todos en la web: con transparencia, una pieza clara encima de una oscura no se vería.
   * - `"alpha"`: el mismo color al 40 %, para fondos de color (el ícono blanco de un botón naranja).
   * - un color: ese tono sólido.
   */
  light?: "auto" | "alpha" | string;
  className?: string;
  style?: CSSProperties;
  /** Solo si el ícono va sin texto al lado y dice algo (como «Cómo llegar»); si no, se oculta a lectores de pantalla. */
  label?: string;
};

/** Ícono de interfaz en un solo color. */
export function MonoIcon({ name, size = 24, color = "currentColor", light = "auto", className, style, label }: MonoProps) {
  let xml: string = MONO_ICONS[name].split(MONO_MARK).join(color);
  if (light === "alpha") xml = xml.split(MONO_MARK_B).join(color);
  else xml = solidLight(xml, light === "auto" ? `color-mix(in srgb, ${color} 40%, #fff)` : light);
  return toSvg(xml, size, className, style, label);
}

/** Ícono de categoría: dos tonos de color con borde crema, para ponerlo sobre una ficha de color. */
export function StickerIcon({ name, size = 48, className, style }: { name: StickerName; size?: number; className?: string; style?: CSSProperties }) {
  return toSvg(STICKER_ICONS[name], size, className, style);
}
