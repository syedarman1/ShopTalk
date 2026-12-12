"use client";
import { useRef } from "react";
import { History, RotateCcw, X } from "lucide-react";
import ActivityLog from "./ActivityLog";

export default function Header({ activity, reset }) {
  const dialog = useRef(null);
  return (
    <header className="mast">
      <div className="brand"><img src="/icon.svg" width="34" height="34" alt=""/>ShopTalk</div>
      <span className="demo-label">Interactive demo</span>
      <button onClick={() => dialog.current.showModal()}><History size={16}/>Activity</button>
      <button onClick={reset} aria-label="Reset demo"><RotateCcw size={15}/><span>Reset demo</span></button>
      <dialog ref={dialog} aria-labelledby="activity-title">
        <div className="flex justify-between items-center mb-3"><h2 id="activity-title" className="font-semibold">Demo activity</h2>
        <button aria-label="Close activity" onClick={() => dialog.current.close()}><X size={18}/></button></div>
        <ActivityLog activity={activity} />
      </dialog>
    </header>
  );
}
