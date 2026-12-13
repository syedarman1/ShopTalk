import { explore } from "./explore.mjs";
import { calculate, catalog, orders as history } from "./sampleReports.mjs";
import { DEMO_SCRIPT } from "./demoData.mjs";
import { money } from "./format.mjs";

const reports = Object.fromEntries(DEMO_SCRIPT.map(step => [step.event.type, step]));
const sales = reports.sales.event.detail;
const orders = reports.orders.event.detail;
const products = catalog;
const customers = reports.customers.event.detail;
const usd = n => money(n, "USD");

// Match only the sample store.
export function answerDemo(input, previous = "") {
  const question = input.trim();
  if (!question) return null;
  let q = question.toLowerCase()
    .replace(/\b(?:yday|yesterdays?)\b/g, "yesterday")
    .replace(/\b(?:ordres|oders|ordes)\b/g,"orders")
    .replace(/\b(?:revenuee|reveneu|rev)\b/g,"revenue")
    .replace(/\b(?:wk|wks)\b/g,"week")
    .replace(/\b(?:seven|thirty|ninety)\b/g,word=>({seven:"7",thirty:"30",ninety:"90"})[word])
    .replace(/\b(?:how much (?:did )?(?:we|i) (?:bring in|make|made|earn|gross|sell|sold))\b/g,"sales")
    .replace(/^(?:hey[, ]+|please |can you |could you |tell me |give me )+/,"").replace(/[’']/g, "").replace(/\s+/g, " ").replace(/[?!.,\\/ ]+$/, "");
  const answer = (type, reply = reports[type].reply) => ({ ...reports[type], question, reply, context:q });
  const hint = reply => ({ id: "help", question, context:q, reply });
  const preset = DEMO_SCRIPT.find(s => s.question === question);
  if (preset) return preset;
  const follow = q.match(/^(?:and |how about |what about )?(today|yesterday|last week|(?:the )?(?:last |past )?\d+ days)$/);
  if (follow && previous) {
    const subject = previous.replace(/\b(?:(?:in|for|over) )?(?:the )?(?:today|yesterday|last week|(?:last |past )?\d+ days)\b/g, "").trim();
    if (subject) q = subject + " " + follow[1];
  }

  if (/refund (?:#|order|my|the)/.test(q) || /\b(cancel|delete|edit|update|adjust|send|place|create|set)\b/.test(q))
    return hint("This sample store is read-only. You can check an order, like “Has #1042 shipped?”");
  const fallback = () => hint(calculate("unknown","all"));
  if (/\b(why|cause|caused|weather|tomorrow|predict|forecast|net profit)\b/.test(q))
    return hint("I can’t establish that from sample records. I can check sales, stock or customer spending.");
  // Default to today only when the entire request is an unqualified order count.
  const period = q.match(/ (today|yesterday|last week|(?:(?:in|over|for) )?(?:the )?(?:last |past )?(7|30|90) days)$/);
  const intent = period ? q.slice(0, period.index) : q;
  if (/^(?:how many orders|total orders|order count|number of orders)(?: (?:were )?(?:sold|received|placed|made)| did (?:i|we) (?:sell|get|receive|have|make))?$/.test(intent)) {
    const window = period?.[2] ? period[2] + "d" : period?.[1] === "last week" ? "last_week" : period?.[1] ?? "today";
    if (period?.[2] && !["7","30","90"].includes(period[2])) return fallback();
    if (window === "today") return answer("sales", sales.orderCount + " orders today, totaling " + usd(sales.totalsByCurrency.USD) + ".");
    return hint(calculate("sales", window));
  }
  if (/^(who|which customer) (has )?(spent|spends) the most( money)?\??$/.test(q)) return hint(calculate("highest_spend","all"));
  if (/^(who|which customer) (has|generates|spends) the (highest average order value|most (revenue )?per order)\??$/.test(q)) return hint(calculate("highest_average","all"));
  if (/^(what if i (sold|sell) all (my )?(remaining )?(stock|inventory|products)|inventory value|how much is my inventory worth)\??$/.test(q))
    return hint(calculate("inventory_value","all"));
  const range = q.match(/^(?:what were (?:my )?|show (?:my )?)?(?:sales|revenue) (?:for |in )?(?:the )?(?:last week|(?:last |past )?(7|30|90) days)\??$/);
  if (range) return hint(calculate("sales", range[1] ? range[1]+"d" : "last_week"));
  if (/\b(quarter|quarters|countries|canada|europe|lifetime|since|last month|last year|next year|cost of shipping|conversion|traffic|payouts?)\b/.test(q)) return fallback();
  const insight = explore(q);
  if (insight) return hint(insight);
  if (/\b(quarter|quarters|hours|countries|canada|europe|lifetime|since)\b/.test(q) || /[$%]/.test(q)) return fallback();
  if (/\b(weeks?|months?|years?|days|profit|chargebacks?|disputes?|refunds?|payouts?|best sellers?|top selling|discounts?|conversion|peak|busiest|hour|margin|worth|would|what if|compare|versus|vs|between|percent|percentage|ratio|more than|less than|cheapest|expensive|median|highest|most|per order)\b/.test(q) && !q.includes("most recent")) return fallback();

  const number = q.match(/(?:#\s*|\border\s+(?:number\s+)?)(\d+)\b|\b(10\d\d)\b/);
  if (number) {
    const order = orders.find(o => o.name === "#" + (number[1] || number[2]));
    if (!order) {
      const older = history.find(o => o.name === "#" + (number[1] || number[2]));
      return hint(older ? older.name + " for " + older.buyer + " was " + usd(older.total) + (older.shipped ? " (shipped)." : " (unshipped).") : "Try a sample order from #543 through #1042.");
    }
    const status = order.fulfillmentStatus === "FULFILLED" ? "fulfilled" : "still unfulfilled";
    return answer("orders", order.name + " for " + order.customer + " is " + status + ". The total was " + usd(order.total) + ".");
  }
  const words = new Set(q.split(/[^a-z]+/));
  const product = products.find(p => q.includes(p.title.toLowerCase())) ?? reports.products.event.detail.find(p => p.title.toLowerCase().split(" ").some(word =>
    words.has(word) || words.has(word + "s") || words.has(word.replace(/s$/, ""))));
  if (product) {
    const stock = product.totalInventory ? product.totalInventory + " in stock" : "out of stock";
    return answer("products", product.title + " is " + usd(product.price) + " — " + stock + (product.status === "DRAFT" ? " (draft)." : "."));
  }
  const customer = customers.find(c => c.name.toLowerCase().split(" ").some(word => words.has(word) || words.has(word + "s")));
  if (customer) return answer("customers", customer.name + " has spent " + usd(customer.amountSpent) + " across " + customer.orders + " orders.");
  if (/\byesterdays?\b/.test(q) && /sales|revenue|orders?|aov|customers?/.test(q)) {
    if (/\b(orders?|aov|customers?)\b/.test(q)) return hint(calculate("sales","yesterday"));
    const previous = sales.comparison.totalsByCurrency.USD;
    return answer("sales", "Yesterday’s sales were " + usd(previous) + ". Today you’re at " + usd(sales.totalsByCurrency.USD) + ".");
  }
  if (/\b(out of stock|sold out)\b/.test(q))
    return answer("products", "The Linen Scarf is out of stock. It’s a draft, so all active products are still available.");
  if (/^(how many|count|number of) (products|customers)\b/.test(q)) return hint("The sample store has 50 products and 100 customers.");
  if (/\b(restock|running low|low on|low in|low stock|show my products)\b/.test(q)) return answer("products");
  if (/\b(repeat customers|loyal customers|returning customers|vip|top customers)\b/.test(q)) return answer("customers");
  if (/\b(latest|newest|last|most recent) order\b/.test(q))
    return answer("orders", "Your latest order is " + orders[0].name + " for " + usd(orders[0].total) + " from " + orders[0].customer + ".");
  if (/\b(recent orders|last 5 orders)\b/.test(q)) return answer("orders");
  if (/^(?:what (?:are|were) (?:my )?|show (?:my )?)?(?:todays? )?(?:sales|revenue|aov|average order value|how many orders|how much did i (?:sell|make|earn))(?: today)?\??$/.test(q)) return answer("sales");
  return fallback();
}
