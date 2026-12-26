const R = require("../docs/regras.js"), assert = require("node:assert"), test = require("node:test");
const dias = (...ds) => Object.fromEntries(ds.map((d, i) => [i + 1, `2026-12-${String(d).padStart(2, "0")}`]));
const seq = (hoje, ...ds) => R.sequencia(dias(...ds), `2026-12-${String(hoje).padStart(2, "0")}`);

test("sem leituras", () => assert.deepEqual(seq(5), { dias: 0, folgas: 2 }));
test("hoje ainda não conta como falta", () => assert.deepEqual(seq(4, 1, 2, 3), { dias: 3, folgas: 2 }));
test("duas faltas são folgas", () => assert.deepEqual(seq(6, 1, 2, 5), { dias: 3, folgas: 0 }));
test("terceira falta em 7 dias encerra", () => assert.equal(seq(6, 1, 2).dias, 0));
test("volta começa em 1", () => assert.deepEqual(seq(6, 1, 2, 6), { dias: 1, folgas: 2 }));
test("faltas antigas saem da conta", () => assert.deepEqual(seq(11, 1, 4, 5, 6, 7, 8, 9, 10, 11), { dias: 9, folgas: 2 }));
test("duas leituras no mesmo dia somam 1", () => assert.equal(seq(2, 1, 2, 2).dias, 2));
test("marcação sem data não soma", () => assert.equal(R.sequencia({ 1: "", 2: "2026-12-02" }, "2026-12-02").dias, 1));
test("próxima é a primeira não lida", () => {
  assert.equal(R.proxima({}), 1);
  assert.equal(R.proxima({ 1: "", 3: "" }), 2);
  assert.equal(R.proxima(Object.fromEntries(Array.from({ length: 365 }, (_, i) => [i + 1, ""]))), null);
});
test("término", () => {
  assert.equal(R.termino({}, "2027-01-01"), "2027-12-31");
  assert.equal(R.termino({ 1: "2027-01-01" }, "2027-01-01"), "2027-12-31");
});
test("salmos", () => assert.deepEqual([8, 9, 22, 112, 113, 115, 145, 146, 148].map(R.salmoAtual),
  ["8", "9 e 10", "23", "113", "114 e 115", "116", "146", "147", "148"]));
test("código inválido é recusado", () => {
  assert.equal(R.validar({}), null);
  assert.deepEqual(R.validar({ lidas: { 1: "2026-12-01", 2: "<x>", 400: "", a: "" } }), { 1: "2026-12-01", 2: "" });
});
