import {test} from "node:test";
import assert from "node:assert/strict";
import {calculate, catalog, orders, profiles} from "../lib/sampleReports.mjs";
import {answerDemo} from "../lib/answerDemo.mjs";

test("demo records match opening cards and cover all days",()=>{
  assert.deepEqual([catalog.length,orders.length,profiles.length,new Set(orders.map(o=>o.age)).size],[50,500,100,90]);
  assert.ok(calculate("sales","today").includes("$2,480.00"));
  assert.ok(calculate("sales","yesterday").includes("$2,100.00"));
  assert.equal(profiles[0].spent,184000);
  assert.equal(profiles[0].count,12);
  assert.equal(profiles.reduce((n,p)=>n+p.count,0),500);
  assert.ok(profiles.every(p=>p.count>0));
  assert.ok(orders.some(o=>o.refunded) && orders.some(o=>o.dispute));
});
test("deeper questions calculate from the local store even without AI",()=>{
  for (const [q,expected] of [
    ["How much money is tied up in unshipped orders?", "1,663.85"],
    ["What share of sales came from my top 5 customers?", "of gross sales"],
    ["What if I sold all inventory at 20% off?", "127,382.40"],
    ["Compare sales over the last 7 days vs the previous 7 days", "+71.2%"],
    ["Which customers haven’t ordered in 30 days?", "12 of 100"],
    ["What was my median order value today?", "138.96"],
    ["How many orders over $100 today?", "16 orders"],
    ["Which products have fewer than 10 units?", "Trail Hoodie"],
    ["What hour had the most sales today?", "5pm"],
  ]) {
    const result = answerDemo(q);
    assert.ok(result.reply.includes(expected),result.reply);

  }
});
test("local answers cover edge cases and don't shadow complex requests",()=>{
  assert.match(answerDemo("What if I sold all my remaining inventory?").reply,/gross profit/);
  assert.match(answerDemo("Which customer generates the most revenue per order?").reply,/per order/);
  assert.match(answerDemo("order #750").reply,/#750/);
  assert.match(answerDemo("How many orders were refunded over 30 days?").reply,/refunded/);
  assert.match(answerDemo("Why did sales spike?").reply,/can’t establish/);
});
test("period follow-ups, casual language and local analytics",()=>{
  const first = answerDemo("Can you tell me how much did we make today?");
  assert.match(first.reply,/2,480/);
  assert.match(answerDemo("What about yesterday?",first.context).reply,/2,100/);
  assert.match(answerDemo("How many oders sold").reply,/18 orders/);
  assert.match(answerDemo("Show our revenue over the past 14 days").reply,/14 days/);
  assert.match(answerDemo("How much gross profit did we make today?").reply,/margin/);
  assert.match(answerDemo("Best sales day in the last 30 days").reply,/gross sales/);
  assert.match(answerDemo("Sales last 120 days").reply,/can’t verify/);
});
