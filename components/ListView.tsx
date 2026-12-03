"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ItemSheet, { type ItemPatch } from "./ItemSheet";
import { useI18n } from "./I18n";
import FrequentSheet from "./FrequentSheet";
import MenuSheet from "./MenuSheet";
import PhotoViewer from "./PhotoViewer";
import ReceiptSheet from "./ReceiptSheet";
import Sheet from "./Sheet";
import { dropPushSubscription } from "./PushSettings";
import { formatMoney, nameKey, type Currency } from "@/lib/money";
import { errorText, type Key } from "@/lib/i18n";
import { sameName } from "@/lib/names";
import type { Pattern } from "@/lib/patterns";
import {
  Outbox,
  forgetLocalData,
  loadSnapshot,
  saveSnapshot,
  type Op,
  type SendResult,
} from "@/lib/outbox";
import type { Category, Item, PriceStats, Product, Snapshot, Store } from "@/lib/types";

type GroupBy = "store" | "category" | "none";

const SIN_SUPER = "__sin_super__";
const SIN_CATEGORIA = "__sin_categoria__";
const NUEVA = "__nueva__";
const EN_CARRO = "__en_carro__";

type NewItem = Partial<Pick<Item, "qty" | "category" | "store_ids" | "photo_key">> & {
  name: string;
};

/**
 * Artículos guardados en el móvil antes de que hubiera varias tiendas traen
 * `store_id` en vez de `store_ids`: se convierten al leerlos.
 */
function normalizeItems(list: Item[]): Item[] {
  return list.map((i) => {
    if (Array.isArray(i.store_ids)) return i;
    const legacy = (i as Item & { store_id?: string | null }).store_id;
    return { ...i, store_ids: legacy ? [legacy] : [] };
  });
}

function normalizeProducts(list: Product[]): Product[] {
  return list.map((p) => (Array.isArray(p.store_ids) ? p : { ...p, store_ids: [] }));
}

/** En modo tienda: lo que tiene esa tienda entre las suyas, o no tiene ninguna. */
function inShop(i: Item, shopId: string | undefined) {
  return !!shopId && (i.store_ids.length === 0 || i.store_ids.includes(shopId));
}

/** Para buscar sin mayúsculas, y con ancho completo/medio igualados (ｍｉｌｋ = milk). */
const fold = (s: string) => s.normalize("NFKC").toLocaleLowerCase().trim();

/** Intercambia una fila con su vecina y renumera el orden desde 1. */
function swapOrder<T extends { id: string; sort_order: number }>(
  list: T[],
  id: string,
  dir: -1 | 1,
): T[] | null {
  const idx = list.findIndex((s) => s.id === id);
  const other = idx + dir;
  if (idx < 0 || other < 0 || other >= list.length) return null;
  const next = [...list];
  [next[idx], next[other]] = [next[other], next[idx]];
  return next.map((s, i) => ({ ...s, sort_order: i + 1 }));
}

/**
 * Registra el service worker (notificaciones y uso sin conexión) y le pasa lo
 * que esta página ya cargó, para que lo guarde: la primera vez la página se
 * carga antes de que él la controle.
 */
/** Versión con la que se ha construido este código ("dev" en local). */
const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("/sw.js");
    const reg = await navigator.serviceWorker.ready;
    const urls = [
      location.pathname,
      ...performance.getEntriesByType("resource").map((e) => e.name),
    ];
    reg.active?.postMessage({ type: "precache", urls });
  } catch {
    /* sin service worker: la app funciona igual, solo que no sin conexión */
  }
}

/** Sesión caducada: a la pantalla de entrar, recordando volver aquí. */
function goToLogin() {
  // Recarga completa: la cola y la copia local se quedan en el móvil.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (location.pathname !== "/login") window.location.href = "/login";
}

/** Bandas verticales medidas al empezar a arrastrar. */
type Band = {
  kind: "header" | "item";
  id: string; // id del artículo, o clave del grupo si es cabecera
  groupKey: string;
  top: number;
  bottom: number;
};

