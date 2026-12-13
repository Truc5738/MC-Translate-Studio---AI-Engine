"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const languages = [
  ["Vietnamese", "Tiếng Việt"], ["English", "English"], ["Chinese", "中文"],
  ["Japanese", "日本語"], ["Korean", "한국어"], ["Thai", "ไทย"],
  ["Spanish", "Español"], ["French", "Français"], ["German", "Deutsch"],
  ["Indonesian", "Bahasa Indonesia"],
];

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [target, setTarget] = useState("Vietnamese");
  const [provider, setProvider] = useState<"gemini" | "groq">("gemini");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function choose(next?: File) {
    if (!next) return;
    setFile(next);
    setMessage("");
  }

  async function translate() {
    if (!file) return setMessage("Chọn một pack trước khi dịch.");
    if (!apiKey.trim()) return setMessage("Dán API key của Gemini hoặc Groq trước khi dịch.");
    setBusy(true);
    setMessage("Đang đánh thức máy chủ xử lý...");
    const translatingTimer = window.setTimeout(() => setMessage("Đang dịch, có thể mất vài phút với pack lớn..."), 1800);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("target", target);
      form.append("provider", provider);
      form.append("apiKey", apiKey.trim());
      const response = await fetch("/api/wake-and-translate", { method: "POST", body: form });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Không thể dịch pack.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "translated-" + file.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setMessage("Đã dịch xong. File mới đang được tải xuống.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Đã xảy ra lỗi khi dịch pack.");
    } finally {
      window.clearTimeout(translatingTimer);
      setBusy(false);
    }
  }

  return (
    <main className="site-shell">
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="MC Translate Studio"><span className="wordmark-mark">MC</span><span>Translate Studio</span></a>
        <nav className="site-nav" aria-label="Điều hướng chính"><a className="active" href="/">Dịch pack</a><a href="/repair">Sửa addon</a></nav>
        <span className="header-status"><i /> {busy ? "Đang xử lý" : "Sẵn sàng"}</span>
      </header>

      <section className="intro-plain">
        <div className="intro-copy-plain"><p className="eyebrow-plain">MINECRAFT TRANSLATION TOOL</p><h1>Dịch pack mà không làm hỏng cấu trúc.</h1><p className="intro-lede">Chọn một addon, nhập API key của bạn và tải xuống bản dịch. Identifier, command, namespace và file nhị phân được giữ nguyên.</p><div className="intro-meta"><span>Không cần tài khoản</span><span>Không lưu API key</span><span>Hỗ trợ mcaddon, mcpack, zip</span></div></div>
        <div className="intro-note"><span className="note-index">01</span><p>Đầu vào rõ ràng, đầu ra có thể kiểm tra.</p><span className="note-rule" /><small>Luôn giữ lại file gốc của bạn.</small></div>
      </section>

      <section className="workspace" aria-label="Công cụ dịch pack">
        <Card className="workspace-main">
          <div className="section-label">BƯỚC 01 <span>Chọn pack</span></div>
          <Button type="button" className={`file-picker ${dragging ? "dragging" : ""} ${file ? "selected" : ""}`} onClick={() => inputRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files?.[0]); }}>
            <input ref={inputRef} type="file" accept=".mcaddon,.mcpack,.zip,.jar" onChange={(event) => choose(event.target.files?.[0])} />
            <span className="file-picker-top"><span>{file ? "PACK ĐÃ CHỌN" : "KÉO THẢ HOẶC CHỌN FILE"}</span><b>↗</b></span><strong>{file ? file.name : "Chưa có file đầu vào"}</strong><small>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · sẵn sàng dịch` : "Tối đa 50 MB · .mcaddon · .mcpack · .zip · .jar"}</small>
          </Button>

          <div className="section-label settings-label">BƯỚC 02 <span>Cấu hình bản dịch</span></div>
          <div className="settings-grid">
            <label className="field"><span>Ngôn ngữ đích</span><select value={target} onChange={(event) => setTarget(event.target.value)}>{languages.map(([value, label]) => <option key={value} value={value}>{label} · {value}</option>)}</select></label>
            <label className="field"><span>Nhà cung cấp</span><select value={provider} onChange={(event) => setProvider(event.target.value as "gemini" | "groq")}><option value="gemini">Google Gemini</option><option value="groq">Groq</option></select></label>
            <label className="field field-wide"><span>API key <em>chỉ dùng cho lần dịch này</em></span><Input type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={provider === "gemini" ? "Dán Gemini API key" : "Dán Groq API key"} /></label>
          </div>

          <div className="action-row"><Button className="primary-action" type="button" onClick={translate} disabled={busy}>{busy ? "ĐANG DỊCH..." : "DỊCH VÀ TẢI FILE"}<span>→</span></Button><p className={`action-message ${message ? "visible" : ""}`} role="status">{message || "API key không được lưu vào tài khoản hoặc database."}</p></div>
        </Card>

        <aside className="workspace-aside"><div className="aside-block"><div className="section-label">KIỂM SOÁT NỘI DUNG</div><h2>Chỉ dịch phần người chơi nhìn thấy.</h2><p>File JSON, lang, properties, YAML và text được xử lý. Texture, âm thanh, structure và identifier không bị gửi đi.</p></div><div className="aside-list"><div><b>01</b><span>Giữ namespace và UUID</span></div><div><b>02</b><span>Không đổi command, URL, placeholder</span></div><div><b>03</b><span>Tải bản dịch thành file riêng</span></div></div><a className="repair-link" href="/repair"><span>Sửa addon lỗi</span><b>→</b><small>Kiểm tra JSON, manifest, mcfunction và tạo bản repaired.</small></a></aside>
      </section>

      <footer className="site-footer"><span>MC Translate Studio</span><span>Local-first · syntax-aware</span><span>2026</span></footer>
    </main>
  );
}
