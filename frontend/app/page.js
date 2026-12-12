"use client";
import { MotionConfig } from "framer-motion";
import { ChartNoAxesCombined, Package, Receipt, Users, ArrowUpRight, Store } from "lucide-react";
import { useDemo } from "../lib/useDemo";
import Header from "../components/Header";
import ResultPanel from "../components/ResultPanel";
import ChatPanel from "../components/ChatPanel";

const icons = { sales: ChartNoAxesCombined, orders: Receipt, products: Package, customers: Users };

export default function Dashboard() {
  const { activity, latest, stores, chat, typing, questions, runQuestion, reset, selected } = useDemo();
  return (
    <MotionConfig reducedMotion="user">
      <Header activity={activity} reset={reset} />
      <main className="workspace">
        <ChatPanel chat={chat} typing={typing} />
        <section className="workspace-side">
          <div className="intro">
            <h1>Text your store<span>.</span></h1>
            <p>Choose a question to see how Poke replies in iMessage.</p>
          </div>
          <div className="prompts">
            {questions.map(({ id, question, event }) => {
              const Icon = icons[event.type];
              return <button key={id} aria-pressed={selected === id} onClick={() => runQuestion(id)}>
                <Icon size={18}/>{question}<ArrowUpRight size={16} className="ml-auto"/>
              </button>;
            })}
          </div>
          <div className="report">
            <div className="store-line"><Store size={16}/>{stores[0].label}<span>Sample data</span></div>
            <ResultPanel latest={latest} />
          </div>
        </section>
      </main>
    </MotionConfig>
  );
}
