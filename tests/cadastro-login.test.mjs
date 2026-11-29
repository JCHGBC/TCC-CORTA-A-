/** RF-01 e RF-02 — Cadastro e login de usuários */
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { resetAuth } from "firebase/auth";
import { readCollection, readDocument, resetDatabase } from "firebase/firestore";

const { loginSchema, registerSchema } = await import("@/lib/validations");
const { authService } = await import("@/services/auth.service");

const valid = {
  name: "Maria Silva",
  email: "maria@email.com",
  phone: "(47) 99999-8888",
  password: "Senha123",
  confirmPassword: "Senha123",
  acceptTerms: true,
};

/** Confere que o formulário foi recusado e que o erro está no campo esperado. */
function assertRejected(schema, data, field) {
  const result = schema.safeParse(data);
  assert.equal(result.success, false);
  assert.ok(result.error.issues.some((issue) => issue.path[0] === field), `esperava erro no campo ${field}`);
}

describe("Cadastro e login de usuários", () => {
  beforeEach(() => {
    resetAuth();
    resetDatabase();
  });

  test("aceita o cadastro com dados corretos", () => {
    assert.equal(registerSchema.safeParse(valid).success, true);
  });

  test("recusa e-mail inválido", () => {
    assertRejected(registerSchema, { ...valid, email: "maria@email" }, "email");
  });

  test("recusa telefone sem DDD", () => {
    assertRejected(registerSchema, { ...valid, phone: "99999-8888" }, "phone");
  });

  test("recusa senha fraca", () => {
    for (const password of ["Ab1", "somenteletras", "12345678"]) {
      assertRejected(registerSchema, { ...valid, password, confirmPassword: password }, "password");
    }
  });

  test("recusa senhas diferentes", () => {
    assertRejected(registerSchema, { ...valid, confirmPassword: "Senha124" }, "confirmPassword");
  });

  test("recusa o cadastro sem aceitar os termos", () => {
    assertRejected(registerSchema, { ...valid, acceptTerms: false }, "acceptTerms");
  });

  test("recusa login sem senha", () => {
    assertRejected(loginSchema, { email: valid.email, password: "", remember: false }, "password");
  });

  test("grava o perfil sem a senha e cria 14 categorias padrão", async () => {
    const user = await authService.register(valid);

    const profile = readDocument(`usuarios/${user.id}`);
    assert.equal(profile.nome, "Maria Silva");
    assert.equal(profile.email, "maria@email.com");
    assert.equal(JSON.stringify(profile).includes(valid.password), false);

    const categories = readCollection(`usuarios/${user.id}/categorias`);
    assert.equal(categories.length, 14);
    assert.equal(categories.filter((c) => c.tipo === "entrada").length, 5);
    assert.equal(categories.filter((c) => c.tipo === "saida").length, 9);
  });
});
