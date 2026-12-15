"use client";

import { useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, FileSearch, LoaderCircle, ShieldCheck, UploadCloud, Wrench } from "lucide-react";

type Diagnostic = { severity: "error" | "warning" | "info"; path: string; message: string; suggestion: string };

export default function RepairHome() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [log, setLog] = useState("");
  const [items, setItems] = useState<Diagnostic[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function analyze() {
    if (!file && !log.trim()) return setMessage("Hãy chọn file hoặc dán log lỗi trước khi phân tích.");
    setBusy(true); setMessage("Đang đọc cấu trúc pack...");
    try {
      const form = new FormData();
      if (file) form.append("file", file);
      if (log.trim()) form.append("log", log);
      const response = await fetch("/api/repair/analyze", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Không thể phân tích file.");
      setItems(data.diagnostics || []);
      setMessage(`Đã kiểm tra: ${data.summary.errors} lỗi, ${data.summary.warnings} cảnh báo.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Phân tích thất bại."); }
    finally { setBusy(false); }
  }

  async function repair() {
    if (!file) return;
    setBusy(true); setMessage("Đang tạo bản addon đã sửa...");
    try {
      const form = new FormData(); form.append("file", file); form.append("mode", "repair");
      const response = await fetch("/api/repair/analyze", { method: "POST", body: form });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "Không thể sửa addon.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a"); link.href = url; link.download = `repaired-${file.name}`; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      setMessage(`Đã tạo bản sửa. ${response.headers.get("X-Repaired-Files") || 0} file được chỉnh.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Không thể sửa addon."); }
    finally { setBusy(false); }
  }

  const errorCount = items.filter((item) => item.severity === "error").length;
  const warningCount = items.filter((item) => item.severity === "warning").length;

  return (
    <main className="repair2-page">
      <header className="repair2-header"><a className="repair2-logo" href="/">MC<span>TRANSLATE</span></a><nav><a href="/">Dịch pack</a><a className="active" href="/repair">Sửa addon</a></nav><span className="repair2-status"><i /> SAFE SCAN</span></header>
      <section className="repair2-intro"><div><p>REPAIR CENTER / 02</p><h1>Kiểm tra pack.<br /><em>Sửa đúng lỗi.</em></h1></div><div><p className="repair2-summary">Phân tích addon, resource pack, plugin và server log. Chỉ đọc dữ liệu, không thực thi code bên trong.</p><div className="repair2-trust"><span><ShieldCheck size={14} /> SAFE MODE</span><span><Check size={14} /> MOBILE READY</span></div></div></section>

      <section className="repair2-grid">
        <div className="repair2-card">
          <div className="repair2-cardhead"><span>WORKSPACE / INPUT</span><small>.MCADDON · .MCPACK · .ZIP · .JAR · .LOG</small></div>
          <button className={`repair2-drop ${file ? "has-file" : ""}`} type="button" onClick={() => inputRef.current?.click()}><input ref={inputRef} type="file" accept=".mcaddon,.mcpack,.zip,.jar,.log,.txt" onChange={(event) => { setFile(event.target.files?.[0] || null); setMessage(""); }} /><UploadCloud size={25} /><strong>{file ? file.name : "Chọn file để kiểm tra"}</strong><span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · sẵn sàng` : "Nhấn để chọn từ thiết bị của bạn"}</span><b>{file ? "ĐỔI FILE" : "DUYỆT TỆP"} <ArrowRight size={15} /></b></button>
          <label className="repair2-loglabel" htmlFor="repair2-log"><span>SERVER LOG</span><small>TÙY CHỌN</small></label><textarea id="repair2-log" value={log} onChange={(event) => setLog(event.target.value)} placeholder="Dán log lỗi từ Minecraft, console hoặc server vào đây..." />
          <button className="repair2-analyze" type="button" disabled={busy} onClick={analyze}>{busy ? <LoaderCircle className="repair2-spin" size={17} /> : <FileSearch size={17} />} {busy ? "ĐANG PHÂN TÍCH..." : "PHÂN TÍCH NGAY"}<ArrowRight size={17} /></button>
          {file && <button className="repair2-fix" type="button" disabled={busy} onClick={repair}><Wrench size={15} /> TẠO BẢN ADDON ĐÃ SỬA</button>}
          <p className={`repair2-message ${message ? "visible" : ""}`} role="status">{message || "File chỉ được đọc để kiểm tra, không chạy mã bên trong."}</p>
        </div>

        <aside className="repair2-aside"><div className="repair2-icon"><ShieldCheck size={23} /></div><p className="repair2-kicker">WHAT WE CHECK</p><h2>Giữ pack ổn định.<br /><em>Không đoán mò.</em></h2><p className="repair2-asidecopy">Tập trung vào lỗi cấu trúc thường gặp trong pack Minecraft và thông tin hữu ích từ log.</p><div className="repair2-checks"><div><b>01</b><span>Cấu trúc JSON, manifest, YAML</span></div><div><b>02</b><span>Runtime error và cảnh báo</span></div><div><b>03</b><span>Hướng xử lý rõ ràng</span></div></div></aside>
      </section>

      {items.length > 0 && <section className="repair2-results"><div className="repair2-resulthead"><div><p className="repair2-kicker">SCAN REPORT</p><h2>Kết quả phân tích</h2></div><span>{errorCount} lỗi · {warningCount} cảnh báo</span></div>{items.map((item, index) => <article className={`repair2-result repair2-${item.severity}`} key={index}><strong>{item.severity === "error" ? <AlertTriangle size={15} /> : <Check size={15} />} {item.path || "Log / cấu trúc"}</strong><p>{item.message}</p><small>{item.suggestion}</small></article>)}</section>}
      <footer className="repair2-footer"><a href="/"><ArrowLeft size={14} /> MC Translate Studio</a><span>SAFE SCAN · REPAIR READY</span></footer>
    </main>
  );
}
