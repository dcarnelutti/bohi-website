"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  addLine,
  cartStoreId,
  countItems,
  MAX_QTY,
  mergeGuestCart,
  parseItems,
  sameLine,
  type CartItem,
  type CartProduct,
} from "@/lib/cart";
import { supabaseBrowser } from "@/lib/supabase-browser";

export type AddResult = { ok: true } | { ok: false; reason: "other-store" };

type CartContext = {
  /** false mientras se lee el carrito guardado: antes de eso no se puede agregar sin pisarlo. */
  ready: boolean;
  signedIn: boolean;
  items: CartItem[];
  count: number;
  storeId: string | null;
  add: (item: CartItem) => AddResult;
  /** Vacía el carrito y arranca uno nuevo con este producto (el "sí, vaciar" de la app). */
  replaceWith: (item: CartItem) => void;
  setQty: (line: Pick<CartItem, "product_id" | "variant_id">, qty: number) => void;
  remove: (line: Pick<CartItem, "product_id" | "variant_id">) => void;
  /** Actualiza las instantáneas con los datos de ahora (precio, título, fotos). */
  refreshProducts: (fresh: Map<string, Partial<CartProduct>>) => void;
  /** Vacía el carrito y lo guarda ya, sin esperar el medio segundo: se usa al hacer el pedido. */
  clear: () => void;
};

const Ctx = createContext<CartContext | null>(null);

// El invitado guarda el carrito en este navegador, como la app en AsyncStorage.
const LOCAL_KEY = "bohi_cart";

function readLocal(): CartItem[] {
  try {
    return parseItems(JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

function writeLocal(items: CartItem[]) {
  try {
    if (items.length) localStorage.setItem(LOCAL_KEY, JSON.stringify(items));
    else localStorage.removeItem(LOCAL_KEY);
  } catch {
    // Navegación privada o almacenamiento bloqueado: el carrito vive solo en memoria.
  }
}

async function readSaved(userId: string): Promise<CartItem[] | null> {
  const { data, error } = await supabaseBrowser().from("carts").select("items").eq("user_id", userId).maybeSingle();
  if (error) return null;
  return parseItems(data?.items);
}

async function writeSaved(userId: string, items: CartItem[]) {
  await supabaseBrowser()
    .from("carts")
    .upsert({ user_id: userId, items, last_updated: new Date().toISOString() }, { onConflict: "user_id" });
}

export function CartProvider({ userId, children }: { userId: string | null; children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const itemsRef = useRef<CartItem[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ userId: string; items: CartItem[] } | null>(null);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const job = pending.current;
    pending.current = null;
    if (job) void writeSaved(job.userId, job.items);
  }, []);

  const commit = useCallback(
    (next: CartItem[]) => {
      itemsRef.current = next;
      setItems(next);
      if (!userId) {
        writeLocal(next);
        return;
      }
      // Igual que la app: medio segundo de espera junta varios toques seguidos en una escritura.
      pending.current = { userId, items: next };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 500);
    },
    [userId, flush],
  );

  // Cargar al entrar, al salir o al cambiar de cuenta.
  useEffect(() => {
    let cancelled = false;
    setReady(false);
    (async () => {
      if (!userId) {
        const local = readLocal();
        itemsRef.current = local;
        setItems(local);
        setReady(true);
        return;
      }
      const local = readLocal();
      const saved = await readSaved(userId);
      if (cancelled) return;
      if (saved === null) {
        // No se pudo leer lo guardado (red, sesión vencida). Mejor mostrar lo
        // local que escribir encima de un carrito que no vimos.
        itemsRef.current = local;
        setItems(local);
        setReady(true);
        return;
      }
      const next = mergeGuestCart(local, saved);
      itemsRef.current = next;
      setItems(next);
      setReady(true);
      if (local.length) {
        // Lo del invitado ya quedó en la cuenta: se guarda y se borra de aquí,
        // así no vuelve a aparecer después de cerrar sesión.
        await writeSaved(userId, next);
        writeLocal([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Si la persona cambió el carrito en la app, al volver a esta pestaña se ve.
  // Y si se va con una escritura pendiente, se manda antes de perderla.
  useEffect(() => {
    if (!userId) return;
    const onVisibility = async () => {
      if (document.visibilityState === "hidden") {
        flush();
        return;
      }
      if (pending.current) return;
      const saved = await readSaved(userId);
      if (!saved || pending.current) return;
      if (JSON.stringify(saved) !== JSON.stringify(itemsRef.current)) {
        itemsRef.current = saved;
        setItems(saved);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [userId, flush]);

  const add = useCallback(
    (item: CartItem): AddResult => {
      const current = itemsRef.current;
      const store = cartStoreId(current);
      if (store && item.product.store_id && store !== item.product.store_id) return { ok: false, reason: "other-store" };
      commit(addLine(current, item));
      return { ok: true };
    },
    [commit],
  );

  const replaceWith = useCallback((item: CartItem) => commit([item]), [commit]);

  const setQty = useCallback(
    (line: Pick<CartItem, "product_id" | "variant_id">, qty: number) => {
      const q = Math.max(1, Math.min(MAX_QTY, Math.round(qty)));
      commit(itemsRef.current.map((i) => (sameLine(i, line) ? { ...i, qty: q } : i)));
    },
    [commit],
  );

  const remove = useCallback(
    (line: Pick<CartItem, "product_id" | "variant_id">) => commit(itemsRef.current.filter((i) => !sameLine(i, line))),
    [commit],
  );

  const refreshProducts = useCallback(
    (fresh: Map<string, Partial<CartProduct>>) => {
      let changed = false;
      const next = itemsRef.current.map((i) => {
        const f = fresh.get(i.product_id);
        if (!f) return i;
        const product = { ...i.product, ...f };
        if (JSON.stringify(product) === JSON.stringify(i.product)) return i;
        changed = true;
        return { ...i, product };
      });
      if (changed) commit(next);
    },
    [commit],
  );

  const clear = useCallback(() => {
    commit([]);
    flush();
  }, [commit, flush]);

  const value = useMemo<CartContext>(
    () => ({
      ready,
      signedIn: !!userId,
      items,
      count: countItems(items),
      storeId: cartStoreId(items),
      add,
      replaceWith,
      setQty,
      remove,
      refreshProducts,
      clear,
    }),
    [ready, userId, items, add, replaceWith, setQty, remove, refreshProducts, clear],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart fuera de CartProvider");
  return ctx;
}
