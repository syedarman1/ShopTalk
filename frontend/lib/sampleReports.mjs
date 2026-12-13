import { DEMO_SCRIPT } from "./demoData.mjs";
import { money } from "./format.mjs";

const [sales, recent, stock, repeat] = DEMO_SCRIPT.map(s => s.event.detail);
const usd = cents => money(cents / 100, "USD");
const sum = (rows, get) => rows.reduce((total, row) => total + get(row), 0);
const cents = value => Math.round(value * 100);

// Deterministic fixtures. Monetary calculations use integer cents.
const extras = ["Alpine", "Coastal", "Ridge", "Forest", "Summit"].flatMap(prefix =>
  ["Pack", "Cap", "Bottle", "Jacket", "Belt", "Shirt", "Mug", "Vest", "Wallet"].map(item => prefix + " " + item));
export const catalog = [...stock, ...extras.map((title,i) => ({
  title, price: 15 + (i * 17 % 75), totalInventory: 24 + i * 7 % 80, status: "ACTIVE",
}))].map(p => ({...p, cost: Math.round(cents(p.price) * 0.55)}));

const buyers = [...new Set([...repeat.map(c=>c.name), ...recent.map(o=>o.customer)])];
while (buyers.length < 100) buyers.push("Customer " + (buyers.length+1));
function split(amount, count, i) {
  return Math.floor(amount/count) + Number(i < amount % count);
}
function makeOrders() {
  const rows = recent.map(o => ({buyer:o.customer, total:cents(o.total), age:0, shipped:o.fulfillmentStatus === "FULFILLED"}));
  for (const [age,count,total] of [[0,13,cents(sales.totalsByCurrency.USD)-sum(rows,r=>r.total)], [1,15,cents(sales.comparison.totalsByCurrency.USD)]]) {
    for (let i=0; i<count; i++) rows.push({age, total:split(total,count,i)});
  }
  // Keep the featured customers' history consistent with their profile cards.
  for (const c of repeat) {
    const previous = rows.filter(o=>o.buyer === c.name);
    const remaining = cents(c.amountSpent) - sum(previous,o=>o.total);
    const count = c.orders - previous.length;
    for (let i=0; i<count; i++) rows.push({buyer:c.name, age:2 + i*7, total:split(remaining,count,i)});
  }
  for (let i=0;rows.length<500;i++) rows.push({age:2+i%88, total:2500 + i*743%14500});
  let nextBuyer=4;
  rows.sort((a,b)=>a.age-b.age);
  return rows.map((row,i)=>{
    // Reserve the last twelve profiles for older orders (lapsed customers).
    const buyer = row.buyer ?? buyers[4 + (nextBuyer++ - 4) % (row.age < 30 ? 84 : 96)];
    const refunded = i>32 && i%23===0;
    return {...row,buyer, name:"#"+(1042-i), cost:Math.round(row.total*0.55),
      shipped:row.shipped ?? (row.age>1 || i%3!==0), refunded,
      dispute: !refunded && i>32 && i%79===0};
  });
}
export const orders = makeOrders();
export const profiles = buyers.map(name=>{
  const rows = orders.filter(o=>o.buyer===name);
  return {name, count:rows.length, spent:sum(rows,o=>o.total)};
});

export const metrics = ["sales","gross_profit","refunds","disputes","unshipped","inventory_value","inventory_margin","highest_spend","highest_average","peak_hour","unknown"];
export const windows = ["today","yesterday","7d","30d","90d","last_week","all"];
export function calculate(metric, period) {
  const unsupported = "I can’t verify that from the sample store. Try asking about sales over 7 days, inventory value or customer spending.";
  if (!metrics.includes(metric) || (!windows.includes(period) && !/^(?:[1-9]|[1-8]\d|90)d$/.test(period))) return unsupported;
  if (metric === "unknown") return unsupported;
  if (metric === "peak_hour") {
    if (!["today","yesterday"].includes(period)) return unsupported;
    const key = period === "today" ? "value" : "prev";
    const peak = sales.series.points.reduce((a,b)=>a[key]>=b[key]?a:b);
    return "The busiest sales hour " + period + " was " + peak.label + "m at " + usd(cents(peak[key])) + ".";
  }
  if (metric.startsWith("inventory_")) {
    if (period !== "all" && period !== "today") return unsupported;
    const active = catalog.filter(p=>p.status==="ACTIVE");
    const value = sum(active,p=>p.totalInventory*cents(p.price));
    const margin = value - sum(active,p=>p.totalInventory*p.cost);
    return "Selling all " + sum(active,p=>p.totalInventory) + " active units at list price would bring in " + usd(value) + " with an estimated " + usd(margin) + " gross profit before fees.";
  }
  const span = {today:1,yesterday:1,"7d":7,"30d":30,"90d":90,last_week:7,all:90}[period] ?? Number.parseInt(period,10);
  const start = period === "yesterday" ? 1 : period === "last_week" ? 1 : 0;
  const label = period==="last_week" ? "Previous 7 full days" : span===1 ? period : "Last " + span + " days including today";
  const rows = orders.filter(o=>o.age>=start && o.age<start+span);
  if (metric.startsWith("highest_")) {
    const grouped = new Map();
    for (const o of rows) {
      const entry = grouped.get(o.buyer) ?? {count:0,total:0};
      entry.count++;
      entry.total+=o.total;
      grouped.set(o.buyer,entry);
    }
    const avg = metric==="highest_average";
    const score = r=>avg ? r.total/r.count : r.total;
    const [name,r]=[...grouped].sort((a,b)=>score(b[1])-score(a[1]))[0];
    return label + " — " + name + " leads with " + usd(score(r)) + (avg?" per order":" spent") + " across " + r.count + " orders before refunds.";
  }
  if (metric==="sales") return label + " — " + usd(sum(rows,o=>o.total)) + " in gross sales across " + rows.length + " orders before refunds.";
  if (metric==="gross_profit") return label + " — estimated gross profit of " + usd(sum(rows,o=>o.refunded?0:o.total-o.cost)) + " after full returns, before fees and overhead.";
  const matches = rows.filter(o=>metric==="refunds"?o.refunded:metric==="disputes"?o.dispute:!o.shipped);
  return label + " — " + matches.length + " " + ({refunds:"fully refunded",disputes:"disputed",unshipped:"unshipped"})[metric] + " orders worth " + usd(sum(matches,o=>o.total)) + " by order date.";
}
