"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/components/cart/CartProvider";

/**
 * Vacía el carrito una sola vez por pedido, al llegar a su página desde el
 * checkout. No se hace antes de pagar: si el cobro falla, el carrito sigue ahí.
 * La marca en sessionStorage evita que recargar la página (o volver a ella más
 * tarde) borre un carrito nuevo.
 */
export function ClearCart({ orderId }: { orderId: string }) {
  const { ready, clear } = useCart();
  const done = useRef(false);

  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    const key = `bohi_order_cleared_${orderId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Sin almacenamiento se vacía igual: es lo que pasa justo después de pedir.
    }
    clear();
  }, [ready, clear, orderId]);

  return null;
}
