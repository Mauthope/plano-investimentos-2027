import "server-only";
import { z } from "zod";

const envSchema = z.object({
  AUTH_USERNAME: z.string().min(1, "AUTH_USERNAME obrigatória"),
  AUTH_PASSWORD: z.string().min(1, "AUTH_PASSWORD obrigatória"),
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET deve ter ao menos 32 caracteres"),
});

export type ServerEnv = z.infer<typeof envSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse({
    AUTH_USERNAME: process.env.AUTH_USERNAME?.trim() || "diretoria",
    AUTH_PASSWORD: process.env.AUTH_PASSWORD?.trim(),
    SESSION_SECRET: process.env.SESSION_SECRET?.trim(),
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Configuração de ambiente inválida: ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
