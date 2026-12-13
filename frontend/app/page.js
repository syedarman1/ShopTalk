"use client";
import { MotionConfig } from "framer-motion";
import { ChartNoAxesCombined, Package, Receipt, Users, ArrowUpRight, Store } from "lucide-react";
import { useDemo } from "../lib/useDemo";
import Header from "../components/Header";
import ResultPanel from "../components/ResultPanel";
import ChatPanel from "../components/ChatPanel";

const icons = { sales: ChartNoAxesCombined, orders: Receipt, products: Package, customers: Users };

export default function Dashboard() {
  const { activity, latest, stores, chat, typing, questions, runQuestion, reset, selected, session } = useDemo();
  return (
    <MotionConfig reducedMotion="user">
      <Header activity={activity} reset={reset} />
      <main className="workspace">
        <ChatPanel questions={questions} key={session} chat={chat} typing={typing} runQuestion={runQuestion} />
        <section className="workspace-side">
          <div className="intro">
            <h1>Text your store<span>.</span></h1>
            <p>Type your own question or try a suggestion. This demo uses sample data.</p>
          </div>
          <p className="text-xs text-muted-foreground mb-3">Questions stay in your browser. Explore 90 days of sample orders.</p>
          <div className="prompts">
            {questions.map(({ id, question, event }) => {
              const Icon = icons[event.type];
              return <button key={id} aria-pressed={selected === id} onClick={() => runQuestion(question)}>
                <Icon size={18}/>{question}<ArrowUpRight size={16} className="ml-auto"/>
              </button>;
            })}
          </div>
          <details className="mb-4 text-sm text-muted-foreground">
            <summary className="cursor-pointer font-medium text-shopify">Try a deeper question</summary>
            {[
              "How much money is tied up in unshipped orders?",
              "What share of sales came from my top 5 customers?",
              "What if I sold all inventory at 20% off?",
              "Compare sales over the last 7 days vs the previous 7 days",
            ].map(q => <button key={q} className="block py-2 text-left hover:underline"
              onClick={e => { e.currentTarget.closest("details").open = false; runQuestion(q); }}>{q}</button>)}
          </details>
          <div className="report">
            <div className="store-line"><Store size={16}/>{stores[0].label}<span>Sample data</span></div>
            <ResultPanel latest={latest} />
          </div>
        </section>
      </main>
    </MotionConfig>
  );
}