export default function ListView({ initial }: { initial: Snapshot }) {
  const { t, lang } = useI18n();
  const [me, setMe] = useState(initial.me);
  const [stores, setStores] = useState<Store[]>(initial.stores);
  const [categories, setCategories] = useState<Category[]>(
    initial.categories ?? [],
  );
  const [items, setItems] = useState<Item[]>(initial.items);
  const [products, setProducts] = useState<Product[]>(initial.products ?? []);
  const [priceStats, setPriceStats] = useState<Record<string, PriceStats>>(
    initial.priceStats ?? {},
  );
  const [frequentOpen, setFrequentOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  /** El servidor ya tiene una versión más nueva que este código. */
  const [updateReady, setUpdateReady] = useState(false);

  // Modo tienda: dentro del súper, solo lo de esa tienda (y lo que no tiene
  // tienda), grande y por pasillos. Se recuerda por si se cierra la app.
  const [shopId, setShopId] = useState<string | null>(null);
  const [shopPicking, setShopPicking] = useState(false);
  const [shopLeaving, setShopLeaving] = useState(false);

  const [groupBy, setGroupBy] = useState<GroupBy>("store");
  const [showDone, setShowDone] = useState(true);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [notifyNext, setNotifyNext] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState<string | null>(null);

  // Modo selección: tocar marca filas en vez de tacharlas, y abajo aparece
  // una barra para cambiarles la categoría o la tienda a todas de golpe.
  const [selecting, setSelecting] = useState(false);
  // Repaso: todo como fichas compactas para ver de un vistazo qué hace falta.
  const [reviewing, setReviewing] = useState(false);
  // Lo que suele tocar hoy (por nombre), para resaltarlo en el repaso. Se pide
  // al entrar; sin conexión no hay y el repaso se ve como siempre.
  const [patterns, setPatterns] = useState<Record<string, Pattern>>({});
  useEffect(() => {
    if (!reviewing) return;
    let live = true;
    fetch(`/api/patterns?tz=${new Date().getTimezoneOffset()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { patterns: {} }))
      .then((d: { patterns: Record<string, Pattern> }) => live && setPatterns(d.patterns))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [reviewing]);

  // Deshacer: el último cambio se puede revertir durante unos segundos.
  const [toast, setToast] = useState<{ msg: string; undo: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Un borrado no sale hacia el servidor hasta que caduca su aviso (o se
  // ofrece otro, o se cierra la app): así deshacerlo es no mandarlo.
  const pendingCommit = useRef<(() => void) | null>(null);
  // Artículos borrados en pantalla cuyo borrado aún no ha salido: que el
  // refresco no los traiga de vuelta mientras tanto.
  const hiddenIds = useRef(new Set<string>());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);

  const dirty = useRef(0); // evita que el polling pise cambios recién hechos
  const headerRef = useRef<HTMLElement>(null);

  /* ---------- arrastre ---------- */

  const rowRefs = useRef(new Map<string, HTMLElement>());
  const bands = useRef<Band[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dropAt, setDropAt] = useState<{ index: number; groupKey: string } | null>(
    null,
  );

  // La cabecera cambia de alto (buscador, chips en dos líneas): medimos su
  // altura real para que los títulos de grupo se peguen justo debajo.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const apply = () =>
      document.documentElement.style.setProperty(
        "--header-h",
        `${el.offsetHeight}px`,
      );
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---------- preferencias locales ---------- */

  useEffect(() => {
    try {
      /* eslint-disable react-hooks/set-state-in-effect -- localStorage solo existe tras montar */
      const g = localStorage.getItem("groupBy") as GroupBy | null;
      if (g) setGroupBy(g);
      const d = localStorage.getItem("showDone");
      if (d !== null) setShowDone(d === "1");
      setShopId(localStorage.getItem("shopId"));
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      /* modo privado: da igual */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("groupBy", groupBy);
      localStorage.setItem("showDone", showDone ? "1" : "0");
      if (shopId) localStorage.setItem("shopId", shopId);
      else localStorage.removeItem("shopId");
    } catch {
      /* ignorar */
    }
  }, [groupBy, showDone, shopId]);

  /* ---------- sincronización y uso sin conexión ---------- */

  // Todos los cambios pasan por la cola (lib/outbox.ts): se guardan en el
  // móvil y se mandan en cuanto hay red. Se crea al montar porque usa
  // localStorage, que en el servidor no existe.
  const outbox = useRef<Outbox | null>(null);
  const [pendingOps, setPendingOps] = useState(0);
  const [netDown, setNetDown] = useState(false);
  const householdId = initial.me.householdId;
  const servedAt = useRef(initial.servedAt ?? 0);

  const send = useCallback(
    (op: Omit<Op, "key">): Promise<SendResult> =>
      outbox.current?.send(op) ?? Promise.resolve({ status: "queued" }),
    [],
  );
  const json = (method: Op["method"], url: string, body?: unknown) =>
    send({ method, url, body });

  const etag = useRef<string | null>(null);
  const refresh = useCallback(async (force = false) => {
    // Con cambios por mandar, lo del servidor está desfasado respecto a la
    // pantalla: primero se vacía la cola y luego se refresca.
    if (outbox.current?.size) return;
    if (!force && Date.now() - dirty.current < 1500) return;
    try {
      // Sin cambios desde la última vez, el servidor contesta 304 sin cuerpo.
      // Forzado (al vaciarse la cola) se pide entero, por si acaso.
      const res = await fetch("/api/snapshot", {
        cache: "no-store",
        headers: !force && etag.current ? { "If-None-Match": etag.current } : {},
      });
      setNetDown(false);
      if (res.status === 401) return goToLogin();
      if (res.status === 304 || !res.ok) return;
      const data = (await res.json()) as Snapshot;
      etag.current = res.headers.get("ETag");
      if (data.build && BUILD !== "dev" && data.build !== BUILD) setUpdateReady(true);
      if (outbox.current?.size || (!force && Date.now() - dirty.current < 1500))
        return;
      setMe(data.me);
      setStores(data.stores);
      setCategories(data.categories ?? []);
      setItems(normalizeItems(data.items).filter((i) => !hiddenIds.current.has(i.id)));
      setProducts(normalizeProducts(data.products ?? []));
      setPriceStats(data.priceStats ?? {});
    } catch {
      setNetDown(true); // sin conexión: se reintenta al siguiente tick
    }
  }, []);

  useEffect(() => {
    const ob = new Outbox(householdId);
    outbox.current = ob;

    // Si la copia guardada en el móvil es más reciente que la página (que
    // puede venir de la caché del service worker al abrir sin conexión), o
    // quedan cambios sin mandar, manda la copia local.
    const cached = loadSnapshot<Snapshot>(householdId);
    if (cached && (ob.size > 0 || cached.at > servedAt.current)) {
      setMe(cached.data.me);
      setStores(cached.data.stores);
      setCategories(cached.data.categories ?? []);
      setItems(normalizeItems(cached.data.items));
      setProducts(normalizeProducts(cached.data.products ?? []));
      setPriceStats(cached.data.priceStats ?? {});
    }

    let wasPending = ob.size > 0;
    const sync = () => {
      setPendingOps(ob.size);
      setNetDown(ob.offline);
      // Al vaciarse la cola, se trae lo que haya cambiado la otra persona.
      if (wasPending && ob.size === 0) void refresh(true);
      // Sesión caducada: a volver a entrar. La cola sigue en el móvil y sale
      // sola después del login.
      if (ob.unauthorized) goToLogin();
      wasPending = ob.size > 0;
    };
    const unsubscribe = ob.subscribe(sync);
    sync();
    void ob.flush();

    const online = () => void ob.flush().then(() => refresh());
    const offline = () => setNetDown(true);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);

    void registerServiceWorker();

    return () => {
      unsubscribe();
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
    // Solo depende del hogar: cambiar de idioma refresca la página (nuevo
    // servedAt) y no debe crear una segunda cola sobre el mismo almacenamiento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [householdId]);

  // Copia local de la lista, para abrirla sin conexión.
  useEffect(() => {
    saveSnapshot<Snapshot>(householdId, { me, stores, categories, items, products, priceStats });
  }, [householdId, me, stores, categories, items, products, priceStats]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible" || dragId) return;
      if (outbox.current?.size) void outbox.current.flush();
      else void refresh();
    };
    const id = setInterval(tick, 8000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [refresh, dragId]);

  const offline = netDown;

  // Versión nueva: se recarga sola al volver a la app (iOS la saca del
  // segundo plano tal cual estaba) si no hay nada a medias: cola vacía, sin
  // texto escrito, sin hojas abiertas. Si no, queda el aviso para pulsarlo.
  const busy = Boolean(draft) || menuOpen || receiptOpen;
  const shownAt = useRef(0);
  useEffect(() => {
    const reload = () => {
      if (updateReady && !busy && !outbox.current?.size) location.reload();
    };
    // Lo normal: al volver, el refresco trae la versión nueva un instante
    // después del evento, así que se recarga si acaba de volver.
    if (Date.now() - shownAt.current < 5000) reload();
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      shownAt.current = Date.now();
      reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [updateReady, busy]);

  /* ---------- acciones ---------- */

  // Las acciones de abajo solo se llaman desde eventos, nunca al pintar; el
  // compilador de React no lo puede saber y se queja de Date.now().
  /* eslint-disable react-hooks/purity */
  function touch() {
    dirty.current = Date.now();
  }

  /** Producto del histórico con ese nombre exacto (sin mayúsculas), si hay. */
  const productByName = (name: string) =>
    products.find((p) => sameName(p.name, name));

  function addItem(e: React.FormEvent) {
    e.preventDefault();
    const name = draft.trim();
    if (!name) return;
    // Si ya se compró antes con ese mismo nombre, viene con todo puesto (y
    // con el nombre como estaba guardado: «LECHE» no crea otro producto).
    const known = productByName(name);
    addOrReuse(known ? productFields(known) : { name }, notifyNext);
    setDraft("");
    setNotifyNext(false); // la campana es de un solo uso
  }

  /** Lo que se copia de un producto del histórico a un artículo nuevo. */
  function productFields(p: Product): NewItem {
    return {
      name: p.name,
      qty: p.qty,
      category: p.category,
      // La tienda puede haberse borrado desde entonces.
      store_ids: p.store_ids.filter((id) => stores.some((s) => s.id === id)),
      photo_key: p.photo_key,
    };
  }

  function addFromProduct(p: Product) {
    addOrReuse(productFields(p), notifyNext);
    setDraft("");
    setNotifyNext(false);
  }

  /** Añade artículos ya rellenos (varios de golpe desde «Lo de siempre»). */
  function addProducts(list: Product[]) {
    for (const p of list) addOrReuse(productFields(p), false);
  }

  /**
   * Añadir algo que ya está en la lista no lo duplica:
   * - si está tachado, se destacha (lo mismo que buscarlo y tocarlo);
   * - si ya está pendiente, se queda como está y se señala en la lista.
   * Si no está, se añade nuevo.
   */
  function addOrReuse(fields: NewItem, notify: boolean): string {
    const same = items.filter((i) => sameName(i.name, fields.name));
    const pending = same.find((i) => !i.done);
    const done = same.find((i) => i.done);
    const it = pending ?? done;
    if (!it) return addFromFields(fields, notify);

    if (!it.done) {
      setFlash({ id: it.id, key: "list.alreadyIn" });
      setTimeout(() => setFlash((f) => (f?.id === it.id ? null : f)), 3000);
    } else {
      patchItem(it.id, { done: 0 });
      offerUndo(t("undo.need", { name: it.name }), () => patchItem(it.id, { done: 1 }));
    }
    if (notify) void notifyAbout(it.id);
    // Que se vea dónde está (puede quedar fuera de la pantalla).
    setTimeout(
      () =>
        document
          .querySelector(`[data-item="${it.id}"]`)
          ?.scrollIntoView({ block: "center", behavior: "smooth" }),
      50,
    );
    return it.id;
  }

  /** Añade un artículo nuevo y devuelve su id (generado aquí, para poder hacerlo sin conexión). */
  function addFromFields(fields: NewItem, notify: boolean): string {
    touch();
    // El id se genera aquí para poder añadir sin conexión.
    const id = crypto.randomUUID();
    const t0 = Date.now();
    const item: Item = {
      id,
      name: fields.name,
      qty: fields.qty ?? null,
      category: fields.category ?? null,
      note: null,
      store_ids: fields.store_ids ?? [],
      photo_key: fields.photo_key ?? null,
      price: null,
      done: 0,
      sort_order: 0, // se calcula abajo, sobre el estado más reciente
      created_at: t0,
      updated_at: t0,
    };
    setItems((prev) => [
      { ...item, sort_order: Math.min(0, ...prev.map((i) => i.sort_order)) - 1 },
      ...prev,
    ]);

    void json("POST", "/api/items", { id, ...fields, notify }).then((r) => {
      if (r.status !== "sent") return;
      touch();
      setItems((prev) =>
        r.ok
          ? prev.map((i) =>
              i.id === id ? { ...i, price: (r.data.price as number | null) ?? null } : i,
            )
          : prev.filter((i) => i.id !== id),
      );
    });
    return id;
  }

  function forgetProduct(id: string) {
    touch();
    setProducts((prev) => prev.filter((p) => p.id !== id));
    void json("DELETE", `/api/products/${id}`);
  }

  /**
   * Avisa a los demás de un artículo que ya está en la lista. Con `done`,
   * además lo deja en ese estado, y el aviso describe el resultado.
   */
  async function notifyAbout(id: string, done?: number) {
    const r = await json(
      "POST",
      `/api/items/${id}/notify`,
      done === undefined ? {} : { done },
    );
    if (r.status === "queued") return { sent: 0, reason: "queued" };
    return {
      sent: r.ok ? Number(r.data.sent ?? 0) : 0,
      reason: r.ok ? (r.data.reason as string | undefined) : "failed",
    };
  }

  /* ---------- mantener pulsado para marcar y avisar ---------- */

  // Cruzado el umbral, el aviso sale al soltar, no antes: así un roce
  // accidental se puede abortar apartando el dedo.
  const HOLD_MS = 500;
  const HOLD_SLOP = 10; // píxeles de margen antes de dar el gesto por scroll

  const hold = useRef<{
    id: string;
    x: number;
    y: number;
    timer: ReturnType<typeof setTimeout> | null;
  } | null>(null);
  // Cuando se arma, el click de soltar ya no debe hacer el toggle normal.
  const swallowClick = useRef(false);
  const [armed, setArmed] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ id: string; key: Key } | null>(null);

  const cancelHold = useCallback(() => {
    if (hold.current?.timer) clearTimeout(hold.current.timer);
    hold.current = null;
    setArmed(null);
  }, []);

  function holdStart(e: React.PointerEvent, id: string) {
    // Solo el botón principal; el asa de arrastre tiene su propio gesto.
    if (e.button !== 0) return;
    cancelHold();
    const timer = setTimeout(() => {
      setArmed(id);
      navigator.vibrate?.(15); // iOS no lo soporta: el indicador no es opcional
    }, HOLD_MS);
    hold.current = { id, x: e.clientX, y: e.clientY, timer };
  }

  function holdMove(e: React.PointerEvent) {
    const h = hold.current;
    if (!h) return;
    if (Math.hypot(e.clientX - h.x, e.clientY - h.y) <= HOLD_SLOP) return;
    // Apartar el dedo cancela el gesto entero, no solo el aviso: si ya estaba
    // armado, el click de soltar tampoco debe marcar el artículo.
    if (armed === h.id) swallowClick.current = true;
    cancelHold();
  }

  async function holdEnd(id: string) {
    const wasArmed = armed === id;
    cancelHold();
    if (!wasArmed) return;

    swallowClick.current = true;
    // El estado cambia igual; el aviso es el extra. Se manda el estado final
    // (no «alternar») para que reintentarlo sin conexión no lo deshaga.
    const before = items.find((i) => i.id === id);
    const done = before?.done ? 0 : 1;
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, done } : i)));
    touch();
    // El aviso ya no se puede retirar, pero el estado sí.
    if (before)
      offerUndo(t(done ? "undo.have" : "undo.need", { name: before.name }), () =>
        patchItem(id, { done: before.done }),
      );

    const { sent, reason } = await notifyAbout(id, done);
    touch();

    setFlash({
      id,
      key:
        sent > 0
          ? "list.notified"
          : reason === "queued"
            ? "list.notifyQueued"
            : reason === "too_soon"
            ? "item.notifyTooSoon"
            : reason === "no_devices"
              ? "item.notifyNoOthers"
              : "item.notifyFailed",
    });
    setTimeout(() => setFlash((f) => (f?.id === id ? null : f)), 3000);
  }

  function patchItem(id: string, patch: ItemPatch | { done: number }) {
    touch();
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, ...patch, updated_at: Date.now() } : i)),
    );
    void json("PATCH", `/api/items/${id}`, patch);
  }

  /* ---------- deshacer ---------- */

  const UNDO_MS = 5000;

  function commitPending() {
    const commit = pendingCommit.current;
    pendingCommit.current = null;
    commit?.();
  }

  function offerUndo(msg: string, undo: () => void, commit?: () => void) {
    commitPending(); // lo anterior ya no se puede deshacer: que salga
    pendingCommit.current = commit ?? null;
    setToast({ msg, undo });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      commitPending();
      setToast(null);
    }, UNDO_MS);
  }

  function runUndo() {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    pendingCommit.current = null; // el borrado pendiente no llega a salir
    const t = toast;
    setToast(null);
    t?.undo();
  }

  // Si se cierra o se esconde la app con un borrado pendiente, sale ya.
  useEffect(() => {
    const flush = () => document.visibilityState === "hidden" && commitPending();
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("pagehide", commitPending);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", commitPending);
    };
  });

  /** Tachar o destachar, con su deshacer. */
  function toggleDone(it: Item) {
    const done = it.done ? 0 : 1;
    patchItem(it.id, { done });
    offerUndo(
      t(done ? "undo.have" : "undo.need", { name: it.name }),
      () => patchItem(it.id, { done: it.done }),
    );
  }

  /** Quita artículos de la pantalla y deja el borrado pendiente de deshacer. */
  function removeLater(gone: Item[], msg: string, send: () => Promise<unknown>) {
    if (!gone.length) return;
    const ids = new Set(gone.map((i) => i.id));
    for (const id of ids) hiddenIds.current.add(id);
    touch();
    setItems((prev) => prev.filter((i) => !ids.has(i.id)));
    offerUndo(
      msg,
      () => {
        for (const id of ids) hiddenIds.current.delete(id);
        setItems((prev) => [...prev.filter((i) => !ids.has(i.id)), ...gone]);
      },
      () =>
        void send().then(() => {
          for (const id of ids) hiddenIds.current.delete(id);
        }),
    );
  }

  function deleteItem(id: string) {
    const it = items.find((i) => i.id === id);
    if (!it) return;
    removeLater([it], t("undo.deleted", { name: it.name }), () =>
      json("DELETE", `/api/items/${id}`),
    );
  }

  function clearDone() {
    // Se mandan los ids que se ven ahora como comprados: si la cola sale más
    // tarde, no se lleva por delante lo que la otra persona marque mientras.
    const gone = items.filter((i) => i.done);
    removeLater(gone, t("undo.cleared", { n: gone.length }), () =>
      json("DELETE", "/api/items", { ids: gone.map((i) => i.id) }),
    );
  }

  function setCurrency(currency: Currency) {
    touch();
    setMe((prev) => ({ ...prev, currency }));
    void json("PATCH", "/api/household", { currency });
  }

  /** Crea una tienda (o reutiliza la que ya se llame así) y devuelve su id. */
  function createStore(name: string): string {
    const dup = stores.find((s) => sameName(s.name, name));
    if (dup) return dup.id;
    const id = crypto.randomUUID();
    touch();
    setStores((prev) => [
      ...prev,
      { id, name, color: null, sort_order: Math.max(0, ...prev.map((s) => s.sort_order)) + 1 },
    ]);
    void json("POST", "/api/stores", { id, name }).then((r) => {
      // Ya había una con ese nombre en el servidor: se usa esa.
      const real = r.status === "sent" ? (r.data.id as string | undefined) : undefined;
      if (!real || real === id) return;
      touch();
      setStores((prev) => prev.filter((s) => s.id !== id));
      setItems((prev) =>
        prev.map((i) =>
          i.store_ids.includes(id)
            ? { ...i, store_ids: [...new Set(i.store_ids.map((x) => (x === id ? real : x)))] }
            : i,
        ),
      );
    });
    return id;
  }

  function renameStore(id: string, name: string) {
    touch();
    setStores((prev) => prev.map((s) => (s.id === id ? { ...s, name } : s)));
    void json("PATCH", `/api/stores/${id}`, { name });
  }

  function deleteStore(id: string) {
    touch();
    setStores((prev) => prev.filter((s) => s.id !== id));
    setItems((prev) =>
      prev.map((i) =>
        i.store_ids.includes(id)
          ? { ...i, store_ids: i.store_ids.filter((x) => x !== id) }
          : i,
      ),
    );
    void json("DELETE", `/api/stores/${id}`);
  }

  function moveStore(id: string, dir: -1 | 1) {
    const renumbered = swapOrder(stores, id, dir);
    if (!renumbered) return;
    touch();
    setStores(renumbered);
    for (const s of renumbered)
      void json("PATCH", `/api/stores/${s.id}`, { sort_order: s.sort_order });
  }

  /** Crea (o reutiliza) una categoría y devuelve su nombre tal cual queda. */
  function createCategory(name: string): string {
    const dup = categories.find((c) => sameName(c.name, name));
    if (dup) return dup.name;
    const id = crypto.randomUUID();
    touch();
    setCategories((prev) => [
      ...prev,
      { id, name, sort_order: Math.max(0, ...prev.map((c) => c.sort_order)) + 1 },
    ]);
    void json("POST", "/api/categories", { id, name }).then((r) => {
      // Ya existía en el servidor con otro id o con otras mayúsculas.
      if (r.status !== "sent" || !r.ok) return;
      const real = r.data as { id: string; name: string };
      if (real.id === id && real.name === name) return;
      touch();
      setCategories((prev) => prev.filter((c) => c.id !== id));
      setItems((prev) =>
        prev.map((i) => (i.category === name ? { ...i, category: real.name } : i)),
      );
    });
    return name;
  }

  async function renameCategory(id: string, name: string) {
    const old = categories.find((c) => c.id === id)?.name;
    if (!old) return;
    // Renombrarla como otra que ya existe las junta, previa confirmación.
    const clash = categories.find((c) => c.id !== id && sameName(c.name, name));
    if (clash && !window.confirm(t("category.mergeConfirm", { name: clash.name })))
      return;
    const target = clash?.name ?? name;

    touch();
    setCategories((prev) =>
      clash
        ? prev.filter((c) => c.id !== id)
        : prev.map((c) => (c.id === id ? { ...c, name } : c)),
    );
    setItems((prev) =>
      prev.map((i) => (i.category === old ? { ...i, category: target } : i)),
    );
    const r = await json("PATCH", `/api/categories/${id}`, {
      name,
      ...(clash && { merge: true }),
    });
    if (r.status === "sent" && !r.ok) {
      window.alert(errorText(t, r.data.error));
      dirty.current = 0;
      void refresh();
      return;
    }
    touch();
  }

  function deleteCategory(id: string) {
    const old = categories.find((c) => c.id === id)?.name;
    touch();
    setCategories((prev) => prev.filter((c) => c.id !== id));
    setItems((prev) =>
      prev.map((i) => (i.category === old ? { ...i, category: null } : i)),
    );
    void json("DELETE", `/api/categories/${id}`);
  }

  function moveCategory(id: string, dir: -1 | 1) {
    const renumbered = swapOrder(categories, id, dir);
    if (!renumbered) return;
    touch();
    setCategories(renumbered);
    for (const c of renumbered)
      void json("PATCH", `/api/categories/${c.id}`, { sort_order: c.sort_order });
  }

  async function logout() {
    if (
      pendingOps > 0 &&
      !window.confirm(t("settings.logoutPending", { n: pendingOps }))
    )
      return;
    outbox.current?.clear();
    await dropPushSubscription(); // antes de cerrar la sesión: la baja la necesita
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    await forgetLocalData();
    // Recarga completa a propósito: así no queda nada de la sesión en memoria.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }

  /* eslint-enable react-hooks/purity */

  /* ---------- precios desde tickets ---------- */

  /**
   * Guarda los precios revisados de un ticket. Con la tienda del ticket, el
   * precio se recuerda para esa tienda (no para la principal del artículo).
   * Se puede deshacer, como cualquier cambio.
   */
  function applyReceipt(
    changes: { itemId: string; price: number; label: string }[],
    added: { name: string; price: number; label: string }[],
    storeId: string | null,
    date: string | null,
  ) {
    const before = new Map(items.map((i) => [i.id, i.price]));
    touch();
    setItems((prev) =>
      prev.map((i) => {
        // Si un artículo recibe varias líneas («肉» ← 豚こま y もも), se queda
        // con la última; el historial guarda todas.
        const last = changes.filter((x) => x.itemId === i.id).at(-1);
        if (!last) return i;
        // La tienda del ticket se suma a las del artículo (también lo hace el
        // servidor); la principal no cambia.
        const store_ids =
          storeId && !i.store_ids.includes(storeId) ? [...i.store_ids, storeId] : i.store_ids;
        return { ...i, price: last.price, store_ids, updated_at: Date.now() };
      }),
    );
    const receipt = {
      ...(storeId && { price_store_id: storeId }),
      ...(date && { price_at: date }),
    };
    for (const c of changes)
      void json("PATCH", `/api/items/${c.itemId}`, {
        price: c.price,
        price_label: c.label,
        ...receipt,
      });

    // Lo que no estaba en la lista entra ya comprado: así queda en el
    // histórico (frecuentes y precios) sin aparecer como pendiente.
    // Varias líneas con el mismo nombre (豚こま y 鶏もも a un «肉» que ya no
    // está en la lista) crean un solo artículo, con un precio por línea.
    const newIds: string[] = [];
    const byName = new Map<string, string>();
    for (const a of added) {
      const key = nameKey(a.name);
      let id = byName.get(key);
      if (!id) {
        // Si ya hay uno con ese nombre (aunque esté tachado), va a ese: un
        // ticket no duplica artículos.
        const existing = items.find((i) => sameName(i.name, a.name));
        id = existing?.id ?? addFromFields({ name: a.name, store_ids: storeId ? [storeId] : [] }, false);
        byName.set(key, id);
        if (!existing) newIds.push(id);
      }
      const newId = id;
      setItems((prev) => prev.map((i) => (i.id === newId ? { ...i, done: 1, price: a.price } : i)));
      void json("PATCH", `/api/items/${id}`, {
        done: 1,
        price: a.price,
        price_label: a.label,
        ...receipt,
      });
    }

    offerUndo(t("receipt.saved", { n: changes.length + added.length }), () => {
      for (const c of changes) patchItem(c.itemId, { price: before.get(c.itemId) ?? null });
      for (const id of newIds) {
        setItems((prev) => prev.filter((i) => i.id !== id));
        void json("DELETE", `/api/items/${id}`);
      }
    });
  }

  /** Nombres de la lista y del histórico, uno por línea, para pasárselos a Claude. */
  async function copyListNames() {
    const names = [...new Set([...items, ...products].map((x) => x.name.trim()))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, lang));
    try {
      await navigator.clipboard.writeText(names.join("\n"));
      return true;
    } catch {
      return false;
    }
  }

  /* ---------- modo tienda ---------- */

  function leaveShop() {
    // Si queda algo de esta tienda sin coger, se pregunta qué hacer con ello
    // (lo típico: «no lo tenían»). Si no, se sale sin más.
    if (shopPending.length) setShopLeaving(true);
    else setShopId(null);
  }

  /** Al salir con cosas sin coger: pasarlas a otra tienda o quitarles esta. */
  function finishShop(action: { moveTo: string } | "unassign" | "keep") {
    const here = shopStore?.id;
    if (here && action !== "keep")
      for (const it of shopPending) {
        const next =
          action === "unassign"
            ? it.store_ids.filter((x) => x !== here)
            : [...new Set([...it.store_ids.filter((x) => x !== here), action.moveTo])];
        if (JSON.stringify(next) !== JSON.stringify(it.store_ids))
          patchItem(it.id, { store_ids: next });
      }
    setShopLeaving(false);
    setShopId(null);
  }

  // En el súper la pantalla no se debe apagar con el móvil en la mano.
  useEffect(() => {
    if (!shopId || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request("screen");
      } catch {
        /* batería baja o el navegador no deja: no pasa nada */
      }
    };
    // El sistema lo suelta al cambiar de app; se pide otra vez al volver.
    const onVisible = () => document.visibilityState === "visible" && void acquire();
    void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => {});
    };
  }, [shopId]);

  /* ---------- selección y cambios en bloque ---------- */

  function stopSelecting() {
    setSelecting(false);
    setSelected(new Set());
    setBulkMsg(null);
  }

  function toggleSelected(ids: string[]) {
    setBulkMsg(null);
    setSelected((prev) => {
      const next = new Set(prev);
      // Si ya estaban todos, se quitan; si no, se añaden los que falten.
      const all = ids.every((id) => next.has(id));
      for (const id of ids) {
        if (all) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  function bulkPatch(patch: { category?: string | null; store_ids?: string[] }) {
    const ids = [...selected];
    if (!ids.length) return;
    touch();
    setItems((prev) =>
      prev.map((i) =>
        selected.has(i.id) ? { ...i, ...patch, updated_at: Date.now() } : i,
      ),
    );
    setBulkMsg(t("select.applied", { n: ids.length }));
    void json("PATCH", "/api/items/bulk", { ids, ...patch });
  }

  function bulkCategory(value: string) {
    if (value === NUEVA) {
      const n = window.prompt(t("category.promptNew"));
      if (!n?.trim()) return;
      bulkPatch({ category: createCategory(n.trim()) });
      return;
    }
    bulkPatch({ category: value === SIN_CATEGORIA ? null : value });
  }

  function bulkStore(value: string) {
    if (value === NUEVA) {
      const n = window.prompt(t("store.promptNew"));
      if (!n?.trim()) return;
      bulkPatch({ store_ids: [createStore(n.trim())] });
      return;
    }
    // «Poner súper» deja esa como su única tienda (para añadir más, la ficha).
    bulkPatch({ store_ids: value === SIN_SUPER ? [] : [value] });
  }

  /* ---------- derivados ---------- */

  // Sugerencias al escribir: lo comprado otras veces que encaje con lo escrito
  // y que no esté ya pendiente en la lista. Primero lo que empieza igual.
  const suggestions = useMemo(() => {
    const q = fold(draft);
    if (!q) return [];
    const pending = new Set(items.filter((i) => !i.done).map((i) => fold(i.name)));
    return products
      .filter((p) => !pending.has(fold(p.name)) && fold(p.name).includes(q))
      .sort(
        (a, b) =>
          Number(fold(b.name).startsWith(q)) - Number(fold(a.name).startsWith(q)) ||
          b.times - a.times,
      )
      .slice(0, 6);
  }, [draft, items, products]);

  const categoryNames = useMemo(
    () => categories.map((c) => c.name),
    [categories],
  );

  /** Nombres de las tiendas (que sigan existiendo) de un artículo. */
  const storeNames = useCallback(
    (ids: string[]) =>
      ids.flatMap((id) => stores.find((s) => s.id === id)?.name ?? []),
    [stores],
  );

  // Los grupos "sin tienda" / "sin categoría" se guardan con una clave interna
  // para que no dependan del idioma, y se traducen solo al pintarlos.
  const groupLabel = useCallback(
    (label: string) =>
      label === SIN_SUPER
        ? t("store.none")
        : label === SIN_CATEGORIA
          ? t("category.none")
          : label === EN_CARRO
            ? t("shop.inCart")
            : label,
    [t],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => {
        if (!showDone && i.done) return false;
        if (!q) return true;
        return (
          i.name.toLowerCase().includes(q) ||
          (i.note ?? "").toLowerCase().includes(q) ||
          (i.category ?? "").toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          a.done - b.done ||
          a.sort_order - b.sort_order ||
          a.name.localeCompare(b.name, lang),
      );
  }, [items, showDone, query, lang]);

  // Si la tienda se borra (aquí o desde el otro móvil), se sale del modo.
  const shopStore = stores.find((s) => s.id === shopId) ?? null;
  const shopPending = items.filter((i) => !i.done && inShop(i, shopStore?.id));

  /** Lo que suele tocar y está tachado: lo que conviene mirar en el repaso. */
  const dueOf = (it: Item) => (it.done ? patterns[nameKey(it.name)] : undefined);
  const weekdayName = (d: number) =>
    new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(
      new Date(Date.UTC(2026, 10, 1 + d, 12)), // el 1 de noviembre de 2026 fue domingo
    );
  const dueText = (p: Pattern) =>
    [
      p.every && t("pattern.every", { n: p.every, since: p.since }),
      p.weekdays && t("pattern.days", { days: p.weekdays.map(weekdayName).join("・") }),
    ]
      .filter(Boolean)
      .join(" · ");
  const dueItems = reviewing ? items.filter((it) => dueOf(it)) : [];

  // Repaso: todos los artículos por categoría, cada grupo en su orden manual.
  const reviewGroups = (() => {
    if (!reviewing) return [];
    const order = [...categoryNames, SIN_CATEGORIA];
    const byCat = new Map<string, Item[]>();
    for (const it of [...items].sort((a, b) => a.sort_order - b.sort_order)) {
      const k = it.category ?? SIN_CATEGORIA;
      byCat.set(k, [...(byCat.get(k) ?? []), it]);
    }
    return [...byCat.entries()]
      .sort((a, b) => {
        const ia = order.indexOf(a[0]);
        const ib = order.indexOf(b[0]);
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      })
      .map(([key, list]) => ({ key, items: list }));
  })();

  const groups = useMemo(() => {
    const shop = stores.find((s) => s.id === shopId)?.id;
    if (shop) {
      const shopPending = items.filter((i) => !i.done && inShop(i, shop));
      // Por categorías en el orden de la lista (el de los pasillos, si se
      // ordenan como el súper); lo ya cogido baja al final, tachado.
      const byOrder = (a: Item, b: Item) =>
        a.sort_order - b.sort_order || a.name.localeCompare(b.name, lang);
      const buckets = new Map<string, Item[]>();
      for (const it of [...shopPending].sort(byOrder)) {
        const label = it.category ?? SIN_CATEGORIA;
        buckets.set(label, [...(buckets.get(label) ?? []), it]);
      }
      const order = [...categoryNames, SIN_CATEGORIA];
      const pendingGroups = [...buckets.entries()]
        .sort((a, b) => {
          const ia = order.indexOf(a[0]);
          const ib = order.indexOf(b[0]);
          return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
        })
        .map(([label, list]) => ({ key: label, label, items: list }));
      const cart = items.filter((i) => i.done && inShop(i, shop)).sort(byOrder);
      return cart.length
        ? [...pendingGroups, { key: EN_CARRO, label: EN_CARRO, items: cart }]
        : pendingGroups;
    }

    if (groupBy === "none")
      return [{ key: "__todo__", label: "", items: visible }];

    const buckets = new Map<string, Item[]>();
    // Los grupos vacíos también se pintan: así se puede arrastrar un artículo
    // a una tienda o categoría que aún no tiene nada.
    if (groupBy === "store") {
      for (const s of stores) buckets.set(s.name, []);
      buckets.set(SIN_SUPER, []);
    } else {
      for (const c of categoryNames) buckets.set(c, []);
      buckets.set(SIN_CATEGORIA, []);
    }

    for (const it of visible) {
      // Por tienda, un artículo sale en cada una de sus tiendas.
      const labels =
        groupBy === "store"
          ? storeNames(it.store_ids).length
            ? storeNames(it.store_ids)
            : [SIN_SUPER]
          : [it.category ?? SIN_CATEGORIA];
      for (const label of labels) {
        const list = buckets.get(label);
        if (list) list.push(it);
        else buckets.set(label, [it]);
      }
    }

    const order =
      groupBy === "store"
        ? [...stores.map((s) => s.name), SIN_SUPER]
        : [...categoryNames, SIN_CATEGORIA];

    return [...buckets.entries()]
      .sort((a, b) => {
        const ia = order.indexOf(a[0]);
        const ib = order.indexOf(b[0]);
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      })
      .map(([label, list]) => ({ key: label, label, items: list }));
  }, [visible, groupBy, stores, categoryNames, storeNames, shopId, items, lang]);

  const pending = items.filter((i) => !i.done).length;
  const doneCount = items.length - pending;

  /**
   * El precio que se enseña y se suma: con dos o más precios apuntados, la
   * mediana de las últimas compras («肉» un día 868 y otro 1.382 ≈ lo normal);
   * si no, el que tiene el artículo.
   */
  const shownPrice = (it: Item): { value: number | null; fromHistory: boolean } => {
    const st = priceStats[nameKey(it.name)];
    return st && st.n >= 2
      ? { value: st.median, fromHistory: true }
      : { value: it.price, fromHistory: false };
  };
  const anyPrice = items.some((i) => shownPrice(i).value !== null);
  const sumPending = (list: Item[]) =>
    list.reduce((n, i) => (i.done ? n : n + (shownPrice(i).value ?? 0)), 0);
  const total = sumPending(items);

  const storeIdByLabel = useCallback(
    (label: string) =>
      label === SIN_SUPER ? null : (stores.find((s) => s.name === label)?.id ?? null),
    [stores],
  );

  /**
   * Con la lista por tiendas, un artículo de varias tiendas sale en cada una:
   * debajo se recuerda dónde más está («también en Seiyu»).
   */
  const alsoIn = (it: Item, groupKey: string) => {
    // Por tienda, el grupo es la tienda; en modo tienda, la tienda elegida.
    const here = shopStore ? shopStore.name : groupBy === "store" ? groupKey : null;
    const names = storeNames(it.store_ids);
    if (!here || names.length < 2) return null;
    const others = names.filter((n) => n !== here);
    return others.length ? t("store.alsoIn", { names: others.join(", ") }) : null;
  };

  /** «Mercadona · Lácteos · 2 bricks» para enseñar debajo de un producto. */
  const productDetail = (p: Product) =>
    [storeNames(p.store_ids).join(" / "), p.category, p.qty]
      .filter(Boolean)
      .join(" · ");

  /* ---------- arrastrar y soltar ---------- */

  // Una fila es «este artículo en este grupo»: con varias tiendas, el mismo
  // artículo sale en varios grupos y hay que saber de cuál se ha cogido.
  const rowKey = (groupKey: string, id: string) => `${groupKey}\u0001${id}`;
  const [dragFrom, setDragFrom] = useState<string | null>(null);

  function startDrag(e: React.PointerEvent, id: string, groupKey: string) {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);

    // Medimos una sola vez: la lista no se reordena hasta soltar, así que
    // estas bandas siguen siendo válidas durante todo el gesto.
    const measured: Band[] = [];
    for (const g of groups) {
      const head = rowRefs.current.get(`head:${g.key}`);
      if (head) {
        const r = head.getBoundingClientRect();
        measured.push({
          kind: "header",
          id: g.key,
          groupKey: g.key,
          top: r.top,
          bottom: r.bottom,
        });
      }
      for (const it of g.items) {
        const key = rowKey(g.key, it.id);
        const el = rowRefs.current.get(key);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        measured.push({
          kind: "item",
          id: key,
          groupKey: g.key,
          top: r.top,
          bottom: r.bottom,
        });
      }
    }
    bands.current = measured;
    setDragFrom(groupKey);
    setDragId(id);
    setDragY(e.clientY);
    setDropAt(null);
  }

  function moveDrag(e: React.PointerEvent) {
    if (!dragId) return;
    e.preventDefault();
    const y = e.clientY;
    setDragY(y);

    const flat = visibleFlat();
    let index = flat.length;
    let groupKey = groups[groups.length - 1]?.key ?? "";

    for (const band of bands.current) {
      if (y < (band.top + band.bottom) / 2) {
        if (band.kind === "header") {
          index = flat.findIndex((f) => f.groupKey === band.groupKey);
          if (index < 0) index = flat.length;
          groupKey = band.groupKey;
        } else {
          index = flat.findIndex((f) => f.key === band.id);
          groupKey = band.groupKey;
        }
        break;
      }
      if (band.kind === "item") {
        index = flat.findIndex((f) => f.key === band.id) + 1;
        groupKey = band.groupKey;
      } else {
        groupKey = band.groupKey;
      }
    }

    setDropAt({ index, groupKey });
  }

  function visibleFlat() {
    return groups.flatMap((g) =>
      g.items.map((it) => ({ key: rowKey(g.key, it.id), id: it.id, groupKey: g.key })),
    );
  }

  function endDrag() {
    const id = dragId;
    const target = dropAt;
    const fromGroup = dragFrom;
    setDragId(null);
    setDropAt(null);
    setDragFrom(null);
    bands.current = [];
    if (!id || !target || fromGroup === null) return;

    const flat = visibleFlat();
    const fromKey = rowKey(fromGroup, id);
    const from = flat.findIndex((f) => f.key === fromKey);
    if (from < 0) return;

    const rows = flat.filter((f) => f.key !== fromKey);
    const to = target.index > from ? target.index - 1 : target.index;
    rows.splice(Math.max(0, Math.min(to, rows.length)), 0, flat[from]);
    // El orden es uno por artículo: manda la primera vez que aparece.
    const order = [...new Set(rows.map((r) => r.id))];

    const item = items.find((i) => i.id === id);
    // Soltar en otra tienda la añade (sin quitar las que ya tenía: está «en
    // las dos»); soltar en «sin supermercado» le quita todas.
    let newStoreIds: string[] | undefined;
    if (groupBy === "store" && item && target.groupKey !== fromGroup) {
      const targetId = storeIdByLabel(target.groupKey);
      if (target.groupKey === SIN_SUPER) newStoreIds = [];
      else if (targetId && !item.store_ids.includes(targetId))
        newStoreIds = [...item.store_ids, targetId];
    }
    const newCategory =
      groupBy === "category" && target.groupKey !== fromGroup
        ? target.groupKey === SIN_CATEGORIA
          ? null
          : target.groupKey
        : undefined;

    const orderOf = new Map(order.map((x, i) => [x, i]));
    touch();
    setItems((prev) =>
      prev.map((it) => {
        if (!orderOf.has(it.id)) return it;
        const next = { ...it, sort_order: orderOf.get(it.id)! };
        if (it.id === id && newStoreIds !== undefined) next.store_ids = newStoreIds;
        if (it.id === id && newCategory !== undefined) next.category = newCategory;
        return next;
      }),
    );

    // Por la cola, como todo: sin conexión el nuevo orden también se guarda.
    void json("PATCH", "/api/items/order", {
      moves: order.map((x, i) =>
        x !== id
          ? { id: x, sort_order: i }
          : {
              id: x,
              sort_order: i,
              ...(newStoreIds !== undefined && { store_ids: newStoreIds }),
              ...(newCategory !== undefined && { category: newCategory }),
            },
      ),
    });
  }

  /** Gesto interrumpido por el sistema (llamada, scroll…): no se guarda nada. */
  function cancelDrag() {
    setDragId(null);
    setDropAt(null);
    bands.current = [];
    setDragFrom(null);
  }

  const draggedItem = dragId ? items.find((i) => i.id === dragId) : null;

  /* ---------- render ---------- */

  const setRowRef = (key: string) => (el: HTMLElement | null) => {
    if (el) rowRefs.current.set(key, el);
    else rowRefs.current.delete(key);
  };

  const dropIndicator = (index: number) =>
    dropAt?.index === index ? (
      <div className="pointer-events-none -mb-px h-0.5 bg-accent" />
    ) : null;

  let flatIndex = 0;

  return (
    <main
      className={`mx-auto min-h-dvh w-full max-w-xl ${selecting ? "pb-48" : "pb-24"}`}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={cancelDrag}
      style={dragId ? { touchAction: "none", userSelect: "none" } : undefined}
    >
      <header
        ref={headerRef}
        className="sticky top-0 z-20 border-b border-border bg-bg/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur"
      >
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold">
              🥕 {me.householdName}
            </h1>
            <p className="text-xs text-muted">
              {t("list.counts", { pending, total: items.length })}
              {anyPrice && total > 0 && (
                <>
                  {" · "}
                  {t("list.total", {
                    amount: formatMoney(total, me.currency, lang),
                  })}
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t("settings.title")}
            className="rounded-full border border-border px-3 py-1.5 text-muted"
          >
            ⋯
          </button>
        </div>

        {updateReady && (
          <p className="mt-2 flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-1.5 text-xs">
            <span className="flex-1">✨ {t("update.ready")}</span>
            <button
              type="button"
              className="font-bold text-accent"
              onClick={() => location.reload()}
            >
              {t("update.reload")}
            </button>
          </p>
        )}

        {(offline || pendingOps > 0) && (
          <p
            role="status"
            className={`mt-2 rounded-lg px-3 py-1.5 text-xs ${
              offline ? "bg-surface-2 text-muted" : "text-muted"
            }`}
          >
            {offline ? (
              <>
                📴 {t("sync.offline")}
                {pendingOps > 0 && <> · {t("sync.pending", { n: pendingOps })}</>}
              </>
            ) : (
              <>↻ {t("sync.sending", { n: pendingOps })}</>
            )}
          </p>
        )}

        <form onSubmit={addItem} className="relative mt-3 flex gap-2">
          <input
            className="field"
            placeholder={t("list.add")}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setDraft("")}
            enterKeyHint="done"
            autoComplete="off"
            role="combobox"
            aria-expanded={suggestions.length > 0}
            aria-controls="sugerencias"
          />
          {suggestions.length > 0 && (
            <ul
              id="sugerencias"
              role="listbox"
              aria-label={t("suggest.aria")}
              className="absolute top-full right-0 left-0 z-30 mt-1 overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
            >
              {suggestions.map((p) => (
                <li key={p.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    // mousedown: que no se pierda el foco del campo antes del click
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => addFromProduct(p)}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-2"
                  >
                    {p.photo_key ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/photos/${p.photo_key}`}
                        alt=""
                        className="h-8 w-8 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-surface-2 text-xs text-muted">
                        ↺
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{p.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {productDetail(p)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => setFrequentOpen(true)}
            aria-label={t("frequent.title")}
            title={t("frequent.title")}
            className="shrink-0 rounded-[0.625rem] border border-border px-3 text-lg"
          >
            ⭐
          </button>
          <button
            type="button"
            onClick={() => setNotifyNext((v) => !v)}
            aria-pressed={notifyNext}
            aria-label={notifyNext ? t("bell.on") : t("bell.off")}
            title={notifyNext ? t("bell.on") : t("bell.off")}
            className={`shrink-0 rounded-[0.625rem] border px-3 text-lg transition ${
              notifyNext
                ? "border-accent bg-accent/15"
                : "border-border opacity-35 grayscale"
            }`}
          >
            🔔
          </button>
          <button className="btn btn-primary shrink-0" aria-label={t("list.addAria")}>
            +
          </button>
        </form>

        {reviewing && !shopStore ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2">
            <span className="min-w-0 flex-1 truncate font-medium">{t("review.hint")}</span>
            <span className="shrink-0 text-sm text-muted tabular-nums">
              {t("review.count", { n: pending })}
            </span>
            <button
              type="button"
              className="btn btn-primary shrink-0 px-3 py-1 text-sm"
              onClick={() => setReviewing(false)}
            >
              {t("review.done")}
            </button>
          </div>
        ) : shopStore ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2">
            <span className="min-w-0 flex-1 truncate font-medium">🛒 {shopStore.name}</span>
            <span className="shrink-0 text-sm text-muted tabular-nums">
              {shopPending.length
                ? t("shop.left", { n: shopPending.length })
                : t("shop.done")}
              {anyPrice && sumPending(shopPending) > 0 && (
                <> · ~{formatMoney(sumPending(shopPending), me.currency, lang)}</>
              )}
            </span>
            <button type="button" className="btn shrink-0 px-3 py-1 text-sm" onClick={leaveShop}>
              {t("shop.exit")}
            </button>
          </div>
        ) : (
          <>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                ["store", t("group.store")],
                ["category", t("group.category")],
                ["none", t("group.none")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setGroupBy(id)}
                className={`shrink-0 rounded-full border px-3 py-1 ${
                  groupBy === id
                    ? "border-accent bg-accent/15 text-accent"
                    : "border-border text-muted"
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                stopSelecting();
                setReviewing(true);
                window.scrollTo({ top: 0 });
              }}
              className="shrink-0 rounded-full border border-border px-3 py-1 text-muted"
            >
              {t("review.start")}
            </button>
            <button
              type="button"
              onClick={() => {
                stopSelecting();
                setShopPicking(true);
              }}
              className="shrink-0 rounded-full border border-border px-3 py-1 text-muted"
            >
              {t("shop.start")}
            </button>
            <button
              type="button"
              onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
              aria-pressed={selecting}
              className={`ml-auto shrink-0 rounded-full border px-3 py-1 ${
                selecting
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-border text-muted"
              }`}
            >
              {selecting ? t("select.done") : t("select.start")}
            </button>
            <button
              type="button"
              onClick={() => setShowDone((v) => !v)}
              className={`shrink-0 rounded-full border px-3 py-1 ${
                showDone ? "border-border text-muted" : "border-accent text-accent"
              }`}
            >
              {showDone ? t("list.hideDone") : t("list.onlyPending")}
            </button>
          </div>

          {items.length > 12 && (
            <input
              className="field mt-2"
              placeholder={t("list.search")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="search"
            />
          )}
          </>
        )}
      </header>

      {reviewing && !shopStore && (
        // Repaso: todo como fichas, por categorías en el orden de Ajustes.
        // Iluminado = hace falta (pendiente). Tocar alterna, con deshacer.
        <div className="flex flex-col gap-4 px-4 pt-3 pb-28">
          {dueItems.length > 0 && (
            // Lo que suele tocar por estas fechas y está tachado: arriba, para
            // no tener que buscarlo. Tocar lo marca como que hace falta.
            <section data-testid="review-due">
              <h2 className="mb-1.5 text-xs font-medium tracking-wide text-warm uppercase">
                ✨ {t("pattern.title")}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {dueItems.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    aria-pressed={false}
                    aria-label={t("review.toggle", { name: it.name })}
                    onClick={() => toggleDone(it)}
                    className="flex flex-col items-start rounded-xl border border-warm/70 bg-warm/10 px-3 py-1.5 text-left"
                  >
                    <span className="text-[15px]">{it.name}</span>
                    <span className="text-[11px] text-warm">{dueText(dueOf(it)!)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {reviewGroups.map((g) => (
            <section key={g.key}>
              <h2 className="mb-1.5 text-xs font-medium tracking-wide text-muted uppercase">
                {groupLabel(g.key)}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {g.items.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    aria-pressed={!it.done}
                    aria-label={t("review.toggle", { name: it.name })}
                    onClick={() => toggleDone(it)}
                    className={`rounded-xl border px-3 py-1.5 text-[15px] ${
                      !it.done
                        ? "border-accent bg-accent/20 text-accent"
                        : dueOf(it)
                          ? "border-warm/70 bg-warm/10 text-text"
                          : "border-border bg-surface text-text"
                    }`}
                  >
                    {dueOf(it) && "✨ "}
                    {it.name}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {!reviewing && visible.length === 0 && (
        <p className="px-4 py-16 text-center text-sm text-muted">
          {t("list.empty")}
        </p>
      )}

      {!(reviewing && !shopStore) && groups.map((g) => {
        const groupTotal = sumPending(g.items);
        return (
          <section key={g.key}>
            {g.label && (
              <h2
                ref={setRowRef(`head:${g.key}`)}
                className={`sticky top-[var(--header-h,9rem)] z-10 flex items-center gap-2 bg-surface-2 px-4 py-1.5 text-xs font-medium tracking-wide text-muted uppercase ${
                  g.items.length === 0 ? "opacity-40" : ""
                }`}
              >
                {selecting && g.items.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => toggleSelected(g.items.map((i) => i.id))}
                    aria-label={t("select.group", { name: groupLabel(g.label) })}
                    className="flex min-w-0 items-center gap-2 uppercase"
                  >
                    <span
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] ${
                        g.items.every((i) => selected.has(i.id))
                          ? "border-accent bg-accent text-[#05121f]"
                          : "border-border"
                      }`}
                    >
                      {g.items.every((i) => selected.has(i.id)) ? "✓" : ""}
                    </span>
                    <span className="truncate">{groupLabel(g.label)}</span>
                  </button>
                ) : (
                  <span className="truncate">{groupLabel(g.label)}</span>
                )}
                {g.items.length > 0 && g.key !== EN_CARRO && (
                  <span className="normal-case opacity-60">
                    {g.items.filter((i) => !i.done).length}/{g.items.length}
                  </span>
                )}
                {anyPrice && groupTotal > 0 && (
                  <span className="ml-auto normal-case opacity-60">
                    {t("list.groupTotal", {
                      amount: formatMoney(groupTotal, me.currency, lang),
                    })}
                  </span>
                )}
              </h2>
            )}
            <ul>
              {g.items.map((it) => {
                const myIndex = flatIndex++;
                return (
                  <li
                    key={rowKey(g.key, it.id)}
                    ref={setRowRef(rowKey(g.key, it.id))}
                    data-item={it.id}
                    className={`border-b border-border/70 transition-colors ${
                      dragId === it.id && dragFrom === g.key ? "opacity-30" : ""
                    } ${
                      armed === it.id || flash?.id === it.id || (selecting && selected.has(it.id))
                        ? "bg-accent/10"
                        : ""
                    }`}
                  >
                    {dropIndicator(myIndex)}
                    <div
                      className={`flex items-center gap-2 px-4 ${
                        // En la tienda, filas más altas para acertar con el pulgar.
                        shopStore ? "py-4 text-lg" : "py-2.5"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (selecting) {
                            toggleSelected([it.id]);
                            return;
                          }
                          // Tras un gesto armado, el toggle ya lo hizo holdEnd.
                          if (swallowClick.current) {
                            swallowClick.current = false;
                            return;
                          }
                          toggleDone(it);
                        }}
                        onPointerDown={(e) => !selecting && holdStart(e, it.id)}
                        onPointerMove={holdMove}
                        onPointerUp={() => !selecting && void holdEnd(it.id)}
                        onPointerCancel={cancelHold}
                        // Safari abre el menú de selección al mantener pulsado.
                        onContextMenu={(e) => e.preventDefault()}
                        aria-label={
                          selecting ? t("select.toggle", { name: it.name }) : undefined
                        }
                        aria-pressed={selecting ? selected.has(it.id) : undefined}
                        className="flex min-w-0 flex-1 touch-pan-y items-center gap-3 text-left select-none [-webkit-touch-callout:none]"
                      >
                        {selecting ? (
                          // Casilla cuadrada para que no se confunda con «comprado».
                          <span
                            className={`grid h-5 w-5 shrink-0 place-items-center rounded border text-[11px] ${
                              selected.has(it.id)
                                ? "border-accent bg-accent text-[#05121f]"
                                : "border-border"
                            }`}
                          >
                            {selected.has(it.id) ? "✓" : ""}
                          </span>
                        ) : (
                          <span
                            className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] ${
                              it.done
                                ? "border-accent bg-accent text-[#05121f]"
                                : "border-border"
                            }`}
                          >
                            {it.done ? "✓" : ""}
                          </span>
                        )}

                        {it.photo_key && (
                          // Tocar la miniatura la amplía en vez de marcar el
                          // artículo (salvo en modo selección).
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/api/photos/${it.photo_key}`}
                            alt={selecting ? "" : t("photo.enlarge")}
                            loading="lazy"
                            onPointerDown={(e) => !selecting && e.stopPropagation()}
                            onClick={(e) => {
                              if (selecting) return;
                              e.stopPropagation();
                              setViewingPhoto(it.photo_key);
                            }}
                            className={`h-9 w-9 shrink-0 rounded-md object-cover ${
                              it.done ? "opacity-40" : ""
                            }`}
                          />
                        )}

                        <span className="min-w-0 flex-1">
                          <span
                            className={`block truncate ${
                              it.done ? "text-muted line-through" : ""
                            }`}
                          >
                            {it.name}
                            {it.qty && (
                              <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 align-middle text-xs text-muted">
                                {it.qty}
                              </span>
                            )}
                          </span>
                          {armed === it.id ? (
                            <span className="block truncate text-xs text-accent">
                              {t("list.releaseToNotify")}
                            </span>
                          ) : flash?.id === it.id ? (
                            <span className="block truncate text-xs text-accent">
                              {t(flash.key)}
                            </span>
                          ) : (
                            (it.note || alsoIn(it, g.key)) && (
                              <span className="block truncate text-xs text-muted">
                                {[it.note, alsoIn(it, g.key)].filter(Boolean).join(" · ")}
                              </span>
                            )
                          )}
                        </span>

                        {shownPrice(it).value !== null && (
                          <span
                            className={`shrink-0 text-xs tabular-nums ${
                              it.done ? "text-muted/50" : "text-muted"
                            }`}
                            title={
                              shownPrice(it).fromHistory
                                ? t("price.medianOf", {
                                    n: priceStats[nameKey(it.name)].n,
                                  })
                                : undefined
                            }
                          >
                            {/* ≈ = mediana de varias compras, no un precio fijo */}
                            {shownPrice(it).fromHistory && "≈"}
                            {formatMoney(shownPrice(it).value!, me.currency, lang)}
                          </span>
                        )}
                      </button>

                      {!selecting && (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditing(it)}
                            aria-label={t("item.editAria", { name: it.name })}
                            className="shrink-0 px-1.5 py-1 text-accent"
                          >
                            ✎
                          </button>

                          {!shopStore && (
                            <span
                              role="button"
                              tabIndex={0}
                              aria-label={t("drag.handle", { name: it.name })}
                              onPointerDown={(e) => startDrag(e, it.id, g.key)}
                              className="shrink-0 cursor-grab touch-none px-1 py-1 text-lg leading-none text-muted select-none"
                            >
                              ⠿
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {dropAt?.groupKey === g.key && dropIndicator(flatIndex)}
          </section>
        );
      })}

      {draggedItem && (
        <div
          className="pointer-events-none fixed left-1/2 z-50 w-[min(28rem,90vw)] -translate-x-1/2 rounded-lg border border-accent bg-surface px-4 py-2.5 shadow-lg"
          style={{ top: dragY - 20 }}
        >
          <span className="truncate text-sm">{draggedItem.name}</span>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`pointer-events-none fixed inset-x-0 z-40 px-3 ${
            selecting ? "bottom-40" : "bottom-[max(1rem,env(safe-area-inset-bottom))]"
          }`}
        >
          <div className="pointer-events-auto mx-auto flex w-full max-w-md items-center gap-3 rounded-xl bg-surface-2 px-4 py-3 text-sm shadow-lg">
            <span className="min-w-0 flex-1 truncate">{toast.msg}</span>
            <button type="button" className="shrink-0 font-semibold text-accent" onClick={runUndo}>
              {t("undo.action")}
            </button>
          </div>
        </div>
      )}

      {selecting && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <div className="mx-auto flex w-full max-w-xl flex-col gap-2">
            <div className="flex items-center gap-2 text-sm">
              <span className="flex-1 truncate">
                {bulkMsg ?? t("select.count", { n: selected.size })}
              </span>
              <button
                type="button"
                className="text-accent"
                onClick={() => {
                  setBulkMsg(null);
                  setSelected(
                    selected.size === visible.length
                      ? new Set()
                      : new Set(visible.map((i) => i.id)),
                  );
                }}
              >
                {selected.size === visible.length && visible.length > 0
                  ? t("select.none")
                  : t("select.all")}
              </button>
            </div>
            <div className="flex gap-2">
              {/* value fijo en "": el select vuelve a su rótulo tras cada cambio. */}
              <select
                className="field"
                value=""
                disabled={selected.size === 0}
                aria-label={t("select.setCategory")}
                onChange={(e) => void bulkCategory(e.target.value)}
              >
                <option value="" disabled>
                  {t("select.setCategory")}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                <option value={SIN_CATEGORIA}>{t("category.none")}</option>
                <option value={NUEVA}>{t("category.new")}</option>
              </select>
              <select
                className="field"
                value=""
                disabled={selected.size === 0}
                aria-label={t("select.setStore")}
                onChange={(e) => void bulkStore(e.target.value)}
              >
                <option value="" disabled>
                  {t("select.setStore")}
                </option>
                {stores.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
                <option value={SIN_SUPER}>{t("store.none")}</option>
                <option value={NUEVA}>{t("store.new")}</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {viewingPhoto && (
        <PhotoViewer
          src={`/api/photos/${viewingPhoto}`}
          onClose={() => setViewingPhoto(null)}
        />
      )}

      {editing && (
        <ItemSheet
          item={items.find((i) => i.id === editing.id) ?? editing}
          stores={stores}
          categories={categories}
          currency={me.currency}
          onClose={() => setEditing(null)}
          onSave={(patch) => patchItem(editing.id, patch)}
          onDelete={() => deleteItem(editing.id)}
          onCreateStore={createStore}
          onCreateCategory={createCategory}
          onNotify={() => notifyAbout(editing.id)}
          offline={offline}
          history={priceStats[nameKey((items.find((i) => i.id === editing.id) ?? editing).name)]}
        />
      )}

      {shopPicking && (
        <Sheet title={t("shop.pick")} onClose={() => setShopPicking(false)}>
          {stores.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">{t("shop.noStores")}</p>
          ) : (
            <div className="flex flex-col gap-2">
              {stores.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className="btn justify-start py-3 text-left text-base"
                  onClick={() => {
                    setShopId(st.id);
                    setShopPicking(false);
                    window.scrollTo({ top: 0 });
                  }}
                >
                  🛒 {st.name}
                  <span className="ml-auto text-sm text-muted">
                    {items.filter((i) => !i.done && i.store_ids.includes(st.id)).length || ""}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Sheet>
      )}

      {shopLeaving && shopStore && (
        <Sheet
          title={t("shop.exitTitle", { n: shopPending.length })}
          onClose={() => setShopLeaving(false)}
        >
          <p className="mb-3 text-sm text-muted">
            {t("shop.exitHelp", { store: shopStore.name })}
          </p>
          <ul className="mb-4 flex flex-wrap gap-1.5">
            {shopPending.map((i) => (
              <li key={i.id} className="rounded-full bg-surface-2 px-3 py-1 text-sm">
                {i.name}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2">
            {stores
              .filter((st) => st.id !== shopStore.id)
              .map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className="btn"
                  onClick={() => finishShop({ moveTo: st.id })}
                >
                  {t("shop.moveTo", { store: st.name })}
                </button>
              ))}
            <button type="button" className="btn" onClick={() => finishShop("unassign")}>
              {t("shop.unassign", { store: shopStore.name })}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => finishShop("keep")}>
              {t("shop.keep")}
            </button>
          </div>
        </Sheet>
      )}

      {receiptOpen && (
        <ReceiptSheet
          items={items}
          stores={stores}
          currency={me.currency}
          onApply={applyReceipt}
          onLearn={(learned) => void json("POST", "/api/receipt-aliases", learned)}
          onClose={() => setReceiptOpen(false)}
        />
      )}

      {frequentOpen && (
        <FrequentSheet
          products={products}
          pendingNames={items.filter((i) => !i.done).map((i) => i.name)}
          detail={productDetail}
          onAdd={addProducts}
          onForget={forgetProduct}
          onClose={() => setFrequentOpen(false)}
        />
      )}

      {menuOpen && (
        <MenuSheet
          me={me}
          stores={stores}
          categories={categories}
          doneCount={doneCount}
          onClose={() => setMenuOpen(false)}
          onCreateStore={createStore}
          onRenameStore={renameStore}
          onDeleteStore={deleteStore}
          onMoveStore={moveStore}
          onCreateCategory={createCategory}
          onRenameCategory={renameCategory}
          onDeleteCategory={deleteCategory}
          onMoveCategory={moveCategory}
          onClearDone={clearDone}
          onSetCurrency={setCurrency}
          onLogout={logout}
          onOpenReceipt={() => {
            setMenuOpen(false);
            setReceiptOpen(true);
          }}
          onCopyList={copyListNames}
        />
      )}
    </main>
  );
}
