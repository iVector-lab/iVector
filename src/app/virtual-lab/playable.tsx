"use client";

import LightTheLab from "@/components/light-the-lab/game";
import { LabMapArt, type AmbientRoom } from "@/components/lab-map-art";
import { useSceneMotion } from "@/components/motion";
import { sitePath } from "@/data/site";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { canInspectSignalBox, canOpenBook, canStand, guideNear, guides, hasLineOfSight, move, roomAt, spawn, vectors, type Direction, type Guide, type Point } from "./scene-data";
import SignalBox from "./signal-box";
import styles from "./virtual-lab.module.css";

const keys: Record<string, Direction> = {
  arrowup: "up", w: "up", arrowdown: "down", s: "down",
  arrowleft: "left", a: "left", arrowright: "right", d: "right",
};
const arrows: Record<Direction, string> = { up: "↑", left: "←", down: "↓", right: "→" };
const tapSeconds = 1 / 60;

function Sprite({ facing = "down" }: { facing?: Direction }) {
  return <svg viewBox="0 0 8 12" aria-hidden="true" shapeRendering="crispEdges" className={styles.sprite}>
    <path fill="#343a40" d="M2 0h4v1h1v4H1V1h1z" />
    <path fill="#e7bd98" d="M2 2h4v3H2zM0 6h1v3H0zm7 0h1v3H7z" />
    {facing === "up" ? <path fill="#343a40" d="M1 1h6v4H1z" /> : <path fill="#343a40" d={facing === "left" ? "M2 3h1v1H2z" : facing === "right" ? "M5 3h1v1H5z" : "M2 3h1v1H2zm3 0h1v1H5z"} />}
    <path fill="currentColor" d="M1 5h6v5H1z" />
    <path className={styles.legs} fill="#343a40" d="M1 10h2v2H1zm4 0h2v2H5z" />
  </svg>;
}

