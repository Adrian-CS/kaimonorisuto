export const LANGS = ["es", "ja"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "es";
export const LANG_COOKIE = "idioma";

export const LANG_NAMES: Record<Lang, string> = {
  es: "Español",
  ja: "日本語",
};

const es = {
  "app.title": "Lista de la compra",
  "app.subtitle": "Compartida, con fotos y supermercados.",

  "auth.tab.login": "Entrar",
  "auth.tab.new": "Crear lista",
  "auth.tab.join": "Unirme",
  "auth.name": "Tu nombre",
  "auth.householdName": "Nombre de la casa (opcional)",
  "auth.inviteCode": "Código de invitación",
  "auth.email": "Email",
  "auth.password": "Contraseña",
  "auth.submit.login": "Entrar",
  "auth.submit.new": "Crear lista",
  "auth.submit.join": "Unirme a la lista",
  "auth.defaultHousehold": "Casa de {name}",

  "list.counts": "{pending} pendientes · {total} en total",
  "list.add": "Añadir artículo…",
  "list.addAria": "Añadir artículo",
  "list.search": "Buscar…",
  "list.empty": "La lista está vacía. Añade lo primero arriba.",
  "list.hideDone": "Ocultar comprados",
  "list.onlyPending": "Solo pendientes",
  "group.store": "Supermercado",
  "group.category": "Categoría",
  "group.none": "Sin agrupar",
  "store.none": "Sin supermercado",
  "category.none": "Sin categoría",

  "item.editAria": "Editar {name}",
  "item.edit": "Editar artículo",
  "item.name": "Nombre",
  "item.photoHelp": "Añade una foto de la marca para reconocerla en la tienda.",
  "item.photoRemove": "Quitar foto",
  "photo.camera": "Cámara",
  "photo.album": "Álbum",
  "photo.enlarge": "Ver foto en grande",
  "photo.viewer": "Foto del artículo",
  "item.uploading": "Subiendo…",
  "item.notify": "Avisar a la otra persona",
  "item.notifySent": "Aviso enviado",
  "item.notifyNoOthers": "Nadie tiene las notificaciones activadas.",
  "item.notifyTooSoon": "Ya avisaste de esto hace un momento.",
  "item.notifyFailed": "No se pudo enviar el aviso.",
  "item.showExtra": "+ Precio, cantidad, categoría y nota",
  "item.qty": "Cantidad (2, 500 g, 1 pack…)",
  "item.category": "Categoría",
  "item.note": "Nota (la del tapón azul…)",
  "item.deleteConfirm": "¿Borrar «{name}»?",

  "store.promptNew": "Nombre del supermercado",
  "store.promptRename": "Nuevo nombre",
  "store.deleteConfirm": "¿Borrar «{name}»?",

  "settings.title": "Ajustes",
  "settings.stores": "Supermercados",
  "settings.storesHelp":
    "El orden de esta lista es el orden en que se agrupa la compra.",
  "settings.storesEmpty": "Todavía no hay ninguno.",
  "settings.moveUp": "Subir",
  "settings.moveDown": "Bajar",
  "settings.rename": "Renombrar",
  "settings.share": "Compartir",
  "settings.shareHelp":
    "Quien use este código al registrarse verá y editará la misma lista.",
  "settings.copied": "¡Copiado!",
  "settings.clearDone": "Borrar los comprados ({n})",
  "settings.clearDoneConfirm": "¿Borrar {n} artículos comprados?",
  "settings.logout": "Cerrar sesión ({name})",
  "settings.language": "Idioma",

  "common.add": "Añadir",
  "common.save": "Guardar",
  "common.delete": "Borrar",
  "common.close": "Cerrar",

  "item.price": "Precio orientativo",
  "item.priceSuggest": "Usar {price}",
  "list.total": "Total ~{amount}",
  "list.groupTotal": "~{amount}",

  "settings.currency": "Moneda",
  "settings.notifications": "Notificaciones",
  "settings.notifyHelp":
    "Por defecto no se avisa de nada. Cuando añadas algo, toca la campana si quieres que le llegue un aviso a la otra persona.",
  "settings.notifyOn": "Activar en este dispositivo",
  "settings.notifyOff": "Desactivar en este dispositivo",
  "settings.notifyTest": "Enviar una de prueba",
  "settings.notifyBlocked":
    "El navegador tiene bloqueadas las notificaciones para esta web. Actívalas en los ajustes del navegador.",
  "settings.notifyUnsupported":
    "Este navegador no admite notificaciones. En iPhone hay que añadir la app a la pantalla de inicio primero.",
  "settings.notifyDisabled":
    "El servidor no tiene claves VAPID configuradas, así que las notificaciones están apagadas.",
  "settings.notifyOthers": "Dispositivos del otro lado: {n}",
  "settings.notifyNoOthers":
    "Nadie más las tiene activadas todavía, así que de momento no le llegaría nada.",
  "settings.notifySent": "Enviada",
  "settings.notifyFailed":
    "No se pudo entregar. Vuelve a desactivar y activar las notificaciones en este dispositivo.",

  "list.releaseToNotify": "Soltar para avisar",
  "list.notified": "Avisado",
  "bell.on": "Avisar al añadir",
  "bell.off": "Añadir en silencio",

  "drag.handle": "Mover {name}",

  "price.medianOf": "Mediana de {n} compras",
  "price.summary": "Suele costar ≈{median} (entre {min} y {max}, {n} compras)",
  "price.once": "Comprado una vez a {price}",
  "price.byStore": "Por supermercado",
  "price.byKind": "Por tipo",
  "price.purchases": "Compras",
  "price.times": "{n}×",
  "price.more": "Ver {n} más",
  "price.historyOffline": "Sin conexión: el historial se ve al volver.",
  "receipt.addNew": "+ Añadir a la lista (ya comprado)",
  "receipt.addAs": "+ Añadir «{name}» (ya comprado)",

  "settings.receipts": "Precios desde tickets",
  "settings.receiptsHelp":
    "Pásale a Claude la foto del ticket y pega aquí el texto que te devuelve. Antes de guardar verás qué precio va a cada artículo.",
  "receipt.open": "Pegar precios",
  "receipt.copyList": "Copiar mi lista",
  "receipt.copied": "Lista copiada",
  "receipt.title": "Pegar precios",
  "receipt.help": "Una línea por artículo, con el precio al final. Puede empezar con «🧾 tienda fecha».",
  "receipt.review": "Revisar",
  "receipt.store": "Tienda del ticket",
  "receipt.nothing": "No he encontrado ninguna línea con precio.",
  "receipt.use": "Usar {name}",
  "receipt.price": "Precio de {name}",
  "receipt.item": "Artículo para {name}",
  "receipt.search": "Buscar en la lista…",
  "receipt.aiRead": "📷 Leer ticket con IA",
  "receipt.aiReading": "Leyendo el ticket…",
  "receipt.aiLeft": "Quedan {n} lecturas hoy (gratis)",
  "receipt.aiDone": "Leído con IA: revisa nombres y precios antes de guardar.",
  "receipt.aiMismatch": "Ojo: la suma ({sum}) no cuadra con el subtotal del ticket ({printed}). Revisa los precios.",
  "receipt.aiLimit": "Ya no quedan lecturas gratis hoy. Mañana vuelve a haber; mientras, puedes pegar el texto.",
  "receipt.aiFailed": "No se ha podido leer el ticket. Prueba con otra foto (recta y con luz) o pega el texto.",
  "receipt.noMatch": "Nada con ese nombre en la lista",
  "receipt.notInList": "— No está en la lista —",
  "receipt.skipped": "{n} líneas sin precio, ignoradas",
  "receipt.back": "Atrás",
  "receipt.save": "Guardar {n} precios",
  "receipt.saved": "{n} precios guardados",

  "undo.action": "Deshacer",
  "undo.need": "«{name}» vuelve a la lista",
  "list.alreadyIn": "Ya está en la lista",
  "undo.have": "«{name}» tachado",
  "undo.deleted": "«{name}» borrado",
  "undo.cleared": "{n} comprados borrados",
  "review.start": "Repaso",
  "review.hint": "Toca lo que haga falta",
  "review.count": "Hacen falta {n}",
  "review.done": "Listo",
  "pattern.title": "Suele tocar",
  "pattern.every": "cada ~{n} días · hace {since}",
  "pattern.days": "suele ser {days}",
  "review.toggle": "{name}: hace falta",

  "shop.start": "🛒 En la tienda",
  "shop.pick": "¿En qué tienda estás?",
  "shop.noStores": "Primero añade tus supermercados en Ajustes.",
  "shop.left": "Quedan {n}",
  "shop.exit": "Salir",
  "shop.inCart": "En el carro",
  "shop.done": "¡Todo cogido!",
  "shop.exitTitle": "Quedan {n} sin coger",
  "shop.exitHelp": "Si no los había en {store}, ¿qué hacemos con ellos?",
  "shop.keep": "Dejarlos como están",
  "shop.moveTo": "Pasarlos a {store}",
  "shop.unassign": "Quitarles {store}",

  "frequent.title": "Lo de siempre",
  "frequent.empty": "Aún no hay nada. Lo que marques como comprado aparecerá aquí para añadirlo de un toque.",
  "frequent.search": "Buscar en lo comprado…",
  "frequent.inList": "Ya está en la lista",
  "frequent.add": "Añadir ({n})",
  "frequent.pick": "Elegir {name}",
  "frequent.forget": "Olvidar {name}",
  "frequent.forgetConfirm": "¿Dejar de sugerir «{name}»?",
  "suggest.aria": "Comprado otras veces",

  "update.ready": "Hay una versión nueva de la app.",
  "update.reload": "Actualizar",
  "sync.offline": "Sin conexión. Puedes seguir usando la lista: los cambios se mandan al volver.",
  "sync.pending": "{n} cambios por enviar",
  "sync.sending": "Enviando {n} cambios…",
  "item.notifyQueued": "Sin conexión: el aviso saldrá al volver.",
  "list.notifyQueued": "Se avisará al volver la conexión",
  "photo.offline": "Sin conexión no se pueden añadir fotos.",
  "category.mergeConfirm": "Ya existe «{name}». ¿Juntar las dos categorías en una?",
  "settings.logoutPending":
    "Hay {n} cambios sin enviar todavía. Si cierras sesión ahora se perderán. ¿Salir igualmente?",

  "category.promptNew": "Nombre de la categoría",
  "category.deleteConfirm":
    "¿Borrar «{name}»? Sus artículos se quedarán sin categoría.",
  "category.new": "+ Nueva categoría…",
  "store.new": "+ Nuevo supermercado…",
  "store.alsoIn": "también en {names}",
  "store.pick": "Supermercados donde comprarlo",
  "settings.categories": "Categorías",
  "settings.categoriesHelp":
    "Se crean una vez y luego se eligen en cada artículo. El orden de esta lista es el orden al agrupar por categoría.",

  "select.start": "Seleccionar",
  "select.done": "Listo",
  "select.count": "{n} seleccionados",
  "select.all": "Todos",
  "select.none": "Ninguno",
  "select.setCategory": "Poner categoría…",
  "select.setStore": "Poner súper…",
  "select.applied": "Cambiado en {n} artículos",
  "select.toggle": "Seleccionar {name}",
  "select.group": "Seleccionar todo {name}",

  "push.title": "🥕 Lista de la compra",
  "push.body": "{name} ha añadido {item}",
  "push.ping": "{name} te recuerda: {item}",
  "push.bought": "{name} ha comprado {item}",
  "push.back": "{name} ha vuelto a poner {item} en la lista",
  "push.test": "Las notificaciones funcionan.",

  "error.name_required": "Falta el nombre",
  "error.email_invalid": "Email no válido",
  "error.password_short": "La contraseña debe tener 8 caracteres o más",
  "error.email_taken": "Ese email ya está registrado",
  "error.invalid_code": "Código de invitación no válido",
  "error.bad_credentials": "Email o contraseña incorrectos",
  "error.missing_fields": "Faltan datos",
  "error.item_name_required": "El artículo necesita un nombre",
  "error.store_name_required": "El supermercado necesita un nombre",
  "error.category_name_required": "La categoría necesita un nombre",
  "error.category_exists": "Ya hay una categoría con ese nombre",
  "error.not_found": "No encontrado",
  "error.nothing_to_update": "Nada que actualizar",
  "error.unauthorized": "Se ha cerrado la sesión",
  "error.server_error": "Error del servidor",
  "error.photo_missing": "Falta el archivo",
  "error.photo_type": "Formato de imagen no admitido",
  "error.photo_large": "La imagen es demasiado grande",
  "error.upload_failed": "No se ha podido subir la foto",
  "error.price_invalid": "Precio no válido",
  "error.unknown": "Algo ha ido mal",
  "error.offline": "Sin conexión. Para entrar hace falta internet.",
  "error.too_many_attempts": "Demasiados intentos fallidos. Espera un cuarto de hora y vuelve a probar.",
} as const;

export type Key = keyof typeof es;

const ja: Record<Key, string> = {
  "app.title": "買い物リスト",
  "app.subtitle": "写真とお店つきの共有リスト。",

  "auth.tab.login": "ログイン",
  "auth.tab.new": "リストを作る",
  "auth.tab.join": "参加する",
  "auth.name": "お名前",
  "auth.householdName": "リストの名前（任意）",
  "auth.inviteCode": "招待コード",
  "auth.email": "メールアドレス",
  "auth.password": "パスワード",
  "auth.submit.login": "ログイン",
  "auth.submit.new": "リストを作る",
  "auth.submit.join": "リストに参加する",
  "auth.defaultHousehold": "{name}のリスト",

  "list.counts": "未購入 {pending}件 ・ 全{total}件",
  "list.add": "商品を追加…",
  "list.addAria": "商品を追加",
  "list.search": "検索…",
  "list.empty": "リストは空です。上から追加してください。",
  "list.hideDone": "購入済みを隠す",
  "list.onlyPending": "未購入のみ",
  "group.store": "お店",
  "group.category": "カテゴリ",
  "group.none": "グループなし",
  "store.none": "お店なし",
  "category.none": "カテゴリなし",

  "item.editAria": "{name}を編集",
  "item.edit": "商品を編集",
  "item.name": "商品名",
  "item.photoHelp": "ブランドの写真を追加すると、お店で見分けやすくなります。",
  "item.photoRemove": "写真を削除",
  "photo.camera": "カメラ",
  "photo.album": "アルバム",
  "photo.enlarge": "写真を大きく表示",
  "photo.viewer": "商品の写真",
  "item.uploading": "アップロード中…",
  "item.notify": "相手に知らせる",
  "item.notifySent": "知らせました",
  "item.notifyNoOthers": "相手はまだ通知を有効にしていません。",
  "item.notifyTooSoon": "さきほど知らせたばかりです。",
  "item.notifyFailed": "知らせを送れませんでした。",
  "item.showExtra": "＋ 値段・数量・カテゴリ・メモ",
  "item.qty": "数量（2、500g、1パックなど）",
  "item.category": "カテゴリ",
  "item.note": "メモ（青いキャップのやつ など）",
  "item.deleteConfirm": "「{name}」を削除しますか？",

  "store.promptNew": "お店の名前",
  "store.promptRename": "新しい名前",
  "store.deleteConfirm": "「{name}」を削除しますか？",

  "settings.title": "設定",
  "settings.stores": "お店",
  "settings.storesHelp": "ここの並び順が、買い物リストの並び順になります。",
  "settings.storesEmpty": "まだ登録がありません。",
  "settings.moveUp": "上へ",
  "settings.moveDown": "下へ",
  "settings.rename": "名前を変更",
  "settings.share": "共有",
  "settings.shareHelp":
    "登録するときにこのコードを使うと、同じリストを一緒に使えます。",
  "settings.copied": "コピーしました",
  "settings.clearDone": "購入済みを削除（{n}件）",
  "settings.clearDoneConfirm": "購入済みの{n}件を削除しますか？",
  "settings.logout": "ログアウト（{name}）",
  "settings.language": "言語",

  "common.add": "追加",
  "common.save": "保存",
  "common.delete": "削除",
  "common.close": "閉じる",

  "item.price": "だいたいの値段",
  "item.priceSuggest": "{price} を使う",
  "list.total": "合計 約{amount}",
  "list.groupTotal": "約{amount}",

  "settings.currency": "通貨",
  "settings.notifications": "通知",
  "settings.notifyHelp":
    "普段は通知しません。商品を追加するときにベルを押したときだけ、相手に通知が届きます。",
  "settings.notifyOn": "この端末で有効にする",
  "settings.notifyOff": "この端末で無効にする",
  "settings.notifyTest": "テスト通知を送る",
  "settings.notifyBlocked":
    "ブラウザでこのサイトの通知がブロックされています。ブラウザの設定から許可してください。",
  "settings.notifyUnsupported":
    "このブラウザは通知に対応していません。iPhoneではまずホーム画面に追加してください。",
  "settings.notifyDisabled":
    "サーバーにVAPIDキーが設定されていないため、通知は使えません。",
  "settings.notifyOthers": "相手の端末：{n}台",
  "settings.notifyNoOthers": "相手はまだ通知を有効にしていないので、今は届きません。",
  "settings.notifySent": "送信しました",
  "settings.notifyFailed":
    "送信できませんでした。この端末で通知を一度オフにしてから、もう一度オンにしてください。",

  "list.releaseToNotify": "離すと知らせます",
  "list.notified": "知らせました",
  "bell.on": "追加したら知らせる",
  "bell.off": "知らせずに追加",

  "drag.handle": "{name}を移動",

  "price.medianOf": "{n}回の購入の中央値",
  "price.summary": "だいたい≈{median}（{min}〜{max}、{n}回）",
  "price.once": "前回 {price}",
  "price.byStore": "お店別",
  "price.byKind": "種類別",
  "price.purchases": "購入履歴",
  "price.times": "{n}回",
  "price.more": "あと{n}件を表示",
  "price.historyOffline": "オフラインです。履歴は接続が戻ると表示されます。",
  "receipt.addNew": "＋ リストに追加（購入済み）",
  "receipt.addAs": "＋「{name}」を追加（購入済み）",

  "settings.receipts": "レシートから値段",
  "settings.receiptsHelp":
    "レシートの写真をClaudeに渡し、返ってきたテキストをここに貼り付けてください。保存する前に、どの商品にどの値段が入るか確認できます。",
  "receipt.open": "値段を貼り付け",
  "receipt.copyList": "リストをコピー",
  "receipt.copied": "コピーしました",
  "receipt.title": "値段を貼り付け",
  "receipt.help": "1行に1商品、値段は最後に。最初の行に「🧾 お店 日付」を入れてもかまいません。",
  "receipt.review": "確認する",
  "receipt.store": "レシートのお店",
  "receipt.nothing": "値段のある行が見つかりませんでした。",
  "receipt.use": "{name}を使う",
  "receipt.price": "{name}の値段",
  "receipt.item": "{name}の商品",
  "receipt.search": "リストから検索…",
  "receipt.aiRead": "📷 AIでレシートを読む",
  "receipt.aiReading": "レシートを読んでいます…",
  "receipt.aiLeft": "今日はあと{n}回（無料）",
  "receipt.aiDone": "AIで読み取りました。保存する前に名前と値段を確認してください。",
  "receipt.aiMismatch": "注意：合計（{sum}）がレシートの小計（{printed}）と合いません。値段を確認してください。",
  "receipt.aiLimit": "今日の無料分は使い切りました。明日また使えます。それまではテキストを貼り付けてください。",
  "receipt.aiFailed": "レシートを読み取れませんでした。別の写真（まっすぐ、明るく）で試すか、テキストを貼り付けてください。",
  "receipt.noMatch": "該当する商品がありません",
  "receipt.notInList": "— リストにない —",
  "receipt.skipped": "値段のない{n}行は無視しました",
  "receipt.back": "戻る",
  "receipt.save": "{n}件の値段を保存",
  "receipt.saved": "{n}件の値段を保存しました",

  "undo.action": "元に戻す",
  "undo.need": "「{name}」をリストに戻しました",
  "list.alreadyIn": "もうリストにあります",
  "undo.have": "「{name}」を購入済みにしました",
  "undo.deleted": "「{name}」を削除しました",
  "undo.cleared": "購入済み{n}件を削除しました",
  "review.start": "見直し",
  "review.hint": "必要なものをタップ",
  "review.count": "必要なもの {n}件",
  "review.done": "完了",
  "pattern.title": "そろそろ買う時期",
  "pattern.every": "約{n}日ごと・{since}日前",
  "pattern.days": "いつもは{days}",
  "review.toggle": "{name}：必要",

  "shop.start": "🛒 買い物中",
  "shop.pick": "どのお店にいますか？",
  "shop.noStores": "先に設定でお店を追加してください。",
  "shop.left": "残り{n}件",
  "shop.exit": "終了",
  "shop.inCart": "カゴの中",
  "shop.done": "全部そろいました！",
  "shop.exitTitle": "まだ{n}件残っています",
  "shop.exitHelp": "{store}になかった場合、どうしますか？",
  "shop.keep": "そのままにする",
  "shop.moveTo": "{store}に移す",
  "shop.unassign": "{store}を外す",

  "frequent.title": "いつもの",
  "frequent.empty": "まだありません。購入済みにした商品がここに並び、ワンタップで追加できます。",
  "frequent.search": "買ったものから検索…",
  "frequent.inList": "リストにあります",
  "frequent.add": "追加（{n}）",
  "frequent.pick": "{name}を選択",
  "frequent.forget": "{name}を削除",
  "frequent.forgetConfirm": "「{name}」を候補から外しますか？",
  "suggest.aria": "前に買ったもの",

  "update.ready": "アプリの新しいバージョンがあります。",
  "update.reload": "更新",
  "sync.offline": "オフラインです。このまま使えます。変更は接続が戻ったら送信されます。",
  "sync.pending": "未送信の変更：{n}件",
  "sync.sending": "{n}件の変更を送信中…",
  "item.notifyQueued": "オフラインのため、接続が戻ったら知らせます。",
  "list.notifyQueued": "接続が戻ったら知らせます",
  "photo.offline": "オフラインでは写真を追加できません。",
  "category.mergeConfirm": "「{name}」はすでにあります。2つのカテゴリを1つにまとめますか？",
  "settings.logoutPending":
    "まだ送信していない変更が{n}件あります。今ログアウトすると失われます。ログアウトしますか？",

  "category.promptNew": "カテゴリの名前",
  "category.deleteConfirm":
    "「{name}」を削除しますか？ このカテゴリの商品はカテゴリなしになります。",
  "category.new": "＋ 新しいカテゴリ…",
  "store.new": "＋ 新しいお店…",
  "store.alsoIn": "{names}にもあります",
  "store.pick": "買えるお店",
  "settings.categories": "カテゴリ",
  "settings.categoriesHelp":
    "一度作れば、商品ごとに選ぶだけです。ここの並び順が、カテゴリ別表示の並び順になります。",

  "select.start": "選択",
  "select.done": "完了",
  "select.count": "{n}件を選択中",
  "select.all": "すべて",
  "select.none": "解除",
  "select.setCategory": "カテゴリを設定…",
  "select.setStore": "お店を設定…",
  "select.applied": "{n}件を変更しました",
  "select.toggle": "{name}を選択",
  "select.group": "{name}をすべて選択",

  "push.title": "🥕 買い物リスト",
  "push.body": "{name}が「{item}」を追加しました",
  "push.ping": "{name}さんからのリマインド：「{item}」",
  "push.bought": "{name}が「{item}」を買いました",
  "push.back": "{name}が「{item}」をリストに戻しました",
  "push.test": "通知は正常に動いています。",

  "error.name_required": "お名前を入力してください",
  "error.email_invalid": "メールアドレスが正しくありません",
  "error.password_short": "パスワードは8文字以上にしてください",
  "error.email_taken": "このメールアドレスは登録済みです",
  "error.invalid_code": "招待コードが正しくありません",
  "error.bad_credentials": "メールアドレスかパスワードが違います",
  "error.missing_fields": "入力が足りません",
  "error.item_name_required": "商品名を入力してください",
  "error.store_name_required": "お店の名前を入力してください",
  "error.category_name_required": "カテゴリの名前を入力してください",
  "error.category_exists": "同じ名前のカテゴリがすでにあります",
  "error.not_found": "見つかりません",
  "error.nothing_to_update": "更新する項目がありません",
  "error.unauthorized": "ログインし直してください",
  "error.server_error": "サーバーエラーが発生しました",
  "error.photo_missing": "ファイルがありません",
  "error.photo_type": "対応していない画像形式です",
  "error.photo_large": "画像が大きすぎます",
  "error.upload_failed": "写真をアップロードできませんでした",
  "error.price_invalid": "値段が正しくありません",
  "error.unknown": "エラーが発生しました",
  "error.offline": "オフラインです。ログインにはインターネット接続が必要です。",
  "error.too_many_attempts": "失敗が多すぎます。15分ほど待ってから、もう一度お試しください。",
};

const DICTS: Record<Lang, Record<Key, string>> = { es, ja };

export type T = (key: Key, params?: Record<string, string | number>) => string;

export function makeT(lang: Lang): T {
  const dict = DICTS[lang] ?? DICTS[DEFAULT_LANG];
  return (key, params) => {
    let s = dict[key] ?? es[key] ?? key;
    if (params)
      for (const [k, v] of Object.entries(params))
        s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
}

/** Traduce el código de error que devuelve la API. */
export function errorText(t: T, code: unknown): string {
  const key = `error.${String(code)}` as Key;
  return key in es ? t(key) : t("error.unknown");
}

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && (LANGS as readonly string[]).includes(v);
}

/** Elige idioma a partir de la cabecera Accept-Language del navegador. */
export function pickLang(acceptLanguage: string | null): Lang {
  if (!acceptLanguage) return DEFAULT_LANG;
  const ranked = acceptLanguage
    .split(",")
    .map((part) => {
      const [tag, ...rest] = part.trim().split(";");
      const q = rest.find((r) => r.startsWith("q="));
      return { tag: tag.toLowerCase(), q: q ? Number(q.slice(2)) : 1 };
    })
    .sort((a, b) => b.q - a.q);

  for (const { tag } of ranked) {
    if (tag.startsWith("ja")) return "ja";
    if (tag.startsWith("es")) return "es";
  }
  return DEFAULT_LANG;
}
