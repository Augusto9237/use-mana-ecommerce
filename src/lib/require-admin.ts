import { headers } from "next/headers";

import { auth } from "@/lib/auth";

/**
 * Garante que a requisição atual vem de um administrador autenticado.
 * Use na PRIMEIRA linha de toda server action ou rota que só o admin pode executar:
 * server actions são endpoints HTTP públicos, então a checagem precisa estar no servidor.
 */
export async function requireAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user) {
    throw new Error("Usuário não autenticado");
  }

  if (session.user.role !== "admin") {
    throw new Error("Acesso negado: apenas administradores");
  }

  return session;
}
