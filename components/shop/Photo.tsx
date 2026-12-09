import { focusPosition, plainUrl } from "@/lib/imageFocus";

type Props = Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string };

/**
 * Una foto subida por un vendedor, proveedor u organizador. Si la URL trae punto focal
 * (`#focus=x,y`, ver `lib/imageFocus.ts`), el recorte de `object-fit: cover` lo respeta.
 */
export function Photo({ src, style, alt = "", ...rest }: Props) {
  return <img src={plainUrl(src)} alt={alt} style={{ objectPosition: focusPosition(src), ...style }} {...rest} />;
}
