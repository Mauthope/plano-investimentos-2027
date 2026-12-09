import { describe, expect, it } from "vitest";
import {
  hashPassword,
  safeCompareStrings,
  verifyPassword,
} from "@/lib/auth/password";
import { createSessionToken, verifySessionToken } from "@/lib/auth/token";

describe("local auth", () => {
  it("hashes and verifies passwords safely", () => {
    const hash = hashPassword("SenhaExemplo@2027");
    expect(verifyPassword("SenhaExemplo@2027", hash)).toBe(true);
    expect(verifyPassword("errada", hash)).toBe(false);
  });

  it("compares strings in constant time", () => {
    expect(safeCompareStrings("diretoria", "diretoria")).toBe(true);
    expect(safeCompareStrings("diretoria", "outro")).toBe(false);
  });

  it("signs and verifies HMAC session tokens", () => {
    const secret = "super-segredo-local-de-teste-com-mais-de-32-caracteres";
    const token = createSessionToken(
      {
        userId: "local-diretoria",
        username: "diretoria",
        displayName: "Diretoria Executiva",
        role: "diretoria",
      },
      secret
    );
    const verified = verifySessionToken(token, secret);
    expect(verified?.username).toBe("diretoria");
    expect(verifySessionToken(token, `${secret}-tampered`)).toBeNull();
  });
});
