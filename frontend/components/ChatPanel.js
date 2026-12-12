"use client";
import { useEffect, useRef } from "react";
import { BatteryFull, Signal, Wifi, ChevronRight, MessagesSquare } from "lucide-react";
import TypingIndicator from "./TypingIndicator";

export default function ChatPanel({ chat, typing }) {
  const scrollRef = useRef(null);
  useEffect(() => {
    const el = scrollRef.current;
    el.scrollTop = el.scrollHeight;
  }, [chat, typing]);

  return (
    <section className="stage" aria-label="Sample iMessage conversation">
      <div className="device">
        <div className="status">9:41<i/><Signal size={15}/><Wifi size={15}/><BatteryFull size={20}/></div>
        <div className="contact">
          <div><MessagesSquare size={24}/></div>
          <strong>Poke <ChevronRight size={12}/></strong>
        </div>
        <div className="thread" ref={scrollRef} role="log" aria-label="Messages">
          <div className="stamp">iMessage<br/>Today 9:41 PM</div>
          {chat.map(m => <div key={m.id} className={"bubble " + m.role}>
            <span className="sr-only">{m.role === "user" ? "You" : "Poke"} said </span>{m.text}
          </div>)}
          {typing && <TypingIndicator/>}
        </div>
        <div className="home-bar"/>
      </div>
    </section>
  );
}
