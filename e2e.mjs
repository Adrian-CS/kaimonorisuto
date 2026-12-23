import { chromium } from "playwright";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Tiene que coincidir con SIGNUP_CODE de .dev.vars (el workflow lo pone).
const SIGNUP_CODE = process.env.SIGNUP_CODE ?? "e2e-signup";
const TMP = path.join(os.tmpdir(), "lista-compra-e2e");
const SHOTS = path.join(TMP, "shots");
const MARCA = path.join(TMP, "marca.png");

const BASE = "http://localhost:8787";
fs.mkdirSync(SHOTS, { recursive: true });
// Imagen de prueba para el campo de foto, por si no está ya ahí.
if (!fs.existsSync(MARCA))
  fs.writeFileSync(
    MARCA,
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ),
  );

// Etiquetas visibles en cada idioma (deben coincidir con lib/i18n.ts).
const S = {
  es: {
    accept: "es-ES,es;q=0.9",
    tabNew: "Crear lista",
    tabJoin: "Unirme",
    name: "Tu nombre",
    household: "Nombre de la casa (opcional)",
    invite: "Código de invitación",
    signup: "Código de alta",
    email: "Email",
    password: "Contraseña",
    submitNew: "Crear lista",
    submitJoin: "Unirme a la lista",
    add: "Añadir artículo…",
    settings: "Ajustes",
    storeName: "Nombre del supermercado",
    alsoIn: (n) => `también en ${n}`,
    shopStart: "🛒 En la tienda",
    undo: "Deshacer",
    receiptOpen: "🧾 Pegar precios",
    receiptReview: "Revisar",
    receiptSave: /^Guardar \d+ precios$/,
    copyList: "Copiar mi lista",
    copied: "Lista copiada",
    receiptItem: (n) => `Artículo para ${n}`,
    receiptAddNew: "+ Añadir a la lista (ya comprado)",
    receiptSearch: "Buscar en la lista…",
    review: "Repaso",
    reviewDone: "Listo",
    reviewToggle: (n) => `${n}: hace falta`,
    shopExit: "Salir",
    inCart: "En el carro",
    shopUnassign: (n) => `Quitarles ${n}`,
    frequent: "Lo de siempre",
    frequentPick: (n) => `Elegir ${n}`,
    frequentAdd: /^Añadir \(/,
    frequentForget: (n) => `Olvidar ${n}`,
    enlarge: "Ver foto en grande",
    viewer: "Foto del artículo",
    categoryName: "Nombre de la categoría",
    selectStart: "Seleccionar",
    selectDone: "Listo",
    selectToggle: (n) => `Seleccionar ${n}`,
    setCategory: "Poner categoría…",
    setStore: "Poner súper…",
    categoryB: "Bebidas",
    addBtn: "Añadir",
    close: "Cerrar",
    delete: "Borrar",
    editItem: (n) => `Editar ${n}`,
    showExtra: "+ Precio, cantidad, categoría y nota",
    qty: "Cantidad (2, 500 g, 1 pack…)",
    category: "Categoría",
    note: "Nota (la del tapón azul…)",
    save: "Guardar",
    groupStore: "Supermercado",
    groupCategory: "Categoría",
    noStore: "Sin supermercado",
    hideDone: "Ocultar comprados",
    onlyPending: "Solo pendientes",
    clearDone: /Borrar los comprados/,
    langOther: "日本語",
    qtyValue: "2 botes",
    categoryValue: "Desayuno",
    noteValue: "La grande, no la de avellana light",
    storeA: "Mercadona",
    storeB: "Seiyu",
    price: "Precio orientativo",
    showExtraLabel: "+ Precio, cantidad, categoría y nota",
    bellOff: "Añadir en silencio",
    bellOn: "Avisar al añadir",
    notifyItem: "Avisar a la otra persona",
    notifyNoOthers: "Nadie tiene las notificaciones activadas.",
    releaseToNotify: "Soltar para avisar",
    dragHandle: (n) => `Mover ${n}`,
    notifications: "Notificaciones",
    priceShown: "1234 ¥",
    alreadyIn: "Ya está en la lista",
    priceEur: "12,34 €",
    langOtherCode: "ja",
    langSelf: "Español",
    badCredentials: "Email o contraseña incorrectos",
  },
  ja: {
    accept: "ja-JP,ja;q=0.9",
    tabNew: "リストを作る",
    tabJoin: "参加する",
    name: "お名前",
    household: "リストの名前（任意）",
    invite: "招待コード",
    signup: "登録コード",
    email: "メールアドレス",
    password: "パスワード",
    submitNew: "リストを作る",
    submitJoin: "リストに参加する",
    add: "商品を追加…",
    settings: "設定",
    storeName: "お店の名前",
    alsoIn: (n) => `${n}にもあります`,
    shopStart: "🛒 買い物中",
    undo: "元に戻す",
    receiptOpen: "🧾 値段を貼り付け",
    receiptReview: "確認する",
    receiptSave: /^\d+件の値段を保存$/,
    copyList: "リストをコピー",
    copied: "コピーしました",
    receiptItem: (n) => `${n}の商品`,
    receiptAddNew: "＋ リストに追加（購入済み）",
    receiptSearch: "リストから検索…",
    review: "見直し",
    reviewDone: "完了",
    reviewToggle: (n) => `${n}：必要`,
    shopExit: "終了",
    inCart: "カゴの中",
    shopUnassign: (n) => `${n}を外す`,
    frequent: "いつもの",
    frequentPick: (n) => `${n}を選択`,
    frequentAdd: /^追加（/,
    frequentForget: (n) => `${n}を削除`,
    enlarge: "写真を大きく表示",
    viewer: "商品の写真",
    categoryName: "カテゴリの名前",
    selectStart: "選択",
    selectDone: "完了",
    selectToggle: (n) => `${n}を選択`,
    setCategory: "カテゴリを設定…",
    setStore: "お店を設定…",
    categoryB: "飲み物",
    addBtn: "追加",
    close: "閉じる",
    delete: "削除",
    editItem: (n) => `${n}を編集`,
    showExtra: "＋ 値段・数量・カテゴリ・メモ",
    qty: "数量（2、500g、1パックなど）",
    category: "カテゴリ",
    note: "メモ（青いキャップのやつ など）",
    save: "保存",
    groupStore: "お店",
    groupCategory: "カテゴリ",
    noStore: "お店なし",
    hideDone: "購入済みを隠す",
    onlyPending: "未購入のみ",
    clearDone: /購入済みを削除/,
    langOther: "Español",
    qtyValue: "2本",
    categoryValue: "朝ごはん",
    noteValue: "大きいほう、ヘーゼルナッツのじゃないやつ",
    storeA: "西友",
    storeB: "オーケー",
    price: "だいたいの値段",
    showExtraLabel: "＋ 値段・数量・カテゴリ・メモ",
    bellOff: "知らせずに追加",
    bellOn: "追加したら知らせる",
    notifyItem: "相手に知らせる",
    notifyNoOthers: "相手はまだ通知を有効にしていません。",
    releaseToNotify: "離すと知らせます",
    dragHandle: (n) => `${n}を移動`,
    notifications: "通知",
    priceShown: "￥1,234",
    alreadyIn: "もうリストにあります",
    priceEur: "€12.34",
    langOtherCode: "es",
    langSelf: "日本語",
    badCredentials: "メールアドレスかパスワードが違います",
  },
  en: {
    accept: "en-US,en;q=0.9",
    tabNew: "New list",
    tabJoin: "Join",
    name: "Your name",
    household: "Household name (optional)",
    invite: "Invite code",
    signup: "Sign-up code",
    email: "Email",
    password: "Password",
    submitNew: "Create list",
    submitJoin: "Join the list",
    add: "Add item…",
    settings: "Settings",
    storeName: "Store name",
    alsoIn: (n) => `also at ${n}`,
    shopStart: "🛒 At the store",
    undo: "Undo",
    receiptOpen: "🧾 Paste prices",
    receiptReview: "Check prices",
    receiptSave: /^Save \d+ prices$/,
    copyList: "Copy my list",
    copied: "List copied",
    receiptItem: (n) => `Item for ${n}`,
    receiptAddNew: "+ Add to the list (already bought)",
    receiptSearch: "Search the list…",
    review: "Review",
    reviewDone: "Done",
    reviewToggle: (n) => `${n}: needed`,
    shopExit: "Exit",
    inCart: "In the cart",
    shopUnassign: (n) => `Remove ${n} from them`,
    frequent: "The usual",
    frequentPick: (n) => `Pick ${n}`,
    frequentAdd: /^Add \(/,
    frequentForget: (n) => `Forget ${n}`,
    enlarge: "View photo",
    viewer: "Item photo",
    categoryName: "Category name",
    selectStart: "Select",
    selectDone: "Done",
    selectToggle: (n) => `Select ${n}`,
    setCategory: "Set category…",
    setStore: "Set store…",
    categoryB: "Drinks",
    addBtn: "Add",
    close: "Close",
    delete: "Delete",
    editItem: (n) => `Edit ${n}`,
    showExtra: "+ Price, quantity, category and note",
    qty: "Quantity (2, 500 g, 1 pack…)",
    category: "Category",
    note: "Note (the one with the blue cap…)",
    save: "Save",
    groupStore: "Store",
    groupCategory: "Category",
    noStore: "No store",
    hideDone: "Hide bought",
    onlyPending: "To buy only",
    clearDone: /Delete bought items/,
    langOther: "Español",
    langOtherCode: "es",
    langSelf: "English",
    qtyValue: "2 jars",
    categoryValue: "Breakfast",
    noteValue: "The big one, not the light hazelnut one",
    storeA: "Tesco",
    storeB: "Seiyu",
    price: "Approximate price",
    showExtraLabel: "+ Price, quantity, category and note",
    bellOff: "Add quietly",
    bellOn: "Notify when adding",
    notifyItem: "Notify the other person",
    notifyNoOthers: "Nobody has notifications turned on.",
    releaseToNotify: "Release to notify",
    dragHandle: (n) => `Move ${n}`,
    notifications: "Notifications",
    priceShown: "¥1,234",
    alreadyIn: "Already on the list",
    priceEur: "€12.34",
    badCredentials: "Wrong email or password",
  },
};

const ITEMS = ["Nutella", "Papel Albal", "人参", "Fanta limón", "Sprite"];

let failures = 0;

async function main() {
  // En el contenedor el navegador vive en una ruta fija; fuera de él, deja que
  // Playwright use el que tenga instalado.
  const fixed = "/opt/pw-browsers/chromium";
  const browser = await chromium.launch(
    fs.existsSync(fixed) ? { executablePath: fixed } : {},
  );

  for (const lang of ["es", "ja", "en"]) {
    console.log(`\n=== ${lang} ===`);
    await run(browser, lang, S[lang]);
  }

  await browser.close();
  if (failures) {
    console.error(`\n${failures} pasos fallidos.`);
    process.exitCode = 1;
  } else {
    console.log("\nTodo en verde.");
  }
}

async function run(browser, lang, s) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: { es: "es-ES", ja: "ja-JP", en: "en-US" }[lang],
    extraHTTPHeaders: { "Accept-Language": s.accept },
  });
  ctx.setDefaultTimeout(8000);
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => {
    // Sin red, el navegador avisa de cada petición fallida: es lo esperado
    // en el paso sin conexión, no un error de la app.
    if (m.type() === "error" && !/ERR_INTERNET_DISCONNECTED|Failed to fetch/.test(m.text()))
      errors.push("console: " + m.text() + (m.location()?.url ? ` (${m.location().url})` : ""));
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("dialog", (d) => d.accept());

  const step = async (name, fn) => {
    process.stdout.write(`▶ ${name}… `);
    try {
      await fn();
      console.log("ok");
    } catch (e) {
      console.log("FALLO");
      console.error("  " + e.message.split("\n")[0]);
      await page.screenshot({
        path: `${SHOTS}/error-${lang}-${name.replace(/\W+/g, "-")}.png`,
      });
      failures++;
      // Deja la UI en un estado limpio para que un fallo no arrastre a los demás.
      await ctx.setOffline(false).catch(() => {});
      try {
        const overlay = page.locator("div.fixed.inset-0");
        if (await overlay.count())
          await page
            .getByRole("button", { name: s.close, exact: true })
            .click({ timeout: 2000 });
      } catch {
        /* nada que cerrar */
      }
    }
  };

  const stamp = Date.now();

  await step("idioma detectado por el navegador", async () => {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    const htmlLang = await page.getAttribute("html", "lang");
    if (htmlLang !== lang) throw new Error(`<html lang> = ${htmlLang}`);
    await page.waitForSelector(`text=${s.tabNew}`);
    await page.screenshot({ path: `${SHOTS}/${lang}-00-login.png` });
  });

  await step("registro", async () => {
    await page.getByRole("button", { name: s.tabNew }).first().click();
    await page.getByPlaceholder(s.name).fill("Adrian");
    await page.getByPlaceholder(s.household).fill("Nerima");
    await page.getByPlaceholder(s.signup).fill(SIGNUP_CODE);
    await page.getByPlaceholder(s.email).fill(`a+${lang}${stamp}@test.com`);
    await page.getByPlaceholder(s.password).fill("contrasena123");
    await page.getByRole("button", { name: s.submitNew }).last().click();
    await page.waitForURL(`${BASE}/`, { timeout: 15000 });
    await page.waitForSelector("text=Nerima");
  });

  await step("añadir artículos", async () => {
    for (const n of ITEMS) {
      await page.getByPlaceholder(s.add).fill(n);
      await page.getByPlaceholder(s.add).press("Enter");
      await page.waitForTimeout(250);
    }
    const c = await page.locator("main ul li").count();
    if (c !== ITEMS.length) throw new Error(`esperaba ${ITEMS.length}, hay ${c}`);
  });

  await step("marcar comprado", async () => {
    await page
      .locator("main ul li")
      .filter({ hasText: "Sprite" })
      .getByRole("button")
      .first()
      .click();
    await page.waitForTimeout(400);
    await page.waitForSelector(".line-through");
  });

  await step("crear supermercados y categorías", async () => {
    await page.getByRole("button", { name: s.settings }).click();
    // Número de versión al pie de Ajustes.
    const version = await page.getByTestId("version").textContent();
    if (!/^v \S+$/.test(version?.trim() ?? "")) throw new Error(`versión: ${version}`);
    for (const name of [s.storeA, s.storeB]) {
      await page.getByPlaceholder(s.storeName).fill(name);
      await page.getByRole("button", { name: s.addBtn, exact: true }).first().click();
      await page.waitForTimeout(400);
    }
    for (const name of [s.categoryValue, s.categoryB]) {
      await page.getByPlaceholder(s.categoryName).fill(name);
      await page.getByRole("button", { name: s.addBtn, exact: true }).nth(1).click();
      await page.waitForTimeout(400);
    }
    await page.screenshot({ path: `${SHOTS}/${lang}-02-ajustes.png` });
    await page.getByRole("button", { name: s.close, exact: true }).click();
  });

  await step("editar artículo: tienda, foto y campos opcionales", async () => {
    await page.getByRole("button", { name: s.editItem("Nutella") }).click();
    await page
      .locator("[data-sheet-panel]")
      .getByRole("button", { name: s.storeA, exact: true })
      .click();
    // Dos campos: cámara (con capture) y álbum (sin él).
    const camera = page.locator('[data-photo-input="camera"]');
    const album = page.locator('[data-photo-input="album"]');
    if ((await camera.getAttribute("capture")) !== "environment")
      throw new Error("el botón de cámara no abre la cámara");
    if ((await album.getAttribute("capture")) !== null)
      throw new Error("el botón de álbum fuerza la cámara");
    await album.setInputFiles(MARCA);
    await page.waitForSelector('img[src^="/api/photos/"]', { timeout: 20000 });
    await page.getByRole("button", { name: s.showExtraLabel }).click();
    await page.getByPlaceholder(s.price).fill("1234");
    await page.getByPlaceholder(s.qty).fill(s.qtyValue);
    await page
      .getByLabel(s.category, { exact: true })
      .selectOption({ label: s.categoryValue });
    await page.getByPlaceholder(s.note).fill(s.noteValue);
    await page.screenshot({ path: `${SHOTS}/${lang}-03-editor.png` });
    await page.getByRole("button", { name: s.save }).click();
    await page.waitForTimeout(600);
    await page.waitForSelector(`text=${s.qtyValue}`);
  });

  await step("tocar la miniatura amplía la foto sin marcar el artículo", async () => {
    const row = page.locator("main ul li", { hasText: "Nutella" }).first();
    const wasDone = await row.locator(".line-through").count();
    await row.getByRole("img", { name: s.enlarge }).click();
    const viewer = page.getByRole("dialog", { name: s.viewer });
    await viewer.waitFor();
    // Doble toque amplía.
    const img = viewer.locator("img");
    const box = await img.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(300);
    const tf = await img.evaluate((el) => el.style.transform);
    if (!tf.includes("scale(2.5)")) throw new Error(`no amplía: ${tf}`);
    await page.screenshot({ path: `${SHOTS}/${lang}-06-visor.png` });
    await page.keyboard.press("Escape");
    await viewer.waitFor({ state: "detached" });
    if ((await row.locator(".line-through").count()) !== wasDone)
      throw new Error("tocar la foto ha marcado el artículo");
    // Un toque suelto, sin zoom, lo cierra.
    await row.getByRole("img", { name: s.enlarge }).click();
    await viewer.waitFor();
    await viewer.locator("img").click();
    await viewer.waitFor({ state: "detached", timeout: 2000 });
  });

  await step("en la ficha, tocar la foto la amplía y Escape no cierra la ficha", async () => {
    await page.getByRole("button", { name: s.editItem("Nutella") }).click();
    await page
      .locator("[data-sheet-panel]")
      .getByRole("button", { name: s.enlarge })
      .click();
    const viewer = page.getByRole("dialog", { name: s.viewer });
    await viewer.waitFor();
    await page.keyboard.press("Escape");
    await viewer.waitFor({ state: "detached" });
    await page.getByRole("button", { name: s.save }).waitFor();
    await page.getByRole("button", { name: s.close, exact: true }).click();
  });

  await step("la foto se sirve desde R2", async () => {
    const src = await page
      .locator('main img[src^="/api/photos/"]')
      .first()
      .getAttribute("src");
    const res = await page.request.get(BASE + src);
    if (!res.ok()) throw new Error(`GET ${src} -> ${res.status()}`);
    if (!res.headers()["content-type"]?.startsWith("image/"))
      throw new Error("content-type inesperado");
  });

  await step("agrupar por supermercado", async () => {
    await page.getByRole("button", { name: s.groupStore, exact: true }).click();
    await page.waitForTimeout(300);
    await page.waitForSelector(`text=${s.storeA}`);
    await page.waitForSelector(`text=${s.noStore}`);
    await page.screenshot({ path: `${SHOTS}/${lang}-01-lista.png` });
  });

  await step("agrupar por categoría", async () => {
    await page.getByRole("button", { name: s.groupCategory, exact: true }).click();
    await page.waitForTimeout(300);
    await page.waitForSelector(`text=${s.categoryValue}`);
    await page.getByRole("button", { name: s.groupStore, exact: true }).click();
  });

  await step("ocultar comprados", async () => {
    await page.getByRole("button", { name: s.hideDone }).click();
    await page.waitForTimeout(300);
    const c = await page.locator("main ul li").count();
    if (c !== ITEMS.length - 1) throw new Error(`esperaba 4 visibles, hay ${c}`);
    await page.getByRole("button", { name: s.onlyPending }).click();
  });

  await step("persistencia tras recargar", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector("text=Nutella");
    await page.waitForSelector('main img[src^="/api/photos/"]');
  });

  await step("precio en la fila y totales", async () => {
    await page.waitForSelector(`text=${s.priceShown}`);
    // total del grupo en la cabecera + total general en la cabecera de la app
    // Intl mete espacios duros; normalizamos antes de comparar.
    const norm = (x) => (x ?? "").replace(/\s/g, " ");
    const header = norm(await page.locator("main > header p").first().textContent());
    if (!header.includes(norm(s.priceShown)))
      throw new Error(`cabecera sin total: ${header}`);
  });

  await step("añadir lo que ya está no lo duplica", async () => {
    // Uno ya comprado (tachado), creado aquí para no tocar los demás.
    const name = "Tostadas";
    const tid = crypto.randomUUID();
    await page.request.post(`${BASE}/api/items`, { data: { id: tid, name } });
    await page.request.patch(`${BASE}/api/items/${tid}`, { data: { done: 1 } });
    await page.reload({ waitUntil: "networkidle" });
    const add = async () => {
      await page.getByPlaceholder(s.add).fill(name);
      await page.getByPlaceholder(s.add).press("Enter");
      await page.waitForTimeout(900);
    };
    const rows = () => page.locator("main ul li", { hasText: name });

    // Tachado: escribirlo otra vez lo destacha.
    await add();
    if ((await rows().count()) !== 1) throw new Error(`hay ${await rows().count()}`);
    const after = (await (await page.request.get(`${BASE}/api/snapshot`)).json()).items;
    if (after.filter((x) => x.name === name).length !== 1) throw new Error("se ha creado otro");
    if (after.find((x) => x.id === tid).done) throw new Error("sigue tachado");

    // Pendiente: no cambia nada y lo dice.
    await add();
    if ((await rows().count()) !== 1) throw new Error("duplicado estando pendiente");
    await rows().filter({ hasText: s.alreadyIn }).waitFor();
    await page.request.delete(`${BASE}/api/items/${tid}`);

    // Un artículo nuevo con un nombre ya comprado (como lo crearía otro
    // móvil) trae el precio recordado.
    const nut = (await (await page.request.get(`${BASE}/api/snapshot`)).json()).items.find(
      (x) => x.name === "Nutella",
    );
    const id = crypto.randomUUID();
    const res = await (await page.request.post(`${BASE}/api/items`, { data: { id, name: "Nutella" } })).json();
    if (res.price !== nut.price) throw new Error(`precio recordado: ${res.price} (esperaba ${nut.price})`);
    await page.request.delete(`${BASE}/api/items/${id}`);
    await page.reload({ waitUntil: "networkidle" });
  });

  await step("cambiar de moneda", async () => {
    await page.getByRole("button", { name: s.settings }).click();
    await page.getByRole("button", { name: "€ euro" }).click();
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: s.close, exact: true }).click();
    await page.waitForSelector(`text=${s.priceEur}`);
    // y de vuelta a yenes
    await page.getByRole("button", { name: s.settings }).click();
    await page.getByRole("button", { name: "¥ 円" }).click();
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: s.close, exact: true }).click();
    await page.waitForSelector(`text=${s.priceShown}`);
  });

  await step("arrastrar a otro supermercado", async () => {
    await page.getByRole("button", { name: s.groupStore, exact: true }).click();
    await page.waitForTimeout(300);

    const handle = page.getByRole("button", { name: s.dragHandle("Papel Albal") });
    const from = await handle.boundingBox();
    const targetRow = page.locator("main ul li", { hasText: "Nutella" }).first();
    const to = await targetRow.boundingBox();
    if (!from || !to) throw new Error("no encuentro las filas");

    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + 4, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(900);

    // Papel Albal tiene que haber acabado en el grupo de la primera tienda
    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const papel = snap.items.find((x) => x.name === "Papel Albal");
    if (!papel.store_ids.length) throw new Error("sigue sin supermercado tras arrastrarlo");
    await page.reload({ waitUntil: "networkidle" });
  });

  await step("cambiar categoría y tienda en bloque", async () => {
    await page.getByRole("button", { name: s.selectStart, exact: true }).click();
    for (const n of ["Fanta limón", "Sprite"])
      await page.getByRole("button", { name: s.selectToggle(n), exact: true }).click();
    await page.getByLabel(s.setCategory).selectOption({ label: s.categoryB });
    await page.getByLabel(s.setStore).selectOption({ label: s.storeB });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${SHOTS}/${lang}-05-seleccion.png` });
    await page.getByRole("button", { name: s.selectDone, exact: true }).click();

    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const storeB = snap.stores.find((x) => x.name === s.storeB)?.id;
    for (const n of ["Fanta limón", "Sprite"]) {
      const it = snap.items.find((x) => x.name === n);
      if (it?.category !== s.categoryB || JSON.stringify(it?.store_ids) !== JSON.stringify([storeB]))
        throw new Error(`${n} no ha cambiado: ${JSON.stringify(it)}`);
    }
    // El resto no se toca.
    const nutella = snap.items.find((x) => x.name === "Nutella");
    if (nutella?.category !== s.categoryValue)
      throw new Error("el cambio en bloque ha tocado otro artículo");
  });

  await step("renombrar una categoría la cambia en sus artículos", async () => {
    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const cat = snap.categories.find((c) => c.name === s.categoryB);
    const renamed = s.categoryB + "!";
    let res = await page.request.patch(`${BASE}/api/categories/${cat.id}`, {
      data: { name: renamed },
    });
    if (!res.ok()) throw new Error(`rename ${res.status()}`);
    let after = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    if (after.items.find((x) => x.name === "Sprite")?.category !== renamed)
      throw new Error("Sprite no tiene el nombre nuevo");
    // Chocar con otra categoría existente se rechaza.
    res = await page.request.patch(`${BASE}/api/categories/${cat.id}`, {
      data: { name: s.categoryValue.toUpperCase() },
    });
    if (res.status() !== 400) throw new Error(`esperaba 400, llega ${res.status()}`);
    // Y se deja como estaba.
    await page.request.patch(`${BASE}/api/categories/${cat.id}`, {
      data: { name: s.categoryB },
    });
    after = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    if (after.items.find((x) => x.name === "Sprite")?.category !== s.categoryB)
      throw new Error("no se ha deshecho el renombre");
  });

  await step("arrastrar a otra categoría", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: s.groupCategory, exact: true }).click();
    await page.waitForTimeout(300);
    const handle = page.getByRole("button", { name: s.dragHandle("Sprite") });
    const from = await handle.boundingBox();
    const targetRow = page.locator("main ul li", { hasText: "Nutella" }).first();
    const to = await targetRow.boundingBox();
    if (!from || !to) throw new Error("no encuentro las filas");
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + 4, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(900);
    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    if (snap.items.find((x) => x.name === "Sprite")?.category !== s.categoryValue)
      throw new Error("Sprite no ha cambiado de categoría al arrastrarlo");
    await page.getByRole("button", { name: s.groupStore, exact: true }).click();
  });

  await step("la hoja se queda visible con el teclado abierto", async () => {
    // Sustituimos visualViewport por uno controlable: es lo que encoge en el
    // móvil al abrirse el teclado (el viewport de layout no se entera).
    await page.evaluate(() => {
      const fake = new EventTarget();
      fake.height = window.innerHeight;
      fake.width = window.innerWidth;
      fake.offsetTop = 0;
      fake.offsetLeft = 0;
      fake.pageTop = 0;
      fake.pageLeft = 0;
      fake.scale = 1;
      Object.defineProperty(window, "visualViewport", {
        value: fake,
        configurable: true,
      });
      window.__vv = fake;
    });

    await page.getByRole("button", { name: s.editItem("Nutella") }).click();
    await page.waitForSelector("[data-sheet-panel]");

    // Teclado fuera: ~360 px visibles arriba del todo.
    const KEYBOARD_TOP = 360;
    await page.evaluate((h) => {
      window.__vv.height = h;
      window.__vv.dispatchEvent(new Event("resize"));
    }, KEYBOARD_TOP);
    await page.waitForTimeout(300);

    const overlay = await page.locator("[data-sheet-overlay]").boundingBox();
    if (Math.abs((overlay?.height ?? 0) - KEYBOARD_TOP) > 2)
      throw new Error(`el overlay mide ${overlay?.height}, esperaba ${KEYBOARD_TOP}`);

    const panel = await page.locator("[data-sheet-panel]").boundingBox();
    if (!panel) throw new Error("no encuentro la hoja");
    if (panel.y + panel.height > KEYBOARD_TOP + 2)
      throw new Error(
        `la hoja acaba en ${panel.y + panel.height}, tapada por el teclado`,
      );
    if (panel.height < 100) throw new Error(`la hoja quedó en ${panel.height}px`);

    // Los botones de guardar/borrar tienen que seguir siendo alcanzables.
    await page.getByRole("button", { name: s.save }).scrollIntoViewIfNeeded();
    const save = await page.getByRole("button", { name: s.save }).boundingBox();
    if (!save || save.y + save.height > KEYBOARD_TOP + 2)
      throw new Error("el botón de guardar queda fuera de la pantalla");

    await page.getByRole("button", { name: s.close, exact: true }).click();
    await page.reload({ waitUntil: "networkidle" });
  });

  await step("abrir la ficha no abre el teclado solo", async () => {
    await page.getByRole("button", { name: s.editItem("Nutella") }).click();
    await page.waitForSelector("[data-sheet-panel]");
    const focused = await page.evaluate(() => document.activeElement?.tagName);
    if (focused === "INPUT" || focused === "TEXTAREA")
      throw new Error(`se autoenfocó un ${focused}`);
    await page.getByRole("button", { name: s.close, exact: true }).click();
  });

  await step("la campana manda notify y se apaga sola", async () => {
    let sentNotify = null;
    const onReq = (req) => {
      if (req.method() === "POST" && req.url().endsWith("/api/items")) {
        try {
          sentNotify = JSON.parse(req.postData() ?? "{}").notify;
        } catch {
          sentNotify = "ilegible";
        }
      }
    };
    page.on("request", onReq);

    // por defecto, silencio
    await page.getByPlaceholder(s.add).fill("Silencioso");
    await page.getByPlaceholder(s.add).press("Enter");
    await page.waitForTimeout(700);
    if (sentNotify !== false) throw new Error(`por defecto mandó notify=${sentNotify}`);

    // con la campana encendida, avisa
    await page.getByRole("button", { name: s.bellOff }).click();
    await page.getByPlaceholder(s.add).fill("Con aviso");
    await page.getByPlaceholder(s.add).press("Enter");
    await page.waitForTimeout(700);
    if (sentNotify !== true) throw new Error(`con campana mandó notify=${sentNotify}`);

    // y vuelve a apagarse sola
    await page.waitForSelector(`[aria-label="${s.bellOff}"]`);
    page.off("request", onReq);
  });

  await step("API de push disponible", async () => {
    const res = await page.request.get(`${BASE}/api/push`);
    const data = await res.json();
    if (!data.enabled) throw new Error("push deshabilitado (¿faltan claves VAPID?)");
    if (!/^[A-Za-z0-9_-]{80,}$/.test(data.publicKey ?? ""))
      throw new Error(`clave pública rara: ${data.publicKey}`);
  });

  await step("un push a una suscripción muerta no rompe el alta", async () => {
    const fake = {
      endpoint: "https://fcm.googleapis.com/fcm/send/inexistente-de-prueba",
      keys: {
        p256dh:
          "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSvHc1FQ8kTmAg7_XGr_ZaOTBjbBhCM4Aw",
        auth: "8eDyX_uCN0XRhSbY5hs7Hg",
      },
      lang: "es",
    };
    const sub = await page.request.post(`${BASE}/api/push`, { data: fake });
    if (!sub.ok()) throw new Error(`no acepta la suscripción: ${sub.status()}`);

    // añadir con aviso debe seguir devolviendo 200 aunque el envío falle
    const res = await page.request.post(`${BASE}/api/items`, {
      data: { name: "Con push falso", notify: true },
    });
    if (!res.ok()) throw new Error(`POST /api/items -> ${res.status()}`);
    await page.request.delete(`${BASE}/api/push`, { data: {} });
  });

  await step("avisar de un artículo que ya está en la lista", async () => {
    // Sin artículo no hay aviso.
    const missing = await page.request.post(`${BASE}/api/items/no-existe/notify`);
    if (missing.status() !== 404)
      throw new Error(`artículo inexistente -> ${missing.status()}`);

    // Con artículo pero sin nadie suscrito, lo dice en vez de fingir que fue.
    const created = await page.request.post(`${BASE}/api/items`, {
      data: { name: "Para avisar" },
    });
    const { id } = await created.json();
    const res = await page.request.post(`${BASE}/api/items/${id}/notify`);
    if (!res.ok()) throw new Error(`POST notify -> ${res.status()}`);
    const data = await res.json();
    if (data.sent !== 0 || data.reason !== "no_devices")
      throw new Error(`esperaba no_devices, llegó ${JSON.stringify(data)}`);
  });

  await step("la campana de la hoja está conectada", async () => {
    await page.reload();
    await page.getByRole("button", { name: s.editItem("Para avisar") }).click();
    await page.waitForSelector("[data-sheet-panel]");
    await page.getByRole("button", { name: s.notifyItem }).click();
    // Nadie suscrito: debe salir el aviso, no un silencio ambiguo.
    await page.waitForSelector(`text=${s.notifyNoOthers}`, { timeout: 5000 });
    await page.getByRole("button", { name: s.close, exact: true }).click();
  });

  await step("mantener pulsado marca y avisa; soltar fuera lo aborta", async () => {
    await page.reload();
    const row = page.locator("main ul li").filter({ hasText: "Para avisar" });
    const box = await row.boundingBox();
    const cx = box.x + 40;
    const cy = box.y + box.height / 2;

    // Apartar el dedo antes de soltar no debe cambiar nada.
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.waitForSelector(`text=${s.releaseToNotify}`);
    await page.mouse.move(cx + 60, cy); // se pasa del margen: aborta
    await page.mouse.up();
    await page.waitForTimeout(500);
    if (await row.locator(".line-through").count())
      throw new Error("el gesto abortado marcó el artículo igualmente");

    // Soltar encima sí: marca y, sin nadie suscrito, lo dice.
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await page.waitForSelector(`text=${s.notifyNoOthers}`, { timeout: 5000 });
    await page.waitForSelector(".line-through");
  });

  await step("un toque normal sigue siendo solo toggle", async () => {
    let toggled = 0;
    const onReq = (req) => {
      if (req.method() === "POST" && req.url().includes("/notify")) toggled++;
    };
    page.on("request", onReq);
    const row = page.locator("main ul li").filter({ hasText: "Para avisar" });
    await row.getByRole("button").first().click();
    await page.waitForTimeout(600);
    page.off("request", onReq);
    if (toggled !== 0) throw new Error("un toque normal mandó un aviso");
  });

  let inviteCode = "";
  await step("código de invitación", async () => {
    await page.getByRole("button", { name: s.settings }).click();
    const btn = page.locator("button.font-mono");
    inviteCode = (await btn.textContent())?.trim() ?? "";
    if (!/^[A-Z0-9]{6}$/.test(inviteCode))
      throw new Error(`código raro: ${inviteCode}`);
  });

  await step("cambiar de idioma desde ajustes", async () => {
    await page.getByRole("button", { name: s.langOther }).click();
    await page.waitForTimeout(1200);
    const other = s.langOtherCode;
    const htmlLang = await page.getAttribute("html", "lang");
    if (htmlLang !== other) throw new Error(`<html lang> = ${htmlLang}`);
    await page.waitForSelector(`text=${S[other].settings}`);
    // vuelve al idioma original
    await page.getByRole("button", { name: s.langSelf, exact: true }).click();
    await page.waitForTimeout(1200);
    await page.getByRole("button", { name: s.close, exact: true }).click();
  });

  await step("la pareja se une con el código", async () => {
    const c2 = await browser.newContext({
      viewport: { width: 390, height: 844 },
      extraHTTPHeaders: { "Accept-Language": s.accept },
    });
    const p2 = await c2.newPage();
    await p2.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await p2.getByRole("button", { name: s.tabJoin, exact: true }).click();
    await p2.getByPlaceholder(s.name).fill("Pareja");
    await p2.getByPlaceholder(s.invite).fill(inviteCode);
    await p2.getByPlaceholder(s.email).fill(`p+${lang}${stamp}@test.com`);
    await p2.getByPlaceholder(s.password).fill("contrasena123");
    await p2.getByRole("button", { name: s.submitJoin }).click();
    await p2.waitForURL(`${BASE}/`, { timeout: 15000 });
    await p2.waitForSelector("text=Nutella");
    // Leer tickets con IA es solo para quien creó la casa.
    const ai2 = await (await p2.request.get(`${BASE}/api/receipt-ai`)).json();
    if (ai2.allowed) throw new Error("la segunda persona puede usar la IA");
    const post2 = await p2.request.post(`${BASE}/api/receipt-ai`, {
      multipart: { photo: { name: "t.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8]) } },
    });
    if (post2.status() !== 403) throw new Error(`IA sin permiso: ${post2.status()}`);
    // En local no hay Workers AI: para nadie (desplegado, sí para el creador).
    const ai1 = await (await page.request.get(`${BASE}/api/receipt-ai`)).json();
    if (ai1.allowed) throw new Error(`IA sin binding: ${JSON.stringify(ai1)}`);
    await c2.close();
  });

  await step("aislamiento entre casas", async () => {
    const c3 = await browser.newContext({
      extraHTTPHeaders: { "Accept-Language": s.accept },
    });
    const p3 = await c3.newPage();
    await p3.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await p3.getByRole("button", { name: s.tabNew }).first().click();
    await p3.getByPlaceholder(s.name).fill("Otro");
    await p3.getByPlaceholder(s.signup).fill(SIGNUP_CODE);
    await p3.getByPlaceholder(s.email).fill(`o+${lang}${stamp}@test.com`);
    await p3.getByPlaceholder(s.password).fill("contrasena123");
    await p3.getByRole("button", { name: s.submitNew }).last().click();
    await p3.waitForURL(`${BASE}/`, { timeout: 15000 });
    if (await p3.locator("text=Nutella").count())
      throw new Error("¡ve los artículos de otra casa!");

    const src = await page
      .locator('main img[src^="/api/photos/"]')
      .first()
      .getAttribute("src");
    const res = await p3.request.get(BASE + src);
    if (res.status() !== 404)
      throw new Error(`otra casa puede leer la foto: ${res.status()}`);
    await c3.close();
  });

  await step("sin sesión redirige a /login", async () => {
    const c4 = await browser.newContext();
    const p4 = await c4.newPage();
    await p4.goto(`${BASE}/`, { waitUntil: "networkidle" });
    if (!p4.url().endsWith("/login")) throw new Error(`url: ${p4.url()}`);
    const res = await p4.request.get(`${BASE}/api/snapshot`);
    if (res.status() !== 401) throw new Error(`snapshot: ${res.status()}`);
    await c4.close();
  });

  await step("error de login traducido", async () => {
    const c5 = await browser.newContext({
      extraHTTPHeaders: { "Accept-Language": s.accept },
    });
    const p5 = await c5.newPage();
    await p5.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await p5.getByPlaceholder(s.email).fill("nadie@test.com");
    await p5.getByPlaceholder(s.password).fill("malamala");
    await p5.getByRole("button", { name: S[lang].tabLogin ?? "" }).count();
    await p5.locator("form button").click();
    const msg = await p5.locator("p.text-danger").textContent({ timeout: 10000 });
    const expected = s.badCredentials;
    if (msg?.trim() !== expected) throw new Error(`mensaje: ${msg}`);
    await c5.close();
  });

  await step("nombres con tilde: «Ácido» y «ácido» son la misma categoría", async () => {
    const a = await (await page.request.post(`${BASE}/api/categories`, { data: { name: "Ácido" } })).json();
    const b = await (await page.request.post(`${BASE}/api/categories`, { data: { name: "ácido" } })).json();
    if (a.id !== b.id || b.name !== "Ácido") throw new Error(JSON.stringify({ a, b }));
    const st1 = await (await page.request.post(`${BASE}/api/stores`, { data: { name: "Ñam" } })).json();
    const st2 = await (await page.request.post(`${BASE}/api/stores`, { data: { name: "ñam" } })).json();
    if (st1.id !== st2.id) throw new Error("tiendas duplicadas por mayúsculas con tilde");
    await page.request.delete(`${BASE}/api/stores/${st1.id}`);
  });

  await step("renombrar a una categoría existente las junta (merge)", async () => {
    let snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const acido = snap.categories.find((c) => c.name === "Ácido");
    const sprite = snap.items.find((x) => x.name === "Sprite");
    await page.request.patch(`${BASE}/api/items/${sprite.id}`, { data: { category: "Ácido" } });
    const res = await page.request.patch(`${BASE}/api/categories/${acido.id}`, {
      data: { name: s.categoryValue.toUpperCase(), merge: true },
    });
    const body = await res.json();
    if (!body.merged) throw new Error(`no ha fusionado: ${JSON.stringify(body)}`);
    snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    if (snap.categories.some((c) => c.name === "Ácido"))
      throw new Error("la categoría fusionada sigue existiendo");
    if (snap.items.find((x) => x.name === "Sprite").category !== s.categoryValue)
      throw new Error("Sprite no ha pasado a la otra categoría");
  });

  await step("añadir con un id de cliente es idempotente", async () => {
    const id = crypto.randomUUID();
    for (let i = 0; i < 2; i++) {
      const r = await page.request.post(`${BASE}/api/items`, { data: { id, name: "Reintento" } });
      if ((await r.json()).id !== id) throw new Error("no respeta el id del cliente");
    }
    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const n = snap.items.filter((x) => x.name === "Reintento").length;
    if (n !== 1) throw new Error(`hay ${n} «Reintento»`);
    await page.request.delete(`${BASE}/api/items/${id}`);
  });

  await step("una foto subida y no guardada se borra al cerrar", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: s.editItem("Papel Albal") }).click();
    await page.locator('[data-photo-input="album"]').setInputFiles(MARCA);
    const img = page.locator('[data-sheet-panel] img[src^="/api/photos/"]');
    await img.waitFor({ timeout: 20000 });
    const src = await img.getAttribute("src");
    if ((await page.request.get(BASE + src)).status() !== 200) throw new Error("no se subió");
    await page.getByRole("button", { name: s.close, exact: true }).click();
    await page.waitForTimeout(800);
    const status = (await page.request.get(BASE + src)).status();
    if (status !== 404) throw new Error(`la foto sigue en R2 (${status})`);
  });

  await step("cambiar la foto borra la anterior de R2", async () => {
    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const nutella = snap.items.find((x) => x.name === "Nutella");
    const old = nutella.photo_key;
    if (!old) throw new Error("Nutella no tiene foto");
    const form = { file: { name: "x.png", mimeType: "image/png", buffer: fs.readFileSync(MARCA) } };
    const up = await (await page.request.post(`${BASE}/api/photos`, { multipart: form })).json();
    await page.request.patch(`${BASE}/api/items/${nutella.id}`, { data: { photo_key: up.key } });
    if ((await page.request.get(`${BASE}/api/photos/${old}`)).status() !== 404)
      throw new Error("la foto anterior sigue en R2");
    if ((await page.request.get(`${BASE}/api/photos/${up.key}`)).status() !== 200)
      throw new Error("la foto nueva no está");
  });

  await step("sin conexión: abrir, añadir, marcar y sincronizar al volver", async () => {
    // Que el service worker controle la página y guarde lo necesario.
    await page.reload({ waitUntil: "networkidle" });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.waitForTimeout(1500); // precache
    const before = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const fantaWas = before.items.find((x) => x.name === "Fanta limón").done;

    await ctx.setOffline(true);
    await page.getByPlaceholder(s.add).fill("Sin cobertura");
    await page.keyboard.press("Enter");
    await page.locator("main ul li", { hasText: "Fanta limón" }).first()
      .locator("button").first().click();
    await page.locator("header [role=status]").waitFor();
    await page.screenshot({ path: `${SHOTS}/${lang}-07-sin-conexion.png` });

    // Recargar sin red: la app sale de la caché con los cambios pendientes.
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("text=Sin cobertura");
    await page.waitForSelector('main img[src^="/api/photos/"]'); // foto desde caché
    const statusText = await page.locator("header [role=status]").textContent();
    if (!/2/.test(statusText ?? "")) throw new Error(`pendientes: ${statusText}`);

    await ctx.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await page.locator("header [role=status]").waitFor({ state: "detached", timeout: 15000 });
    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const added = snap.items.filter((x) => x.name === "Sin cobertura");
    if (added.length !== 1) throw new Error(`«Sin cobertura» x${added.length}`);
    if (snap.items.find((x) => x.name === "Fanta limón").done === fantaWas)
      throw new Error("el cambio de Fanta limón no llegó");
  });

  await step("varias tiendas: sale en las dos y se marca una vez", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: s.groupStore, exact: true }).click();
    await page.getByRole("button", { name: s.editItem("Sprite") }).first().click();
    const sheet = page.locator("[data-sheet-panel]");
    for (const name of [s.storeA, s.storeB]) {
      const chip = sheet.getByRole("button", { name, exact: true });
      if ((await chip.getAttribute("aria-pressed")) !== "true") await chip.click();
    }
    await page.screenshot({ path: `${SHOTS}/${lang}-10-varias-tiendas-ficha.png` });
    await sheet.getByRole("button", { name: s.save }).click();
    await page.waitForTimeout(800);

    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const ids = [s.storeA, s.storeB].map((n) => snap.stores.find((x) => x.name === n).id);
    const sprite = snap.items.find((x) => x.name === "Sprite");
    if (![...ids].every((id) => sprite.store_ids.includes(id)))
      throw new Error(`store_ids: ${JSON.stringify(sprite.store_ids)}`);

    const rows = page.locator("main ul li", { hasText: "Sprite" });
    if ((await rows.count()) !== 2) throw new Error(`filas: ${await rows.count()}`);
    await rows.first().getByText(s.alsoIn(s.storeB)).waitFor();
    await page.screenshot({ path: `${SHOTS}/${lang}-11-varias-tiendas.png` });

    // Marcar en una tienda lo tacha en las dos (es un solo artículo).
    const wasDone = sprite.done;
    await rows.first().locator("button").first().click();
    await page.waitForTimeout(500);
    const struck = await page.locator("main ul li .line-through", { hasText: "Sprite" }).count();
    if (struck !== (wasDone ? 0 : 2)) throw new Error(`tachadas: ${struck}`);
    await rows.first().locator("button").first().click(); // como estaba
    await page.waitForTimeout(500);
  });

  await step("varias tiendas: borrar una la quita de sus artículos", async () => {
    const tmp = (await (await page.request.post(`${BASE}/api/stores`, {
      data: { name: "Temporal" },
    })).json()).id;
    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const sprite = snap.items.find((x) => x.name === "Sprite");
    await page.request.patch(`${BASE}/api/items/${sprite.id}`, {
      data: { store_ids: [...sprite.store_ids, tmp] },
    });
    await page.request.delete(`${BASE}/api/stores/${tmp}`);
    const after = (await (await page.request.get(`${BASE}/api/snapshot`)).json())
      .items.find((x) => x.id === sprite.id);
    if (after.store_ids.includes(tmp) || after.store_ids.length !== sprite.store_ids.length)
      throw new Error(JSON.stringify(after.store_ids));
  });

  // Ayudas para los pasos de frecuentes.
  const snapshot = async () => (await page.request.get(`${BASE}/api/snapshot`)).json();
  const pendingNamed = async (name) =>
    (await snapshot()).items.filter((x) => x.name === name && !x.done);

  await step("frecuentes: comprar algo lo guarda con sus datos", async () => {
    let snap = await snapshot();
    const nutella = snap.items.find((x) => x.name === "Nutella");
    await page.request.patch(`${BASE}/api/items/${nutella.id}`, { data: { done: 0 } });
    await page.request.patch(`${BASE}/api/items/${nutella.id}`, { data: { done: 1 } });
    snap = await snapshot();
    const p = snap.products.find((x) => x.name === "Nutella");
    if (!p) throw new Error("Nutella no está en el histórico");
    for (const k of ["photo_key", "store_ids", "category", "qty"])
      if (JSON.stringify(p[k]) !== JSON.stringify(nutella[k]))
        throw new Error(`${k}: ${p[k]} ≠ ${nutella[k]}`);
    // Borrar el artículo no se lleva la foto: el histórico la conserva.
    await page.request.delete(`${BASE}/api/items/${nutella.id}`);
    if ((await page.request.get(`${BASE}/api/photos/${p.photo_key}`)).status() !== 200)
      throw new Error("se ha borrado la foto que usa el histórico");
  });

  await step("frecuentes: sugerencia al escribir, con todo puesto", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.getByPlaceholder(s.add).fill("nut");
    const option = page.getByRole("option").filter({ hasText: "Nutella" });
    await option.waitFor();
    await page.screenshot({ path: `${SHOTS}/${lang}-08-sugerencias.png` });
    await option.getByRole("button").click();
    await page.waitForTimeout(800);
    const [added] = await pendingNamed("Nutella");
    const p = (await snapshot()).products.find((x) => x.name === "Nutella");
    if (!added || added.photo_key !== p.photo_key ||
        JSON.stringify(added.store_ids) !== JSON.stringify(p.store_ids) ||
        added.category !== p.category || added.qty !== p.qty)
      throw new Error(`no viene relleno: ${JSON.stringify(added)}`);
    if ((await page.getByPlaceholder(s.add).inputValue()) !== "")
      throw new Error("el campo no se ha vaciado");
    // Ya está pendiente: no se vuelve a sugerir.
    await page.getByPlaceholder(s.add).fill("nut");
    await page.waitForTimeout(300);
    if (await page.getByRole("option").filter({ hasText: "Nutella" }).count())
      throw new Error("sugiere algo que ya está en la lista");
    await page.getByPlaceholder(s.add).fill("");
    await page.request.delete(`${BASE}/api/items/${added.id}`);
  });

  await step("frecuentes: escribir el nombre exacto también lo rellena", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.getByPlaceholder(s.add).fill("NUTELLA");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(800);
    const [added] = await pendingNamed("Nutella");
    if (!added?.photo_key || !added.store_ids?.length) throw new Error(JSON.stringify(added));
    await page.request.delete(`${BASE}/api/items/${added.id}`);
  });

  await step("frecuentes: «Lo de siempre» añade varios de golpe", async () => {
    // Otro producto comprado para tener dos donde elegir.
    const id = crypto.randomUUID();
    await page.request.post(`${BASE}/api/items`, { data: { id, name: "Yogur", qty: "4" } });
    await page.request.patch(`${BASE}/api/items/${id}`, { data: { done: 1 } });
    await page.request.delete(`${BASE}/api/items/${id}`);

    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: s.frequent }).click();
    await page.getByRole("button", { name: s.frequentPick("Nutella") }).click();
    await page.getByRole("button", { name: s.frequentPick("Yogur") }).click();
    await page.screenshot({ path: `${SHOTS}/${lang}-09-frecuentes.png` });
    await page.getByRole("button", { name: s.frequentAdd }).click();
    await page.waitForTimeout(1000);
    const [n] = await pendingNamed("Nutella");
    const [y] = await pendingNamed("Yogur");
    if (!n?.photo_key || y?.qty !== "4") throw new Error(JSON.stringify({ n, y }));

    // Olvidar uno: deja de sugerirse.
    await page.getByRole("button", { name: s.frequent }).click();
    await page.getByRole("button", { name: s.frequentForget("Yogur") }).click();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: s.close, exact: true }).click();
    if ((await snapshot()).products.some((x) => x.name === "Yogur"))
      throw new Error("Yogur sigue en el histórico");
    await page.request.delete(`${BASE}/api/items/${y.id}`);
  });

  await step("modo tienda: solo lo de esa tienda, y lo cogido al final", async () => {
    let snap = await snapshot();
    const [a, b] = [s.storeA, s.storeB].map((n) => snap.stores.find((x) => x.name === n).id);
    // Un artículo solo de B (no debe salir en A), uno de A y B (sí), y los
    // que no tienen tienda (también, pueden estar en cualquiera).
    const only = (name) => snap.items.find((x) => x.name === name);
    await page.request.patch(`${BASE}/api/items/${only("Fanta limón").id}`, { data: { store_ids: [b], done: 0 } });
    await page.request.patch(`${BASE}/api/items/${only("Sprite").id}`, { data: { store_ids: [a, b], done: 0 } });
    const [nut] = await pendingNamed("Nutella");
    await page.request.patch(`${BASE}/api/items/${nut.id}`, { data: { store_ids: [a] } });

    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: s.shopStart }).click();
    await page.locator("[data-sheet-panel]").getByRole("button", { name: s.storeA }).click();
    await page.getByRole("button", { name: s.shopExit, exact: true }).waitFor();
    const names = await page.locator("main ul li").allTextContents();
    const has = (n) => names.some((t) => t.includes(n));
    if (!has("Nutella") || !has("Sprite") || !has("人参")) throw new Error(`faltan: ${names}`);
    if (has("Fanta limón")) throw new Error("sale algo que solo es de otra tienda");

    // Marcar algo lo baja a «En el carro».
    await page.locator("main ul li", { hasText: "Nutella" }).locator("button").first().click();
    await page.getByText(s.inCart, { exact: true }).waitFor();
    await page.screenshot({ path: `${SHOTS}/${lang}-12-modo-tienda.png` });

    // Sigue en modo tienda tras recargar.
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: s.shopExit, exact: true }).waitFor();

    // Al salir con cosas sin coger: quitarles esta tienda.
    await page.getByRole("button", { name: s.shopExit, exact: true }).click();
    await page.screenshot({ path: `${SHOTS}/${lang}-13-salir-tienda.png` });
    await page.getByRole("button", { name: s.shopUnassign(s.storeA) }).click();
    await page.waitForTimeout(1200);
    snap = await snapshot();
    const sprite = snap.items.find((x) => x.name === "Sprite");
    if (JSON.stringify(sprite.store_ids) !== JSON.stringify([b]))
      throw new Error(`Sprite: ${JSON.stringify(sprite.store_ids)}`);
    if (await page.getByRole("button", { name: s.shopExit, exact: true }).count())
      throw new Error("no ha salido del modo tienda");
    // Lo cogido no se toca.
    if (JSON.stringify(snap.items.find((x) => x.id === nut.id).store_ids) !== JSON.stringify([a]))
      throw new Error("ha tocado lo que ya estaba en el carro");
  });

  await step("deshacer: tachar y volver atrás", async () => {
    await page.reload({ waitUntil: "networkidle" });
    const row = page.locator("main ul li", { hasText: "人参" }).first();
    const was = (await snapshot()).items.find((x) => x.name === "人参").done;
    await row.locator("button").first().click();
    await page.getByRole("button", { name: s.undo }).click();
    await page.waitForTimeout(1200);
    const now = (await snapshot()).items.find((x) => x.name === "人参").done;
    if (now !== was) throw new Error(`no se ha deshecho: ${was} -> ${now}`);
    if (await page.getByRole("button", { name: s.undo }).count())
      throw new Error("el aviso sigue ahí");
  });

  await step("deshacer: un borrado no llega a salir", async () => {
    const id = crypto.randomUUID();
    await page.request.post(`${BASE}/api/items`, { data: { id, name: "Borrable" } });
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: s.editItem("Borrable") }).click();
    await page.getByRole("button", { name: s.delete, exact: true }).click();
    await page.getByRole("button", { name: s.undo }).click();
    await page.waitForTimeout(6500); // más que lo que dura el aviso
    if (!(await snapshot()).items.some((x) => x.id === id)) throw new Error("se ha borrado");
    await page.locator("main ul li", { hasText: "Borrable" }).first().waitFor();

    // Sin deshacer, sí se borra al caducar el aviso.
    await page.getByRole("button", { name: s.editItem("Borrable") }).click();
    await page.getByRole("button", { name: s.delete, exact: true }).click();
    await page.waitForTimeout(500);
    if (!(await snapshot()).items.some((x) => x.id === id))
      throw new Error("se ha borrado antes de tiempo");
    await page.waitForTimeout(6500);
    if ((await snapshot()).items.some((x) => x.id === id)) throw new Error("no se ha borrado");
  });

  await step("repaso: fichas, tocar = hace falta", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: s.review, exact: true }).click();
    const pill = page.getByRole("button", { name: s.reviewToggle("Papel Albal") });
    const before = await pill.getAttribute("aria-pressed");
    await page.screenshot({ path: `${SHOTS}/${lang}-14-repaso.png` });
    await pill.click();
    await page.waitForTimeout(800);
    if ((await pill.getAttribute("aria-pressed")) === before) throw new Error("no cambia");
    const it = (await snapshot()).items.find((x) => x.name === "Papel Albal");
    if (String(!it.done) !== (await pill.getAttribute("aria-pressed")))
      throw new Error("no coincide con el servidor");
    await page.getByRole("button", { name: s.reviewDone, exact: true }).click();
    await page.locator("main ul li", { hasText: "Papel Albal" }).first().waitFor();
  });

  await step("pegar precios de un ticket", async () => {
    await page.reload({ waitUntil: "networkidle" });
    let snap = await snapshot();
    const storeA = snap.stores.find((x) => x.name === s.storeA).id;
    const minor = (n) => (snap.me.currency === "EUR" ? n * 100 : n);

    // Copiar la lista (para pasársela a Claude).
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: s.settings }).click();
    await page.getByRole("button", { name: s.copyList }).click();
    await page.getByRole("button", { name: s.copied }).waitFor();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    if (!clip.split("\n").includes("Papel Albal")) throw new Error(`portapapeles: ${clip.slice(0, 80)}`);

    await page.getByRole("button", { name: s.receiptOpen }).click();
    await page.locator("#receipt-text").fill(
      [`🧾 ${s.storeA} 2026-11-14`, "Nutella ¥1,500", "papel albal 300円", "No existe 100", "合計"].join("\n"),
    );
    await page.getByRole("button", { name: s.receiptReview }).click();
    await page.screenshot({ path: `${SHOTS}/${lang}-15-ticket.png` });
    await page.getByRole("button", { name: s.receiptSave }).click();
    await page.waitForTimeout(1200);

    snap = await snapshot();
    // Puede haber más de un artículo con el mismo nombre: basta con que uno lo tenga.
    const has = (n, p) => snap.items.some((x) => x.name === n && x.price === p);
    if (!has("Nutella", minor(1500))) throw new Error("Nutella sin su precio");
    if (!has("Papel Albal", minor(300))) throw new Error("Papel Albal sin su precio");
    if (snap.items.some((x) => x.name === "No existe")) throw new Error("ha creado un artículo");
    // El precio queda recordado para la tienda del ticket.
    const rec = await (await page.request.get(
      `${BASE}/api/prices?name=${encodeURIComponent("Papel Albal")}&store_id=${storeA}`,
    )).json();
    if (rec.price !== minor(300)) throw new Error(`recordado: ${rec.price}`);
  });

  await step("historial de precios: mediana y añadir lo que no está", async () => {
    // Otro ticket: el mismo artículo con otro nombre de línea y otro precio,
    // y una línea nueva que se añade a la lista ya comprada.
    await page.getByRole("button", { name: s.settings }).click();
    await page.getByRole("button", { name: s.receiptOpen }).click();
    // Con fecha de hace tres días y otra tienda: el historial lo guarda ese día.
    const day = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
    await page.locator("#receipt-text").fill(
      [`🧾 ${s.storeB} ${day}`, "Papel Albal 30m 500", "Galletas María 150"].join("\n"),
    );
    await page.getByRole("button", { name: s.receiptReview }).click();
    await page.getByLabel(s.receiptItem("Galletas María")).click();
    await page.getByRole("option", { name: s.receiptAddNew }).click();
    await page.getByRole("button", { name: s.receiptSave }).click();
    await page.waitForTimeout(1500);

    const snap = await snapshot();
    const minor = (n) => (snap.me.currency === "EUR" ? n * 100 : n);
    const st = snap.priceStats["papel albal"];
    if (!st || st.n < 2) throw new Error(`historial: ${JSON.stringify(st)}`);
    if (st.median !== minor(400)) throw new Error(`mediana: ${st.median}`);
    if ("recent" in st) throw new Error("el refresco lleva el historial entero");
    const history = async () =>
      (await (await page.request.get(
        `${BASE}/api/prices/history?name=${encodeURIComponent("Papel Albal")}`,
      )).json()).entries;
    const entries = await history();
    const dated = entries.find((e) => e.label === "Papel Albal 30m");
    if (!dated) throw new Error("falta la etiqueta del ticket");
    if (new Date(dated.at).toISOString().slice(0, 10) !== day)
      throw new Error(`fecha: ${new Date(dated.at).toISOString()} (ticket ${day})`);
    // Comprado en esa tienda: queda entre las del artículo y su producto.
    const papel = snap.items.find((x) => x.name === "Papel Albal");
    if (!papel.store_ids.includes(dated.store_id)) throw new Error(`tiendas: ${papel.store_ids}`);
    if (!snap.products.find((x) => x.name === "Papel Albal")?.store_ids.includes(dated.store_id))
      throw new Error("el producto no tiene la tienda del ticket");
    // El mismo ticket otra vez no duplica.
    const papelId = snap.items.find((x) => x.name === "Papel Albal").id;
    await page.request.patch(`${BASE}/api/items/${papelId}`, {
      data: { price: minor(500), price_label: "Papel Albal 30m", price_store_id: dated.store_id, price_at: day },
    });
    if ((await history()).length !== entries.length) throw new Error("ticket repetido duplicado");
    const g = snap.items.find((x) => x.name === "Galletas María");
    if (!g || !g.done || g.price !== minor(150)) throw new Error(`Galletas: ${JSON.stringify(g)}`);
    if (!snap.products.some((x) => x.name === "Galletas María"))
      throw new Error("no ha entrado en frecuentes");

    // La fila enseña la mediana, marcada con ≈.
    await page.reload({ waitUntil: "networkidle" });
    const row = page.locator("main ul li", { hasText: "Papel Albal" }).first();
    if (!(await row.textContent()).includes("≈")) throw new Error("la fila no enseña la mediana");

    // La ficha: por tienda y por tipo (dos tiendas, dos líneas de ticket).
    await page.getByRole("button", { name: s.editItem("Papel Albal") }).first().click();
    await page.locator("details summary", { hasText: "≈" }).click();
    await page.getByTestId("price-by-store").waitFor();
    await page.getByTestId("price-by-kind").waitFor();
    await page.screenshot({ path: `${SHOTS}/${lang}-16-historial.png` });
    await page.reload({ waitUntil: "networkidle" });
  });

  await step("pegar precios recuerda lo asociado a mano", async () => {
    const paste = async (price) => {
      await page.getByRole("button", { name: s.settings }).click();
      await page.getByRole("button", { name: s.receiptOpen }).click();
      await page.locator("#receipt-text").fill(`Crema cacao ${price}`);
      await page.getByRole("button", { name: s.receiptReview }).click();
      return page.getByLabel(s.receiptItem("Crema cacao"));
    };
    // Primera vez: no se parece a nada, se busca «nute» y se asocia a Nutella.
    let pickBtn = await paste(400);
    await page.waitForTimeout(500); // que lleguen las asociaciones
    if ((await pickBtn.textContent()).includes("→")) throw new Error("ya venía asociada");
    await pickBtn.click();
    await page.getByPlaceholder(s.receiptSearch).fill("nute");
    const opts = page.getByRole("option");
    if ((await opts.allTextContents()).some((x) => x.startsWith("→") && !x.includes("Nutella")))
      throw new Error("el buscador no filtra");
    await opts.filter({ hasText: "→ Nutella" }).first().click();
    if (!(await pickBtn.textContent()).includes("→ Nutella")) throw new Error("no se ha elegido");
    await page.getByRole("button", { name: s.receiptSave }).click();
    await page.waitForTimeout(1200);
    const { aliases } = await (await page.request.get(`${BASE}/api/receipt-aliases`)).json();
    const a = aliases.find((x) => x.label_key === "crema cacao");
    if (a?.kind !== "item" || a.target !== "Nutella") throw new Error(JSON.stringify(aliases));

    // Segunda vez: ya sale con Nutella.
    pickBtn = await paste(420);
    await page.waitForFunction(
      (label) => document.querySelector(`button[aria-label="${label}"]`)?.textContent?.includes("→ Nutella"),
      s.receiptItem("Crema cacao"),
    );
    await page.getByRole("button", { name: s.receiptSave }).click();
    await page.waitForTimeout(1200);
    const snap = await snapshot();
    const minor = (n) => (snap.me.currency === "EUR" ? n * 100 : n);
    if (!snap.items.some((x) => x.name === "Nutella" && x.price === minor(420))) throw new Error("Nutella sin el precio nuevo");
  });

  await step("el repaso resalta lo que suele tocar", async () => {
    // Comprado cada 5 días (tickets con fecha) y la última hace 5: toca.
    const id = crypto.randomUUID();
    await page.request.post(`${BASE}/api/items`, { data: { id, name: "Huevos" } });
    // Como lo haría «Pegar precios» con tickets atrasados: la compra cuenta el
    // día del ticket, no hoy.
    for (const ago of [20, 15, 10, 5]) {
      const day = new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);
      await page.request.patch(`${BASE}/api/items/${id}`, {
        data: { done: 1, price: 200 + ago, price_label: "Huevos", price_at: day },
      });
    }
    const tz = new Date().getTimezoneOffset();
    const { patterns } = await (await page.request.get(`${BASE}/api/patterns?tz=${tz}`)).json();
    if (patterns.huevos?.every !== 5) throw new Error(`patrón: ${JSON.stringify(patterns)}`);

    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: s.review, exact: true }).click();
    const due = page.getByTestId("review-due");
    await due.getByRole("button", { name: s.reviewToggle("Huevos") }).waitFor();
    await page.screenshot({ path: `${SHOTS}/${lang}-17-repaso-toca.png` });
    // Tocarlo lo marca como que hace falta (y sale de «suele tocar»).
    await due.getByRole("button", { name: s.reviewToggle("Huevos") }).click();
    await page.waitForTimeout(800);
    const it = (await (await page.request.get(`${BASE}/api/snapshot`)).json()).items.find((x) => x.id === id);
    if (it.done) throw new Error("sigue tachado");
    await page.getByRole("button", { name: s.reviewDone, exact: true }).click();
    await page.request.delete(`${BASE}/api/items/${id}`);
    await page.reload({ waitUntil: "networkidle" });
  });

  await step("el refresco sin cambios no descarga nada (304)", async () => {
    const first = await page.request.get(`${BASE}/api/snapshot`);
    const etag = first.headers()["etag"];
    if (!etag) throw new Error("sin ETag");
    const again = await page.request.get(`${BASE}/api/snapshot`, { headers: { "If-None-Match": etag } });
    if (again.status() !== 304) throw new Error(`esperaba 304: ${again.status()}`);
  });

  await step("una tienda que no es del hogar no rompe el cambio", async () => {
    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const papel = snap.items.find((x) => x.name === "Papel Albal");
    // Formato antiguo (store_id), como lo mandaría una cola guardada de antes.
    const res = await page.request.patch(`${BASE}/api/items/${papel.id}`, {
      data: { store_id: crypto.randomUUID(), note: "nota que no se pierde" },
    });
    if (!res.ok()) throw new Error(`PATCH -> ${res.status()}`);
    const after = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const it = after.items.find((x) => x.id === papel.id);
    if (it.store_ids.length !== 0 || it.note !== "nota que no se pierde")
      throw new Error(JSON.stringify(it));
    await page.request.patch(`${BASE}/api/items/${papel.id}`, { data: { note: null } });
  });

  await step("borrar comprados solo borra los que se indican", async () => {
    const mk = async (name) => {
      const id = crypto.randomUUID();
      await page.request.post(`${BASE}/api/items`, { data: { id, name } });
      await page.request.patch(`${BASE}/api/items/${id}`, { data: { done: 1 } });
      return id;
    };
    const a = await mk("Borrar A");
    const b = await mk("Borrar B");
    await page.request.delete(`${BASE}/api/items`, { data: { ids: [a] } });
    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    if (snap.items.some((x) => x.id === a)) throw new Error("A sigue");
    if (!snap.items.some((x) => x.id === b)) throw new Error("se ha borrado B");
    await page.request.delete(`${BASE}/api/items/${b}`);
    await page.reload({ waitUntil: "networkidle" });
  });

  await step("las fotos se comprueban por contenido y se sirven con nosniff", async () => {
    const fake = {
      file: { name: "x.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") },
    };
    const res = await page.request.post(`${BASE}/api/photos`, { multipart: fake });
    if (res.status() !== 400 || (await res.json()).error !== "photo_type")
      throw new Error(`aceptó un PNG falso (${res.status()})`);
    const snap = await (await page.request.get(`${BASE}/api/snapshot`)).json();
    const key = snap.items.find((x) => x.photo_key)?.photo_key;
    const img = await page.request.get(`${BASE}/api/photos/${key}`);
    if (img.headers()["x-content-type-options"] !== "nosniff") throw new Error("sin nosniff");
  });

  if (lang === "ja")
    // Solo en la segunda vuelta: los fallos cuentan por IP durante 15 minutos.
    await step("demasiados intentos de login se bloquean (429)", async () => {
      const email = `fuerza${Date.now()}@ejemplo.com`;
      const anon = await browser.newContext();
      for (let i = 0; i < 10; i++) {
        const r = await anon.request.post(`${BASE}/api/auth/login`, {
          data: { email, password: "incorrecta" },
        });
        if (r.status() !== 401) throw new Error(`intento ${i}: ${r.status()}`);
      }
      const r = await anon.request.post(`${BASE}/api/auth/login`, {
        data: { email, password: "incorrecta" },
      });
      const body = await r.json();
      await anon.close();
      if (r.status() !== 429 || body.error !== "too_many_attempts")
        throw new Error(`esperaba 429, llega ${r.status()}`);
    });

  await step("borrar comprados", async () => {
    const before = await page.locator("main ul li").count();
    const done = await page.locator("main ul li .line-through").count();
    if (done === 0) throw new Error("no hay ninguno comprado que borrar");
    await page.getByRole("button", { name: s.settings }).click();
    await page.getByRole("button", { name: s.clearDone }).click();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: s.close, exact: true }).click();
    const after = await page.locator("main ul li").count();
    if (after !== before - done) throw new Error(`esperaba ${before - done}, hay ${after}`);
    if (await page.locator("main ul li .line-through").count())
      throw new Error("siguen quedando comprados");
  });

  if (errors.length) {
    console.error("Errores de consola:\n" + errors.join("\n"));
    failures++;
  }

  await ctx.close();
}

await main();
