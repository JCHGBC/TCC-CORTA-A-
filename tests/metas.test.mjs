/** RF-05 — Metas financeiras */
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { createUserWithEmailAndPassword, getAuth, resetAuth } from "firebase/auth";
import { readCollection, resetDatabase } from "firebase/firestore";

const { goalSchema } = await import("@/lib/validations");
const { goalProgress, isGoalCompleted } = await import("@/lib/finance");
const { goalService } = await import("@/services/goal.service");

const input = {
  name: "Viagem para Florianópolis",
  targetAmount: 250000,
  currentAmount: 182000,
  deadline: "2027-01-31",
  color: "#7c3aed",
};

const form = {
  name: input.name,
  description: "",
  targetAmount: "R$ 2.500,00",
  currentAmount: "R$ 1.820,00",
  deadline: input.deadline,
  color: input.color,
};

let path;
const savedAmount = () => readCollection(path)[0].valorAtualCentavos;

describe("Metas financeiras", () => {
  beforeEach(async () => {
    resetAuth();
    resetDatabase();
    const { user } = await createUserWithEmailAndPassword(getAuth(), "maria@email.com", "Senha123");
    path = `usuarios/${user.uid}/metas`;
  });

  test("aceita uma meta com dados corretos", () => {
    assert.equal(goalSchema.safeParse(form).success, true);
  });

  test("recusa valor guardado maior que o valor da meta", () => {
    const result = goalSchema.safeParse({ ...form, currentAmount: "R$ 2.500,01" });
    assert.equal(result.success, false);
    assert.equal(result.error.issues[0].path[0], "currentAmount");
  });

  test("grava os valores da meta em centavos", async () => {
    await goalService.create(input);
    const [saved] = readCollection(path);
    assert.equal(saved.valorAlvoCentavos, 250000);
    assert.equal(saved.valorAtualCentavos, 182000);
  });

  test("calcula 73% de progresso", async () => {
    assert.equal(goalProgress(await goalService.create(input)), 73);
  });

  test("marca a meta como concluída ao chegar em 100%", async () => {
    const goal = await goalService.create(input);
    const updated = await goalService.move(goal.id, "deposit", 68000);
    assert.equal(goalProgress(updated), 100);
    assert.equal(isGoalCompleted(updated), true);
  });

  test("atualiza o valor guardado ao guardar dinheiro", async () => {
    const goal = await goalService.create(input);
    await goalService.move(goal.id, "deposit", 10000);
    assert.equal(savedAmount(), 192000);
  });

  test("atualiza o valor guardado ao retirar dinheiro", async () => {
    const goal = await goalService.create(input);
    await goalService.move(goal.id, "withdraw", 2000);
    assert.equal(savedAmount(), 180000);
  });

  test("recusa retirada maior que o valor guardado sem alterar a meta", async () => {
    const goal = await goalService.create(input);
    await assert.rejects(goalService.move(goal.id, "withdraw", 182001), /não pode retirar mais/);
    assert.equal(savedAmount(), 182000);
  });
});