export default function Playable() {
  const [ready, setReady] = useState(false);
  const [position, setPosition] = useState(spawn);
  const [facing, setFacing] = useState<Direction>("down");
  const [walking, setWalking] = useState(false);
  const [guide, setGuide] = useState<Guide | null>(null);
  const held = useRef(new Map<string, Direction>());
  const movementFrame = useRef<number | null>(null);
  const lastMovementTime = useRef<number | null>(null);
  const game = useRef<{ open: (control: HTMLElement) => void }>(null);
  const signalBox = useRef<{ open: (control: HTMLElement) => void }>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { ref: scene, active, visible, foreground, ready: motionReady } = useSceneMotion();
  const currentPosition = useRef(spawn);
  const currentFacing = useRef<Direction>("down");
  const activity = useRef({ visible: true, foreground: true });
  const stop = useCallback(() => {
    held.current.clear();
    if (movementFrame.current !== null) cancelAnimationFrame(movementFrame.current);
    movementFrame.current = null;
    lastMovementTime.current = null;
    setWalking(false);
  }, []);
  useEffect(() => {
    activity.current = { visible, foreground };
  }, [visible, foreground]);
  const origin = useRef<HTMLElement | null>(null);
  const nearby = guideNear(position);
  const signalReachable = canInspectSignalBox(position);
  const room = roomAt(position);
  const [ambience, setAmbience] = useState<AmbientRoom | null>(null);
  const visitedAmbientRooms = useRef(new Set<AmbientRoom>());
  useEffect(() => {
    if (!ready || !motionReady || !visible || !foreground || (room !== "People" && room !== "Publications")) return;
    if (visitedAmbientRooms.current.has(room)) return;
    visitedAmbientRooms.current.add(room);
    if (!active) return;
    const frame = requestAnimationFrame(() => {
      if (!document.querySelector("dialog[open]")) setAmbience(room);
    });
    return () => { cancelAnimationFrame(frame); setAmbience(null); };
  }, [ready, motionReady, visible, foreground, room, active]);
  const blocked = !nearby && guides.find(g => Math.hypot(g.x-position.x, g.y-position.y) <= 12 && !hasLineOfSight(position, g));
  const [wake, setWake] = useState<string | null>(null);
  const lastRoom = useRef(room);
  useEffect(() => {
    if (lastRoom.current === room) return;
    lastRoom.current = room;
    if (!active || !["Research", "Projects"].includes(room)) return;
    const frame = requestAnimationFrame(() => setWake(room));
    const timer = setTimeout(() => setWake(null), 400);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); setWake(null); };
  }, [room, active]);
  const [greeted, setGreeted] = useState(new Set<string>());
  const greeting = nearby && !greeted.has(nearby.href) ? nearby.href : null;
  useEffect(() => () => { if (nearby) setGreeted(previous => new Set(previous).add(nearby.href)); }, [nearby]);
  useEffect(() => {
    if (active || !nearby) return;
    const frame = requestAnimationFrame(() => setGreeted(previous => new Set(previous).add(nearby.href)));
    return () => cancelAnimationFrame(frame);
  }, [active, nearby]);
  function entrance() { stop(); currentPosition.current = spawn; currentFacing.current = "down"; setPosition(spawn); setFacing("down"); try { sessionStorage.removeItem("ivector-position-v1"); } catch {} scene.current?.focus({ preventScroll: true }); }

  const step = useCallback(({ x, y }: Point, seconds: number) => {
    const nextFacing = x ? x > 0 ? "right" : "left" : y > 0 ? "down" : "up";
    currentFacing.current = nextFacing;
    setFacing(nextFacing);
    const before = currentPosition.current;
    const next = move(before, { x, y }, seconds);
    const changed = next.x !== before.x || next.y !== before.y;
    setWalking(changed);
    if (changed) {
      currentPosition.current = next;
      setPosition(next);
    }
  }, []);
  const releaseInput = useCallback((input: string) => {
    const direction = held.current.get(input);
    if (!direction) return;
    held.current.delete(input);
    if (held.current.size) return;
    if (lastMovementTime.current === null && activity.current.visible && activity.current.foreground) {
      step(vectors[direction], tapSeconds);
    }
    stop();
  }, [step, stop]);
  function holdInput(input: string, direction: Direction) {
    if (!activity.current.visible || !activity.current.foreground) return;
    held.current.set(input, direction);
    if (movementFrame.current !== null) return;
    function tick(time: number) {
      if (!activity.current.visible || !activity.current.foreground || document.querySelector("dialog[open]")) {
        stop();
        return;
      }
      const seconds = lastMovementTime.current === null ? tapSeconds : (time - lastMovementTime.current) / 1000;
      lastMovementTime.current = time;
      let x = 0, y = 0;
      for (const direction of held.current.values()) {
        x += vectors[direction].x;
        y += vectors[direction].y;
      }
      if (x || y) step({ x, y }, seconds);
      else setWalking(false);
      movementFrame.current = requestAnimationFrame(tick);
    }
    movementFrame.current = requestAnimationFrame(tick);
  }
  function moveWithKey(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    const key = event.key.toLowerCase();
    const direction = keys[key];
    if (!direction || !(event.target instanceof HTMLElement) || event.target.closest("dialog")) return;
    if (event.target !== scene.current) {
      if (!event.target.matches('button[aria-haspopup="dialog"]:not(:disabled):not([aria-disabled="true"])')) return;
      scene.current?.focus({ preventScroll: true });
    }
    event.preventDefault();
    if (!event.repeat) holdInput(`key:${key}`, direction);
  }
  function beforeDialog() { stop(); setAmbience(null); }
  function talk(selected: Guide, control: HTMLElement) {
    if (!hasLineOfSight(position, selected)) return;
    beforeDialog(); origin.current = control;
    // Render the selected guide before native dialog focus and announcements run.
    flushSync(() => setGuide(selected));
    dialog.current?.showModal();
  }
  function closeDialogue() {
    dialog.current?.close(); stop();
    const target = origin.current;
    (target?.isConnected ? target : scene.current)?.focus();
  }
  useEffect(() => {
    if (ready && (document.activeElement === document.body || document.activeElement?.id === "main")) {
      scene.current?.focus({ preventScroll: true });
    }
  }, [ready, scene]);
  useEffect(() => {
    const inputs = held.current;
    try {
      const saved = JSON.parse(sessionStorage.getItem("ivector-position-v1") || "null");
      if (saved?.version === 1 && Number.isFinite(saved.x) && Number.isFinite(saved.y) && canStand(saved) && ["up", "down", "left", "right"].includes(saved.facing)) { currentPosition.current = { x: saved.x, y: saved.y }; currentFacing.current = saved.facing; }
    } catch {}
    const save = () => { try { sessionStorage.setItem("ivector-position-v1", JSON.stringify({ version: 1, ...currentPosition.current, facing: currentFacing.current })); } catch {} };
    window.addEventListener("pagehide", save);
    const initialize = requestAnimationFrame(() => {
      setPosition(currentPosition.current);
      setFacing(currentFacing.current);
      setReady(true);
    });
    const release = (event: globalThis.KeyboardEvent) => releaseInput(`key:${event.key.toLowerCase()}`);
    window.addEventListener("keyup", release); window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      cancelAnimationFrame(initialize);
      if (movementFrame.current !== null) cancelAnimationFrame(movementFrame.current);
      movementFrame.current = null;
      lastMovementTime.current = null;
      inputs.clear(); save(); window.removeEventListener("pagehide", save);
      window.removeEventListener("keyup", release); window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
    };
  }, [releaseInput, stop]);
  return <>
    <p id="walk-instructions" className={styles.instructions}>
      {ready ? <><span className={styles.keyboardPrompt}>Arrow keys / WASD to move. Press E near a guide, the Research monitor, or the Projects book.</span>
      <span className={styles.touchPrompt}>Use the direction buttons to move. Tap a guide to talk. Walk up to the Research monitor or Projects book to play.</span>
      </> : "Use the links below to explore the lab."}
    </p>
    <div ref={scene} className={styles.scene} data-motion-active={active} role="group" tabIndex={ready ? 0 : undefined}
      aria-label="Walk around the lab" aria-describedby="walk-instructions"
      onBlur={stop} onPointerDown={event => { if (event.target === event.currentTarget) scene.current?.focus(); }}
      onKeyDown={event => {
        moveWithKey(event);
        if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
        const key = event.key.toLowerCase();
        if (key === "e" && signalReachable && !event.repeat) { event.preventDefault(); signalBox.current?.open(event.currentTarget); return; }
        if (key === "e" && canOpenBook(position) && !event.repeat) { event.preventDefault(); game.current?.open(event.currentTarget); return; }
        if (key === "e" && nearby && !event.repeat) { event.preventDefault(); talk(nearby, event.currentTarget); }
      }}>
      <LabMapArt ambience={active && ambience === room ? ambience : null} />
      {ready && <SignalBox ref={signalBox} reachable={signalReachable} stop={beforeDialog} />}
      {ready && <LightTheLab ref={game} reachable={canOpenBook(position)} inProjects={room === "Projects"} beforeOpen={beforeDialog} afterClose={stop} />}
      {ready && active && wake === room && <svg key={`monitor-wake-${room}`} className={styles.monitorWake} viewBox="0 0 240 140" aria-hidden="true"><path fill="#fff7e9" d={room === "Research" ? "M30 26.8h11v4.8H30z" : "M150 27.6h11v4.8h-11zM186 27.6h11v4.8h-11z"} /></svg>}
      {room !== "Central corridor" && <svg key={`room-outline-${room}`} className={styles.roomOutline} data-animate={active} viewBox="0 0 240 140" aria-hidden="true"><rect x={room === "Research" || room === "People" ? 13 : 137} y={room === "Research" || room === "Projects" ? 10 : 82} width="90" height={room === "Research" || room === "Projects" ? 47 : 42} /></svg>}
      {guides.map(g => <span key={g.href} className={`${styles.roomSign} ${styles[g.label.toLowerCase()]}`} data-room={g.label}
        style={{ left: `${g.sign.x / 2.4}%`, top: `${g.sign.y / 1.4}%` }}>{g.label}</span>)}
      {ready && <>
        <span className={styles.player} data-facing={facing} data-walking={walking} data-x={position.x} data-y={position.y}
          style={{ left: `${position.x / 2.4}%`, top: `${position.y / 1.4}%` }} aria-hidden="true"><Sprite facing={facing} /></span>
        {nearby && <span className={styles.talkPrompt} aria-hidden="true" data-testid="talk-prompt"
          style={{ left: `clamp(0px, ${position.x / 2.4}% + 0.75rem, 100% - 7.5rem)`, top: `clamp(0px, ${position.y / 1.4}% - 2rem, 100% - 2rem)` }}>
          <span className={styles.keyboardPrompt}>E to talk</span><span className={styles.touchPrompt}>Tap guide to talk</span>
        </span>}
        {guides.map(g => <button type="button" key={g.href} className={styles.guide} data-guide-room={g.label} aria-label={`Talk to ${g.label} Guide`} aria-haspopup="dialog"
          disabled={!hasLineOfSight(position, g)} title={hasLineOfSight(position, g) ? `${g.label} Guide` : `Walk through the doorway to talk to ${g.label} Guide`}
          style={{ left: `${g.x / 2.4}%`, top: `${g.y / 1.4}%`, color: g.color }}
          onClick={event => talk(g, event.currentTarget)} data-greeting={greeting === g.href} onAnimationEnd={() => setGreeted(previous => new Set(previous).add(g.href))}><Sprite facing={nearby === g ? Math.abs(position.x-g.x) > Math.abs(position.y-g.y) ? position.x > g.x ? "right" : "left" : position.y > g.y ? "down" : "up" : "down"} /></button>)}
      </>}
    </div>
    {ready && <div className={styles.controls}>
      <div className={styles.location}>
        <p role="status">{room}</p>
        <p className={`${styles.hint} ${styles.playerLegend}`}>You are the blue character.</p>
        <p aria-live="polite" className={styles.hint}>{blocked ? `Use the doorway to reach ${blocked.label} Guide.` : ""}</p>
        {nearby && <button type="button" className="button" aria-haspopup="dialog" onKeyDown={moveWithKey} onClick={event => talk(nearby, event.currentTarget)}>Talk to {nearby.label} Guide</button>}
      </div>
      <div className={styles.directions} role="group" aria-label="Movement controls">
        {(["up", "left", "down", "right"] as const).map(direction => <button type="button" className={`button button-secondary ${styles[direction]}`} key={direction}
          aria-label={`Move ${direction}`} onBlur={stop}
          onPointerDown={event => {
            event.preventDefault(); event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId);
            holdInput(`pointer:${event.pointerId}`, direction);
          }}
          onPointerUp={event => releaseInput(`pointer:${event.pointerId}`)}
          onPointerCancel={stop} onLostPointerCapture={stop}
          onClick={event => { if (event.detail === 0) { setFacing(direction); const next = move(currentPosition.current, vectors[direction], 0.05); currentPosition.current = next; currentFacing.current = direction; setPosition(next); } }}>
          <span aria-hidden="true">{arrows[direction]}</span>
        </button>)}
      </div>
      <button type="button" className="button button-secondary" onClick={entrance}>Return to entrance</button>
    </div>}
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="guide-title" aria-describedby="guide-dialogue"
      onKeyDown={event => {
        if (event.key !== "Tab") return;
        const first = event.currentTarget.querySelector("a");
        const last = event.currentTarget.querySelector("button");
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}
      onCancel={event => { event.preventDefault(); closeDialogue(); }}>
      {guide && <>
        <h2 id="guide-title">{guide.label} Guide</h2>
        <p className={styles.hint}>Fictional website guide</p>
        <p id="guide-dialogue">{guide.dialogue}</p>
        <div className={styles.dialogActions}>
          <a className="button" href={sitePath(guide.href)}>Open {guide.label}</a>
          <button type="button" className="button button-secondary" onClick={closeDialogue}>Close</button>
        </div>
      </>}
    </dialog>
  </>;
}
