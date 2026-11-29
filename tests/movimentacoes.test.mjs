/** RF-03 e RF-04 — Registro de entradas e saídas */
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { createUserWithEmailAndPassword, getAuth, resetAuth } from "firebase/auth";
import { collection, doc, readCollection, resetDatabase, setDoc } from "firebase/firestore";

const { transactionSchema } = await import("@/lib/validations");
const { parseCurrency } = await import("@/lib/masks");
const { calculateTotals } = await import("@/lib/finance");
const { transactionService } = await import("@/services/transaction.service");

const form = {
  description: "Lanche",
  amount: "R$ 23,45",
  categoryId: "alimentacao",
  date: "2026-10-10",
  paymentMethod: "pix",
  notes: "",
};

const expense = {
  type: "saida",
  description: "Lanche",
  amount: parseCurrency("R$ 23,45"),
  categoryId: "alimentacao",
  date: "2026-10-10",
  paymentMethod: "pix",
};

const income = { ...expense, type: "entrada", description: "Salário", amount: 738279, categoryId: "salario" };

let path;

function assertRejected(data, field) {
  const result = transactionSchema.safeParse(data);
  assert.equal(result.success, false);
  assert.ok(result.error.issues.some((issue) => issue.path[0] === field), `esperava erro no campo ${field}`);
}

describe("Registro de entradas e saídas", () => {
  beforeEach(async () => {
    resetAuth();
    resetDatabase();
    const { user } = await createUserWithEmailAndPassword(getAuth(), "maria@email.com", "Senha123");
    path = `usuarios/${user.uid}/movimentacoes`;
    const categories = collection({}, "usuarios", user.uid, "categorias");
    await setDoc(doc(categories, "alimentacao"), { nome: "Alimentação", tipo: "saida" });
    await setDoc(doc(categories, "salario"), { nome: "Salário", tipo: "entrada" });
  });

  test("aceita uma movimentação com dados corretos", () => {
    assert.equal(transactionSchema.safeParse(form).success, true);
  });

  test("recusa descrição curta ou longa demais", () => {
    assertRejected({ ...form, description: "a" }, "description");
    assertRejected({ ...form, description: "a".repeat(61) }, "description");
  });

  test("recusa valor vazio ou igual a zero", () => {
    assertRejected({ ...form, amount: "" }, "amount");
    assertRejected({ ...form, amount: "R$ 0,00" }, "amount");
  });

  test("recusa sem categoria, data ou forma de pagamento", () => {
    assertRejected({ ...form, categoryId: "" }, "categoryId");
    assertRejected({ ...form, date: "" }, "date");
    assertRejected({ ...form, paymentMethod: "" }, "paymentMethod");
  });

  test("recusa categoria de outro tipo e não grava nada", async () => {
    await assert.rejects(transactionService.create({ ...expense, categoryId: "salario" }), /Categoria inválida/);
    assert.equal(readCollection(path).length, 0);
  });

  test("grava R$ 23,45 como 2345 centavos", async () => {
    await transactionService.create(expense);
    assert.equal(readCollection(path)[0].valorCentavos, 2345);
  });

  test("recalcula o saldo do mês depois de uma saída", async () => {
    await transactionService.create(income);
    const before = calculateTotals(await transactionService.list({ month: "2026-10" }));

    await transactionService.create(expense);
    const after = calculateTotals(await transactionService.list({ month: "2026-10" }));

    assert.equal(before.balance, 738279);
    assert.equal(after.balance, 735934);
    assert.equal(after.expense, 2345);
  });

  test("recalcula o saldo depois de excluir uma movimentação", async () => {
    await transactionService.create(income);
    const created = await transactionService.create(expense);

    await transactionService.remove(created.id);

    assert.equal(calculateTotals(await transactionService.list()).balance, 738279);
  });
});
