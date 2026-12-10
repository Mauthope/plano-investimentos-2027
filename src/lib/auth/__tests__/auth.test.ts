import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSessionToken, verifySessionToken } from "@/lib/auth/token";
import { validateStrongPassword } from "@/lib/security/validation";

describe("supabase auth & session tokens", () => {
  it("hashes and verifies passwords safely with scrypt", () => {
    const hash = hashPassword("SenhaExemplo@2027");
    expect(verifyPassword("SenhaExemplo@2027", hash)).toBe(true);
    expect(verifyPassword("errada", hash)).toBe(false);
  });

  it("validates minimum password rules", () => {
    expect(validateStrongPassword("12345")).not.toBeNull();
    expect(validateStrongPassword("Senha1")).toBeNull();
  });

  it("signs and verifies HMAC session tokens with jti and sessionVersion", () => {
    const secret = "super-segredo-local-de-teste-com-mais-de-32-caracteres";
    const token = createSessionToken(
      {
        userId: "00000000-0000-4000-8000-000000000001",
        username: "diretoria",
        displayName: "Diretoria Executiva",
        role: "director",
      },
      secret,
      { sessionVersion: 3 }
    );
    const verified = verifySessionToken(token, secret);
    expect(verified?.username).toBe("diretoria");
    expect(verified?.sv).toBe(3);
    expect(verifySessionToken(token, `${secret}-tampered`)).toBeNull();
  });
});
