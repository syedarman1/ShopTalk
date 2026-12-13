import { test } from "node:test";
import assert from "node:assert/strict";
import { answerDemo } from "../lib/answerDemo.mjs";
import { DEMO_SCRIPT } from "../lib/demoData.mjs";
import { composeDemoState } from "../lib/demoSequencer.mjs";

test("casual order counts stay local and respect the requested period", () => {
  for (const q of ["How many orders sold\\", "How many orders sold", "How many  orders did we get today?!", "Total orders"]) {
    const result = answerDemo(q);
    assert.match(result.reply, /18 orders today/);
    assert.equal(result.event.type, "sales");
  }
  assert.match(answerDemo("How many orders were placed yesterday?").reply, /15 orders/);
  assert.match(answerDemo("How many orders sold in the last 90 days?").reply, /500 orders/);
  assert.match(answerDemo("How many orders sold in Canada?").reply, /can’t verify/);
});

test("shortcuts still use the original exchanges", () => {
  for (const step of DEMO_SCRIPT) assert.equal(answerDemo(step.question), step);
  assert.equal(answerDemo("   "), null);
});

for (const [question, type, expected] of [
  ["What was yesterday's revenue?", "sales", "$2,100.00"],
  ["How many orders today?", "sales", "18 orders"],
  ["Did #1042 ship?", "orders", "still unfulfilled"],
  ["Show order 1041", "orders", "$92.50"],
  ["How many hoodies are left?", "products", "7 in stock"],
  ["Price of the tote?", "products", "$42.00"],
  ["What's Ada’s total spend?", "customers", "$1,840.00"],
]) {
  test(question, () => {
    const step = answerDemo(question);
    assert.equal(step.question, question);
    assert.equal(step.event.type, type);
    assert.ok(step.reply.includes(expected));
  });
}

test("unsupported messages preserve the previous report without logging fake actions", () => {
  const history = [{step: DEMO_SCRIPT[0], ts: 0}];
  for (const question of ["Cancel order #1042", "Sales last week?", "order #9999", "hello"]) {
    const step = answerDemo(question);
    const state = composeDemoState(history, {step, ts: 1, phase: "result"});
    assert.equal(state.activity.length, 1);
    assert.equal(state.latest, DEMO_SCRIPT[0].event);
    assert.equal(state.chat.at(-1).text, step.reply);
  }
});
