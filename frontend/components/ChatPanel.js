"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, BatteryFull, Signal, Wifi, Sun, Moon, Plus, X } from "lucide-react";
import TypingIndicator from "./TypingIndicator";

export default function ChatPanel({ chat, typing, questions, runQuestion }) {
  const [draft, setDraft] = useState("");
  const [dark, setDark] = useState(true);
  const [suggestions, setSuggestions] = useState(false);
  const input = useRef(null);
  function send(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    setSuggestions(false);
    runQuestion(draft.trim());
    setDraft("");
    input.current.focus();
  }
  const scrollRef = useRef(null);
  const lastMessage = chat.at(-1)?.id;
  useEffect(() => {
    const el = scrollRef.current;
    el.scrollTop = el.scrollHeight;
  }, [lastMessage, typing]);

  return (
    <section className="stage" aria-label="Sample iMessage conversation">
      <div className="handset"><div className="device" data-night={dark}>
        <div className="status" aria-hidden="true">9:41<i/><Signal size={15}/><Wifi size={15}/><BatteryFull size={20}/></div>
        <div className="contact">
          <div className="avatar" aria-hidden="true">P</div>
          <div><strong>Poke</strong><small>iMessage</small></div>
          <button type="button" aria-label={dark ? "Switch phone to light mode" : "Switch phone to dark mode"}
            onClick={() => setDark(!dark)}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
        </div>
        <div className="thread" ref={scrollRef} role="log" aria-label="Messages">
          <div className="stamp">Today 9:41 PM</div>
          {chat.map(m => <div key={m.id} className={"bubble " + m.role}>
            <span className="sr-only">{m.role === "user" ? "You" : "Poke"} said </span>{m.text}
          </div>)}
          {typing && <TypingIndicator/>}
        </div>
        {suggestions && <div className="quick-list" id="quick-list">
          {questions.map(({question,id}) => <button key={id} type="button" onClick={() => {
            setSuggestions(false);
            runQuestion(question);
          }}>{question}</button>)}
        </div>}
        <div className="compose-row" onKeyDown={e => { if (e.key === "Escape") setSuggestions(false); }}>
          <button className="quick-toggle" type="button" aria-expanded={suggestions}
            aria-label="Suggested questions" onClick={()=>setSuggestions(!suggestions)}>
            {suggestions ? <X size={20}/> : <Plus size={23}/>}
          </button>
        <form className="composer" onSubmit={send}>
          <input ref={input} value={draft} onChange={e => setDraft(e.target.value)}
            onFocus={()=>setSuggestions(false)} placeholder="Ask your store…" aria-label="Ask about the sample store"
            maxLength={300} autoComplete="off" enterKeyHint="send" />
          <button type="submit" disabled={!draft.trim()} aria-label="Send message">
            <ArrowUp size={21} strokeWidth={3}/>
          </button>
        </form></div>
        <div className="home-bar"/>
      </div>
      </div>
    </section>
  );
}
