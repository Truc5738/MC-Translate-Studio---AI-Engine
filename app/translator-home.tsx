"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Selector } from "@astryxdesign/core/Selector";
import { ArrowRight, Check, LockKeyhole, UploadCloud, Wrench } from "lucide-react";

const languages = [
  ["Vietnamese", "Tiếng Việt"], ["English", "English"], ["Chinese", "中文"],
  ["Japanese", "日本語"], ["Korean", "한국어"], ["Spanish", "Español"],
];

export default function TranslatorHome() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [target, setTarget] = useState("Vietnamese");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function translate() {
    if (!file) return setMessage("Chọn một pack trước khi dịch.");
    setBusy(true);
    setMessage("Đang đánh thức worker và chọn API khả dụng...");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("target", target);
      const response = await fetch("/api/wake-and-translate", { method: "POST", body: form });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Không thể dịch pack.");
      }
      const downloadUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `translated-${file.name}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);
      setMessage("Hoàn tất. File dịch đã được tải xuống.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Dịch pack thất bại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="translator-page">
      <header className="translator-header">
        <a className="translator-logo" href="/">MC<span>TRANSLATE</span></a>
        <nav><a className="active" href="/">Dịch pack</a><a href="/repair">Sửa addon</a></nav>
        <span className="worker-indicator"><i /> API pool sẵn sàng</span>
      </header>

      <section className="translator-intro">
        <div><p className="translator-eyebrow">MINECRAFT PACK TOOL / 01</p><h1>Dịch pack,<br /><em>giữ nguyên cấu trúc.</em></h1></div>
        <p className="translator-summary">Một nơi gọn để chuyển ngôn ngữ cho addon, resource pack và plugin. Không cần tài khoản. Không cần tự nhập API.</p>
      </section>

      <section className="translator-workspace">
        <Card className="translator-main-card" padding={0}>
          <div className="card-topline"><span>01 / INPUT</span><small>MCADDON · MCPACK · ZIP · JAR</small></div>
          <button className={`translator-dropzone ${file ? "has-file" : ""}`} type="button" onClick={() => fileInput.current?.click()}>
            <input ref={fileInput} type="file" accept=".mcaddon,.mcpack,.zip,.jar" onChange={(event) => { setFile(event.target.files?.[0] || null); setMessage(""); }} />
            <motion.span className="upload-mark" animate={{ y: file ? -4 : 0 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}><UploadCloud size={28} /></motion.span>
            <strong>{file ? file.name : "Chọn file addon để bắt đầu"}</strong>
            <span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · đã sẵn sàng` : "Kéo thả hoặc chạm để chọn file"}</span>
          </button>

          <div className="translator-options">
            <Selector
              label="Ngôn ngữ đích"
              options={languages.map(([value, label]) => ({ value, label }))}
              value={target}
              onChange={(value) => setTarget(value)}
              width="100%"
              variant="input"
              size="md"
              containerClassName="translator-selector"
              controlClassName="translator-selector-control"
            />
            <div className="pool-note"><LockKeyhole size={15} /><span><b>3 API server-side</b><small>Tự xoay vòng khi quota bị giới hạn</small></span></div>
          </div>

          <Button
            className="translate-submit"
            label={busy ? "ĐANG XỬ LÝ..." : "DỊCH VÀ TẢI FILE"}
            variant="primary"
            width="100%"
            isLoading={busy}
            isDisabled={busy}
            onClick={translate}
            endContent={<ArrowRight size={18} />}
          />
          <p className={`translator-message ${message ? "visible" : ""}`} role="status">{message || "API key không bao giờ được gửi xuống trình duyệt."}</p>
        </Card>

        <aside className="translator-aside">
          <div className="motion-mark" aria-hidden="true"><motion.div animate={{ rotate: [0, 8, 0] }} transition={{ type: "spring", stiffness: 100, damping: 16, repeat: Infinity, repeatType: "reverse" }} /><span /><b /></div>
          <p className="aside-eyebrow">HOW IT WORKS</p>
          <h2>File sạch.<br />Bản dịch rõ.</h2>
          <div className="aside-steps"><div><b>01</b><span>Worker được đánh thức khi bạn bấm dịch.</span></div><div><b>02</b><span>Ba API được chọn tự động ở phía server.</span></div><div><b>03</b><span>File gốc và identifier được giữ nguyên.</span></div></div>
          <a className="repair-shortcut" href="/repair"><Wrench size={15} /> Sửa addon lỗi <ArrowRight size={15} /></a>
        </aside>
      </section>

      <section className="translator-proof"><div><Check size={15} /> API không lưu vào trình duyệt</div><div><Check size={15} /> Tự tắt worker sau 3 phút</div><div><Check size={15} /> Xuất file riêng, không ghi đè file gốc</div></section>
      <footer className="translator-footer"><span>MC TRANSLATE STUDIO</span><span>LOCAL-FIRST / SYNTAX-AWARE</span><span>2026</span></footer>
    </main>
  );
}
