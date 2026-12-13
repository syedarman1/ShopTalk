import { catalog, orders, calculate } from "./sampleReports.mjs";
import { money } from "./format.mjs";

const usd = cents => money(cents / 100, "USD");
const sum = rows => rows.reduce((n,o)=>n+o.total,0);
const pct = (n,d) => d ? (100*n/d).toFixed(1)+"%" : "unavailable";
const active = catalog.filter(p=>p.status==="ACTIVE");
const retail = p => Math.round(p.price*100)*p.totalInventory;

// Optional period and threshold slots are resolved locally, never by guessing amounts.
export function explore(q) {
  if (/\b(by product|by country|by city|in canada|next|forecast|net|tax|shipping cost|excluding|except|without)\b/.test(q)) return;
  const inactive = q.match(/(?:havent|hasnt|not|no|inactive|lapsed|dormant).*(\b\d+) days/);
  if (inactive && /customers?|buyers?|people/.test(q)) {
    const days = Number(inactive[1]);
    if (days<1 || days>90) return;
    const last = new Map();
    for (const o of orders) if (!last.has(o.buyer)) last.set(o.buyer,o.age);
    const names = [...last].filter(([,age])=>age>=days).map(([name])=>name);
    return names.length + " of " + last.size + " customers haven’t ordered in the last " + days + " days." +
      (names.length ? " " + names.slice(0,4).join(", ") + (names.length>4 ? " and " + (names.length-4) + " more." : ".") : "");
  }
  if (/\b(inventory|stock|products?|units|skus?)\b/.test(q) && !/\b(days|week|yesterday|sales|orders|customers)\b/.test(q)) {
    const minimum = q.match(/(?:below|less than|fewer than|under) (\d+)\b(?!\.)/);
    if (minimum && !/price|cost|dollars/.test(q)) {
      const low = active.filter(p=>p.totalInventory<Number(minimum[1])).sort((a,b)=>a.totalInventory-b.totalInventory);
      return low.length + (low.length===1 ? " active product has" : " active products have") + " fewer than " + minimum[1] + " units." +
        (low.length ? " Lowest stock: " + low.slice(0,3).map(p=>p.title+" ("+p.totalInventory+")").join(", ")+ "." : "");
    }
    if (/most|highest|largest|biggest/.test(q) && /tied up|worth|value|capital/.test(q)) {
      const cost = /capital|cost|tied up/.test(q);
      const value = p=>cost ? p.cost*p.totalInventory : retail(p);
      const top = [...active].sort((a,b)=>value(b)-value(a))[0];
      return top.title + " leads with " + top.totalInventory + " units worth " + usd(value(top)) + (cost?" at cost.":" at retail.");
    }
    const discount = q.match(/(\d+(?:\.\d+)?)% (?:off|discount)/);
    if (discount && /all|entire|everything/.test(q) && Number(discount[1])<=100) {
      const revenue = Math.round(active.reduce((n,p)=>n+retail(p),0)*(1-Number(discount[1])/100));
      const cost = active.reduce((n,p)=>n+p.cost*p.totalInventory,0);
      return "Selling all active stock at " + discount[1] + "% off would bring in " + usd(revenue) + " with " + usd(revenue-cost) + " estimated gross profit before fees.";
    }
  }
  if (/peak|busiest|best hour|what (?:time|hour)/.test(q) && /hour|time/.test(q) && /sales|revenue|sold|sell/.test(q) && !/days|week|month/.test(q))
    return calculate("peak_hour",q.includes("yesterday")?"yesterday":"today");

  const range = q.match(/\b(\d+) days?\b/);
  if (/months?|years?|weekends?|monday|friday|product|hoodie|tote|#\d|ada|grace|alan|katherine/.test(q)) return;
  const days = range ? Number(range[1]) : /today|yesterday/.test(q) ? 1 : /week/.test(q)?7:90;
  if (days<1 || days>90) return;
  const compare = /compare|versus|\bvs\b|previous period|prior period|week over week|today.*yesterday|yesterday.*today/.test(q);
  const start = !compare && /yesterday|last week/.test(q) ? 1 : 0;
  const rows = orders.filter(o=>o.age>=start && o.age<start+days);
  const label = start ? (days===1?"Yesterday":"Previous 7 full days") : days===1?"Today":"Last "+days+" days";
  const total = sum(rows);
  if (compare && /sales|revenue|orders/.test(q)) {
    if (days*2>90 || /refun|dispute|unship|average/.test(q)) return;
    const prior = orders.filter(o=>o.age>=days && o.age<days*2);
    const delta = total-sum(prior);
    return label + " vs " + (days===1?"yesterday":"the preceding "+days+" days") + " — " + usd(total) + " vs " + usd(sum(prior)) + " in gross sales (" + (delta>=0?"+":"−") + pct(Math.abs(delta),sum(prior)) + "), " + rows.length + " vs " + prior.length + " orders.";
  }
  if (compare) return;
  const threshold = q.replace(/\bover \d+ days?\b/, "").match(/(over|above|more than|under|below|less than) \$?(\d+(?:\.\d{1,2})?)\b/);
  if (threshold && /orders/.test(q) && !/refund|ship|customer|dispute/.test(q)) {
    const amount = Math.round(Number(threshold[2])*100);
    const over = /over|above|more/.test(threshold[1]);
    const matches = rows.filter(o=>over?o.total>amount:o.total<amount);
    return label + " — " + matches.length + " orders " + (over?"above ":"below ") + usd(amount) + ", totaling " + usd(sum(matches)) + " before refunds.";
  }
  if (threshold || /[$%]/.test(q) && !/what %|% of/.test(q)) return;
  const filters = [/refund/,/disput|chargeback/,/unshipped|unfulfilled|not shipped|need shipping|awaiting shipment|havent shipped/];
  const hit = filters.map(re=>re.test(q));
  if (hit.filter(Boolean).length===1 && !/customer|profit/.test(q)) {
    const matches = rows.filter(o=>hit[0]?o.refunded:hit[1]?o.dispute:!o.shipped);
    return label + " — " + matches.length + " of " + rows.length + " orders " + (hit[0]?"refunded":hit[1]?"disputed":"unshipped") + " (" + pct(matches.length,rows.length) + "), worth " + usd(sum(matches)) + " by order date.";
  }
  if (hit.some(Boolean)) return;
  if (/\b(profit|margin)\b/.test(q) && !/inventory|stock|items|products?|customers?|discount/.test(q)) {
    const profit = rows.reduce((n,o)=>n+(o.refunded?0:o.total-o.cost),0);
    const retained = sum(rows.filter(o=>!o.refunded));
    return label + " — estimated gross profit " + usd(profit) + " (" + pct(profit,retained) + " margin) after returns, before fees and overhead.";
  }
  if (/\b(best|highest|strongest|biggest|slowest|lowest|worst)\b/.test(q) && /\bday\b/.test(q) && /sales|revenue/.test(q)) {
    const daily = Array.from({length:days},(_,i)=>sum(rows.filter(o=>o.age===start+i)));
    const amount = /slowest|lowest|worst/.test(q) ? Math.min(...daily) : Math.max(...daily);
    const age = start+daily.indexOf(amount);
    return label+" — "+usd(amount)+" gross sales "+(age===0?"today":age===1?"yesterday":age+" days ago")+".";
  }
  if (/^(?:(?:who|which customer) (?:has |had )?)?(?:spent the most|top spender|highest spending customer|highest average order value|most revenue per order)(?: (?:in |over )?(?:the )?(?:last |past )?\d+ days| today| yesterday)?$/.test(q))
    return calculate(/average|per order/.test(q)?"highest_average":"highest_spend",start?"yesterday":days+"d");
  if (/^(?:show |what (?:were|are) |whats |what is )?(?:my |our |total |gross )*(?:sales|revenue|orders|order count|how many orders(?: sold| did we get)?|aov)(?: (?:in |over |for |from )?(?:the )?(?:last |past )?\d+ days| last week| today| yesterday)?$/.test(q) && (range || /last week|aov/.test(q)))
    return label+" — "+usd(total)+" in gross sales across "+rows.length+" orders, averaging "+usd(total/rows.length)+".";
  const top = q.match(/top (\d+) (?:customers|buyers|spenders)/);
  if (top && Number(top[1])>0) {
    const spent = new Map();
    for (const o of rows) spent.set(o.buyer,(spent.get(o.buyer)||0)+o.total);
    const leaders = [...spent].sort((a,b)=>b[1]-a[1]).slice(0,Number(top[1]));
    const value = leaders.reduce((n,[,amt])=>n+amt,0);
    return label + " — top " + leaders.length + " customers generated " + usd(value) + " (" + pct(value,total) + " of gross sales). Led by " + leaders[0][0] + ".";
  }
  if (/median|average|biggest|largest|smallest|highest/.test(q) && /order/.test(q) && !/customer|per order|shipping|spend/.test(q)) {
    const sorted = [...rows].sort((a,b)=>a.total-b.total);
    const mid = Math.floor(rows.length/2);
    if (/median/.test(q)) return label + " — median order value was " + usd((sorted[mid].total+sorted[Math.floor((rows.length-1)/2)].total)/2) + ".";
    if (/average/.test(q)) return label + " — average order value was " + usd(total/rows.length) + ".";
    const order = sorted.at(q.includes("smallest")?0:-1);
    return label + " — order " + order.name + " from " + order.buyer + " was " + usd(order.total) + ".";
  }
}
