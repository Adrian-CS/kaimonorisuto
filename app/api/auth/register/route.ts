import { createSession, hashPassword } from "@/lib/auth";
import { fail, handler, json } from "@/lib/api";
import { getDb, getEnv, newCode, newId, now } from "@/lib/db";
import { clientIp, isBlocked, recordFailure } from "@/lib/ratelimit";

export const POST = handler(async (req: Request) => {
  const body = (await req.json()) as {
    name?: string;
    email?: string;
    password?: string;
    inviteCode?: string;
    signupCode?: string;
    householdName?: string;
  };

  const name = body.name?.trim();
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";
  const inviteCode = body.inviteCode?.trim().toUpperCase();

  if (!name) return fail("name_required");
  if (!email || !email.includes("@")) return fail("email_invalid");
  if (password.length < 8) return fail("password_short");

  const db = await getDb();
  const t = now();

  const existing = await db
    .prepare("SELECT id FROM users WHERE email = ?")
    .bind(email)
    .first();
  if (existing) return fail("email_taken");

  // Hogar nuevo (si no hay código) y usuario van en un solo batch: si dos
  // altas con el mismo email llegan a la vez, la segunda falla entera por el
  // UNIQUE y no deja un hogar huérfano.
  let householdId: string;
  const stmts = [];

  if (inviteCode) {
    // Los códigos son cortos: sin límite se podrían ir probando hasta dar
    // con la lista de otra casa.
    const ipKey: Parameters<typeof isBlocked>[0] = [["code", clientIp(req)]];
    if (await isBlocked(ipKey)) return fail("too_many_attempts", 429);
    const h = await db
      .prepare("SELECT id FROM households WHERE invite_code = ?")
      .bind(inviteCode)
      .first<{ id: string }>();
    if (!h) {
      await recordFailure(ipKey);
      return fail("invalid_code");
    }
    householdId = h.id;
  } else {
    // Crear una lista nueva exige el código de alta (secret SIGNUP_CODE). Sin
    // él cualquiera que diera con la URL podría abrir cuentas y llenar R2 de
    // fotos o gastar la cuota de IA. Sin el secret configurado, nadie crea
    // listas nuevas (unirse con un código de invitación sigue funcionando).
    const expected = (await getEnv()).SIGNUP_CODE?.trim();
    if (!expected) return fail("signup_closed", 403);
    const ipKey: Parameters<typeof isBlocked>[0] = [["signup", clientIp(req)]];
    if (await isBlocked(ipKey)) return fail("too_many_attempts", 429);
    if (!(await sameText(body.signupCode?.trim() ?? "", expected))) {
      await recordFailure(ipKey);
      return fail("invalid_signup_code");
    }
    householdId = newId();
    const householdName = body.householdName?.trim() || `Casa de ${name}`;
    stmts.push(
      db
        .prepare(
          "INSERT INTO households (id, name, invite_code, created_at) VALUES (?, ?, ?, ?)",
        )
        .bind(householdId, householdName, newCode(), t),
    );
  }

  const userId = newId();
  stmts.push(
    db
      .prepare(
        "INSERT INTO users (id, household_id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .bind(userId, householdId, name, email, await hashPassword(password), t),
  );
  try {
    await db.batch(stmts);
  } catch (err) {
    if (String(err).includes("UNIQUE")) return fail("email_taken");
    throw err;
  }

  await createSession(userId);
  return json({ ok: true });
});

/** Compara sin cortocircuitar en el primer carácter distinto. */
async function sameText(a: string, b: string): Promise<boolean> {
  const hash = async (x: string) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(x)));
  const [ha, hb] = await Promise.all([hash(a), hash(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha[i] ^ hb[i];
  return diff === 0;
}
