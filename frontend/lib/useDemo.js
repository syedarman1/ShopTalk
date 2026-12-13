"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { DEMO_SCRIPT, DEMO_STORES } from "./demoData.mjs";
import { composeDemoState } from "./demoSequencer.mjs";
import { answerDemo } from "./answerDemo.mjs";

// ms after the question bubble that each phase fires.
const PHASE_DELAYS = { typing: 160, reply: 750, result: 820 };

const opening = [{ step: DEMO_SCRIPT[1], ts: 0 }, { step: DEMO_SCRIPT[0], ts: 0 }];

export function useDemo() {
  const [session, setSession] = useState(0);
  const [history, setHistory] = useState(opening); // [{ step, ts }] completed exchanges
  const [current, setCurrent] = useState(null); // { step, phase, ts } | null
  const currentRef = useRef(null); // mirror of `current` for reads inside runQuestion
  const timersRef = useRef([]);
  const reduce = useReducedMotion();

  const setPhase = useCallback((next) => {
    currentRef.current = next;
    setCurrent(next);
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const runQuestion = useCallback(
    (question) => {
      const last = currentRef.current?.step;
      const step = answerDemo(question, last?.context ?? last?.question.toLowerCase().replace(/[?]$/, "") ?? "sales today");
      if (!step) return;
      clearTimers();
      const ts = Date.now();
      // Commit any prior in-progress exchange to history before starting the new one.
      const prev = currentRef.current;
      if (prev) {
        setHistory((h) => [...h, { step: prev.step, ts: prev.ts }].slice(-DEMO_SCRIPT.length));
      }
      if (reduce) {
        setPhase({ step, phase: "result", ts }); // no typing delay for reduced motion
        return;
      }
      setPhase({ step, phase: "user", ts });
      timersRef.current = [
        setTimeout(() => setPhase({ step, phase: "typing", ts }), PHASE_DELAYS.typing),
        setTimeout(() => setPhase({ step, phase: "reply", ts }), PHASE_DELAYS.reply),
        setTimeout(() => setPhase({ step, phase: "result", ts }), PHASE_DELAYS.result),
      ];
    },
    [clearTimers, reduce, setPhase]
  );

  useEffect(() => clearTimers, [clearTimers]); // clear timers on unmount

  function reset() {
    setSession(s => s + 1);
    clearTimers();
    setPhase(null);
    setHistory(opening);
  }

  const { chat, typing, latest, activity } = composeDemoState(history, current);
  return {
    activity,
    latest: latest ?? opening.at(-1).step.event,
    stores: DEMO_STORES,
    chat,
    typing,
    questions: DEMO_SCRIPT,
    session,
    selected: current?.step.event ? current.step.id : DEMO_SCRIPT.find(s => s.event === latest)?.id,
    reset,
    runQuestion,
  };
}
