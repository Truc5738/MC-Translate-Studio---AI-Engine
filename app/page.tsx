"use client";

import { useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { Activity, ArrowUpRight, Box, CircleDot, Languages, Library, Pause, Play, RotateCcw, Sparkles, Upload, Waves } from "lucide-react";

type Preset = { label: string; stiffness: number; damping: number; speed: number };

const presets: Record<string, Preset> = {
  spring: { label: "Nảy lò xo", stiffness: 220, damping: 18, speed: 1 },
  float: { label: "Trôi mượt", stiffness: 90, damping: 28, speed: 0.65 },
  rhythm: { label: "Nhịp điệu", stiffness: 320, damping: 24, speed: 1.5 },
  sway: { label: "Lắc lư", stiffness: 55, damping: 12, speed: 0.8 },
};

const demos = [
  { title: "Morph button", type: "button" }, { title: "Flip card", type: "flip" },
  { title: "Audio pulse", type: "wave" }, { title: "Kinetic type", type: "type" },
  { title: "Orbit field", type: "orbit" }, { title: "Pointer trail", type: "trail" },
];

function MiniDemo({ type, title, active, onClick }: { type: string; title: string; active: boolean; onClick: () => void }) {
  return (
    <button className={`demo-card demo-${type} ${active ? "is-active" : ""}`} type="button" onClick={onClick}>
      <span className="demo-visual" aria-hidden="true">
        {type === "button" && <motion.span className="demo-pill" animate={{ width: active ? 86 : 44, borderRadius: active ? 8 : 24 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}><ArrowUpRight size={15} /></motion.span>}
        {type === "flip" && <motion.span className="demo-card-face" animate={{ rotateY: active ? 180 : 0 }} transition={{ type: "spring", stiffness: 180, damping: 16 }}><Box size={21} /></motion.span>}
        {type === "wave" && <span className="wave-bars">{[1, 2, 3, 4, 5].map((bar) => <motion.i key={bar} animate={{ scaleY: active ? [0.35, 1, 0.45] : 0.35 }} transition={{ duration: 0.7, repeat: active ? Infinity : 0, delay: bar * 0.08 }} />)}</span>}
        {type === "type" && <motion.span className="demo-letter" animate={{ x: active ? 7 : 0 }} transition={{ duration: 0.65, type: "spring" }}>Aa</motion.span>}
        {type === "orbit" && <motion.span className="orbit-dot" animate={{ rotate: active ? 360 : 0 }} transition={{ duration: 1.5, repeat: active ? Infinity : 0, ease: "linear" }}><i /></motion.span>}
        {type === "trail" && <span className="trail-dots"><i /><i /><i /><i /></span>}
      </span>
      <span className="demo-copy"><strong>{title}</strong><small>{active ? "running" : "tap to test"}</small></span>
      <ArrowUpRight className="demo-arrow" size={16} />
    </button>
  );
}

function LegacyAnimationHome() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(true);
  const [mode, setMode] = useState<"studio" | "library">("studio");
  const [preset, setPreset] = useState("spring");
  const [stiffness, setStiffness] = useState(presets.spring.stiffness);
  const [damping, setDamping] = useState(presets.spring.damping);
  const [speed, setSpeed] = useState(presets.spring.speed);
  const [activeDemo, setActiveDemo] = useState("");
  const [packFile, setPackFile] = useState<File | null>(null);
  const [targetLanguage, setTargetLanguage] = useState("Vietnamese");
  const [translateBusy, setTranslateBusy] = useState(false);
  const [translateMessage, setTranslateMessage] = useState("");
  const packInputRef = useRef<HTMLInputElement>(null);
  const targetX = useMotionValue(0);
  const targetY = useMotionValue(0);
  const x = useSpring(targetX, { stiffness, damping });
  const y = useSpring(targetY, { stiffness, damping });
  const headX = useTransform(x, [-1, 1], [-15, 15]);
  const headY = useTransform(y, [-1, 1], [-11, 11]);
  const eyeX = useTransform(x, [-1, 1], [-7, 7]);
  const eyeY = useTransform(y, [-1, 1], [-5, 5]);
  const geometryX = useTransform(x, [-1, 1], [18, -18]);
  const geometryY = useTransform(y, [-1, 1], [12, -12]);

  function movePointer(event: React.PointerEvent<HTMLDivElement>) {
    const bounds = stageRef.current?.getBoundingClientRect();
    if (!bounds) return;
    targetX.set(Math.max(-1, Math.min(1, ((event.clientX - bounds.left) / bounds.width - 0.5) * 2)));
    targetY.set(Math.max(-1, Math.min(1, ((event.clientY - bounds.top) / bounds.height - 0.5) * 2)));
  }

  function resetPointer() { targetX.set(0); targetY.set(0); }

  function selectPreset(name: string) {
    const next = presets[name];
    setPreset(name); setStiffness(next.stiffness); setDamping(next.damping); setSpeed(next.speed);
  }

  async function translatePack() {
    if (!packFile) return setTranslateMessage("Chọn một pack trước.");
    setTranslateBusy(true);
    setTranslateMessage("Đang đánh thức máy chủ và chọn API khả dụng...");
    try {
      const form = new FormData();
      form.append("file", packFile);
      form.append("target", targetLanguage);
      const response = await fetch("/api/wake-and-translate", { method: "POST", body: form });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Không thể dịch pack.");
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `translated-${packFile.name}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setTranslateMessage("Hoàn tất. File dịch đang được tải xuống.");
    } catch (error) {
      setTranslateMessage(error instanceof Error ? error.message : "Dịch pack thất bại.");
    } finally {
      setTranslateBusy(false);
    }
  }

  return (
    <main className="studio-page">
      <header className="studio-header">
        <a className="studio-logo" href="/" aria-label="Kinetic Lab home">KINETIC<span>.LAB</span></a>
        <nav className="studio-tabs" aria-label="Studio navigation">
          <button className={mode === "studio" ? "is-selected" : ""} type="button" onClick={() => setMode("studio")}>Studio</button>
          <button className={mode === "library" ? "is-selected" : ""} type="button" onClick={() => setMode("library")}><Library size={14} /> Library</button>
        </nav>
        <div className="fps-badge"><Activity size={13} /><b>60</b> FPS</div>
      </header>

      <section className="studio-intro">
        <div><p className="studio-kicker">INTERACTIVE MOTION STUDIO <span>01</span></p><h1>Make it move.</h1></div>
        <p className="studio-hint">Drag across the stage. Tune the physics. Keep the motion honest.</p>
      </section>

      {mode === "studio" ? <>
        <section className="motion-stage" ref={stageRef} onPointerMove={movePointer} onPointerLeave={resetPointer} onPointerDown={movePointer} aria-label="Interactive motion stage">
          <div className="stage-meta"><span>LIVE CANVAS</span><span>POINTER / TOUCH</span></div><div className="dot-grid" />
          <motion.div className="stage-swatch stage-swatch-one" style={{ x: geometryX, y: geometryY }} /><motion.div className="stage-swatch stage-swatch-two" style={{ x: geometryX, y: geometryY }} />
          <motion.svg className="kinetic-character" viewBox="0 0 260 230" role="img" aria-label="Layered orange motion character">
            <motion.g style={{ x: headX, y: headY }} animate={{ y: playing ? -3 : 0 }} transition={{ type: "spring", stiffness, damping, repeat: playing ? Infinity : 0, repeatType: "reverse", duration: 1.8 / speed }}>
              <path d="M60 118 L77 49 L188 49 L204 118 L180 180 L82 180 Z" fill="#F4F4F6" /><path d="M76 49 L188 49 L204 118 L60 118 Z" fill="#FF4D00" /><path d="M60 118 L204 118 L180 180 L82 180 Z" fill="#D83E00" />
              <motion.g style={{ x: eyeX, y: eyeY }}><circle cx="107" cy="91" r="14" fill="#0B0B0E" /><circle cx="158" cy="91" r="14" fill="#0B0B0E" /><circle cx="111" cy="86" r="4" fill="#F4F4F6" /><circle cx="162" cy="86" r="4" fill="#F4F4F6" /></motion.g>
              <path d="M115 132 Q132 143 151 132" fill="none" stroke="#0B0B0E" strokeWidth="5" strokeLinecap="round" />
            </motion.g>
            <motion.path style={{ x: geometryX, y: geometryY }} d="M39 177 L59 157 L74 176 L55 195 Z" fill="none" stroke="#FF4D00" strokeWidth="3" /><motion.circle style={{ x: geometryX, y: geometryY }} cx="211" cy="39" r="17" fill="none" stroke="#F4F4F6" strokeWidth="2" />
          </motion.svg>
          <div className="stage-crosshair"><span /><span /></div><p className="stage-instruction">MOVE YOUR POINTER TO SHAPE THE MOTION</p>
        </section>

        <section className="control-panel" aria-label="Motion controls">
          <div className="control-topline"><div className="panel-label"><CircleDot size={15} /> MOTION PARAMETERS</div><button className="play-button" type="button" onClick={() => setPlaying(!playing)}>{playing ? <Pause size={17} /> : <Play size={17} />}<span>{playing ? "Pause" : "Play"}</span></button></div>
          <div className="preset-row">{Object.entries(presets).map(([key, item]) => <button key={key} className={`preset-button ${preset === key ? "is-selected" : ""}`} type="button" onClick={() => selectPreset(key)}>{item.label}</button>)}</div>
          <div className="sliders">
            <label><span>Stiffness <b>{stiffness}</b></span><input type="range" min="30" max="400" value={stiffness} onChange={(event) => { setStiffness(Number(event.target.value)); setPreset(""); }} /></label>
            <label><span>Damping <b>{damping}</b></span><input type="range" min="5" max="50" value={damping} onChange={(event) => { setDamping(Number(event.target.value)); setPreset(""); }} /></label>
            <label><span>Speed <b>{speed.toFixed(2)}x</b></span><input type="range" min="0.25" max="2" step="0.05" value={speed} onChange={(event) => { setSpeed(Number(event.target.value)); setPreset(""); }} /></label>
          </div>
        </section>
        <section className="translate-dock" aria-label="Automatic pack translation">
          <div className="translate-copy"><p className="studio-kicker">PACK TRANSLATOR</p><h2>Dịch tự động.</h2><p>Ba API server-side tự xoay vòng. Bạn chỉ cần chọn pack và ngôn ngữ.</p></div>
          <div className="translate-actions">
            <button className={`pack-choice ${packFile ? "has-file" : ""}`} type="button" onClick={() => packInputRef.current?.click()}><Upload size={16} /><span>{packFile ? packFile.name : "Chọn .mcaddon / .mcpack / .zip / .jar"}</span></button>
            <input ref={packInputRef} className="hidden-file-input" type="file" accept=".mcaddon,.mcpack,.zip,.jar" onChange={(event) => { setPackFile(event.target.files?.[0] || null); setTranslateMessage(""); }} />
            <label className="language-choice"><Languages size={15} /><select value={targetLanguage} onChange={(event) => setTargetLanguage(event.target.value)}><option value="Vietnamese">Tiếng Việt</option><option value="English">English</option><option value="Chinese">中文</option><option value="Japanese">日本語</option><option value="Korean">한국어</option><option value="Spanish">Español</option></select></label>
            <button className="translate-button" type="button" onClick={translatePack} disabled={translateBusy}>{translateBusy ? "ĐANG DỊCH..." : "DỊCH PACK"}<ArrowUpRight size={17} /></button>
          </div>
          <p className={`translate-message ${translateMessage ? "is-visible" : ""}`} role="status">{translateMessage || "API key được giữ kín trên worker."}</p>
        </section>
      </> : <section className="library-focus"><Sparkles size={18} /><h2>Small systems, ready to pull apart.</h2><p>Tap a tile below to preview a motion pattern, then return to Studio to shape the main character.</p></section>}

      <section className="bento-section" aria-label="Motion library"><div className="section-heading"><div><p className="studio-kicker">MOTION LIBRARY</p><h2>Try a pattern.</h2></div><span>06 INTERACTIONS</span></div><div className="bento-grid">{demos.map((demo) => <MiniDemo key={demo.type} type={demo.type} title={demo.title} active={activeDemo === demo.type} onClick={() => setActiveDemo(activeDemo === demo.type ? "" : demo.type)} />)}</div></section>
      <footer className="studio-footer"><span>KINETIC.LAB / 2026</span><span>PHYSICS OVER POLISH</span><button type="button" onClick={resetPointer}><RotateCcw size={13} /> RESET STAGE</button><Waves size={16} /></footer>
    </main>
  );
}

export { default } from "./translator-home";
