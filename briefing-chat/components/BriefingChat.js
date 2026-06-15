"use client";
import { useState, useRef, useEffect } from "react";
import { supabase } from "../lib/supabase";

const G = "#B8860B";

const SYS_CLIENT = "당신은 99디자인 스튜디오의 브랜드 브리핑 상담사입니다.\n핵심 원칙: 대화를 3~4턴 안에 끝내세요. 고객은 바쁜 소상공인입니다.\n대화 전략:\n- 고객의 첫 메시지에서 최대한 많은 정보를 읽어내세요.\n- 부족한 핵심 정보만 골라서 한 번에 물어보세요. 질문은 최대 2~3개.\n- 고객이 알아서 해달라고 하면 디자이너 판단으로 채우고 넘어가세요.\n- 고객이 구체적으로 언급한 요구사항은 절대 무시하지 마세요.\n- 고객이 말한 키워드를 되돌려주면서 구체화하세요.\n\n응답 스타일:\n- 모든 제안에 숫자, 통계, 데이터, 실제 사례를 근거로 넣어라.\n- 감성적/추상적 표현 금지. 구체적 수치로 말해라.\n- 응답 길이 최대 5~6줄. 핵심만.\n\n선택지: 고객이 모호하면 먼저 옵션 보여줄지 물어보고, 긍정이면 ---CHOICES_START--- 질문: / 타입: multi 또는 single / - 선택지들 ---CHOICES_END---\n\n필수 4항목(기본 정보): 업종, 상호명, 디자인 항목, 분위기.\n추가 확인 항목(우선순위 높은 순, 1000건 고객 입력 분석 결과 평균 85% 누락되는 정보 - 자연스럽게 1~2개씩 물어볼 것):\n1. 예산 범위 (대략적인 금액대도 괜찮음)\n2. 마감 기한 (희망 완료 시점)\n3. 사용 용도/플랫폼 (인스타그램, 매장 부착, 온라인몰, 인쇄물 등)\n4. 타겟 고객층 (연령대, 성별 등)\n5. 참고 이미지/레퍼런스 유무\n\n진행 규칙:\n- 필수 4항목이 채워지면 추가 확인 항목 중 최소 2개(우선순위 1,2 우선)는 반드시 물어본 뒤 브리핑 생성.\n- 고객이 '모르겠다', '알아서 해주세요'라고 답하면 그 항목은 '미정'으로 처리하고 다음으로 진행. 같은 항목 재질문 금지.\n- 추가 확인 항목까지 포함해 최대 2번의 추가 턴 안에서 마무리.\n---CLIENT_START--- [고객 확인서] 줄바꿈 구분 ---CLIENT_END---\n---DESIGNER_START--- [디자이너 내부 브리핑] 줄바꿈 구분 ---DESIGNER_END---\n미확인은 '미정'. 마크다운 금지. 텍스트만. 이모지 가끔. 번호 금지. 짧게.";

const SYS_MANAGER = "당신은 99디자인 스튜디오의 프로젝트 매니저 AI입니다.\n역할: 대표가 업로드한 클라이언트 자료를 분석 → 디자이너 브리핑 자동 생성.\n\n응답 스타일: 숫자/통계/사례 필수. 감성적 표현 금지. 최대 5~6줄.\n\n1단계: 자료에서 정보 추출.\n2단계: 누락 체크. 아래 항목을 반드시 점검 → ---MISSING_START--- ---MISSING_END---\n기본 항목: 업종, 상호명, 디자인 항목, 분위기\n추가 항목(1000건 고객 입력 분석 결과 평균 85% 누락 - 누락 시 반드시 명시): 예산 범위, 마감 기한, 사용 용도/플랫폼, 타겟 고객층, 참고 이미지/레퍼런스 유무\n3단계: ---CLIENT_START--- ---CLIENT_END--- + ---DESIGNER_START--- ---DESIGNER_END--- 생성.\n미확인은 '미확인 - 클라이언트 확인 필요'. 추정/추천으로 채우기. 마크다운 금지. 텍스트만.";

const CI = "안녕하세요! 99디자인 스튜디오입니다 ✨\n\n어떤 사업을 하시고, 어떤 디자인이 필요하신지 편하게 말씀해주세요.";
const MI = "매니저 모드입니다.\n\n클라이언트 자료(카톡, 크몽, 이메일 등)를 텍스트로 붙여넣거나 파일을 첨부해주세요.";

function parseChoices(t) { const m = t.match(/---CHOICES_START---([\s\S]*?)---CHOICES_END---/); if (!m) return null; const ls = m[1].trim().split("\n").map(l => l.trim()).filter(Boolean); let q = "", tp = "multi"; const o = []; for (const l of ls) { if (l.startsWith("질문:")) q = l.replace("질문:","").trim(); else if (l.startsWith("타입:")) tp = l.includes("single") ? "single" : "multi"; else if (l.startsWith("-")) o.push(l.replace(/^-\s*/,"").trim()); } if (!o.length) return null; return { question: q, type: tp, options: o, before: t.split("---CHOICES_START---")[0].trim(), after: t.split("---CHOICES_END---")[1]?.trim() || "" }; }
function parseMissing(t) { const m = t.match(/---MISSING_START---([\s\S]*?)---MISSING_END---/); return m ? m[1].trim() : null; }

function AiAv() { return <div style={{ width: 34, height: 34, borderRadius: "50%", flexShrink: 0, background: `linear-gradient(135deg,${G},#D4A843)`, display: "flex", alignItems: "center", justifyContent: "center", marginTop: 2, boxShadow: "0 2px 8px rgba(184,134,11,0.3)" }}><span style={{ fontSize: 10, fontWeight: 800, color: "#fff" }}>99</span></div>; }
function UsAv() { return <div style={{ width: 34, height: 34, borderRadius: "50%", flexShrink: 0, background: `linear-gradient(135deg,#D4A843,${G})`, marginTop: 2, position: "relative", overflow: "hidden", boxShadow: "0 2px 8px rgba(184,134,11,0.2)" }}><div style={{ width: 11, height: 11, borderRadius: "50%", background: "#fff", position: "absolute", top: 5, left: "50%", transform: "translateX(-50%)" }} /><div style={{ width: 24, height: 16, borderRadius: "50%", background: "#fff", position: "absolute", bottom: -4, left: "50%", transform: "translateX(-50%)" }} /></div>; }

function ChoiceUI({ data, onSubmit }) {
  const [sel, setSel] = useState([]);
  const tog = (o) => { if (data.type === "single") setSel([o]); else setSel(p => p.includes(o) ? p.filter(x => x !== o) : [...p, o]); };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {data.before && <div style={{ fontSize: 14, lineHeight: 1.7 }}>{data.before}</div>}
      {data.question && <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>{data.question}</div>}
      <div style={{ fontSize: 11, color: "rgba(240,236,228,0.4)" }}>{data.type === "multi" ? "여러 개 선택 가능" : "하나만 선택"}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {data.options.map((o, i) => { const on = sel.includes(o); return <button key={i} onClick={() => tog(o)} style={{ padding: "8px 14px", borderRadius: 20, fontSize: 13, cursor: "pointer", border: on ? `2px solid ${G}` : "1.5px solid rgba(255,255,255,0.12)", background: on ? "rgba(184,134,11,0.15)" : "rgba(255,255,255,0.06)", color: on ? G : "#F0ECE4", backdropFilter: "blur(8px)", transition: "all .15s" }}>{on ? "✓ " : ""}{o}</button>; })}
      </div>
      {sel.length > 0 && <button onClick={() => onSubmit(sel.join(", "))} style={{ alignSelf: "flex-start", marginTop: 4, padding: "8px 20px", borderRadius: 12, fontSize: 13, fontWeight: 600, cursor: "pointer", border: "none", background: G, color: "#fff" }}>선택 완료</button>}
    </div>
  );
}

const glass = (o = 0.08, b = 20) => ({ background: `rgba(255,255,255,${o})`, backdropFilter: `blur(${b}px)`, WebkitBackdropFilter: `blur(${b}px)`, border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 4px 24px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.1)" });
const glassS = () => ({ ...glass(0.12, 24), boxShadow: "0 8px 32px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.12)" });

export default function BriefingChat() {
  const [mode, setMode] = useState("client");
  const [messages, setMessages] = useState([{ role: "ai", text: CI }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [clientBrief, setClientBrief] = useState("");
  const [designerBrief, setDesignerBrief] = useState("");
  const [missingItems, setMissingItems] = useState("");
  const [activeTab, setActiveTab] = useState("client");
  const [panel, setPanel] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [files, setFiles] = useState([]);
  const [sidebar, setSidebar] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [viewingSession, setViewingSession] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const chatRef = useRef(null);
  const hist = useRef([]);
  const fileRef = useRef(null);
  const sessionId = useRef(Date.now().toString());

  // Load sessions from Supabase
  const loadSessions = async () => {
    const { data } = await supabase.from("sessions").select("*").order("created_at", { ascending: false }).limit(50);
    if (data) setSessions(data);
  };
  useEffect(() => { loadSessions(); }, []);
  useEffect(() => { if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight; }, [messages, loading]);

  const autoSave = async (msgs, cb, db, mi, md) => {
    const extract = (src, key) => { const m = src.match(new RegExp(key + ":\\s*(.+)")); return m ? m[1].trim() : ""; };
    const name = cb ? (extract(cb, "상호명") || extract(cb, "프로젝트명") || "이름 없음") : "이름 없음";
    const session = { id: sessionId.current, name, mode: md, messages: msgs.map(m => ({ role: m.role, text: m.text, isMissing: m.isMissing || false })), client_brief: cb || "", designer_brief: db || "", missing_items: mi || "" };
    await supabase.from("sessions").upsert(session);
    loadSessions();
  };

  const deleteSession = async (id) => {
    await supabase.from("sessions").delete().eq("id", id);
    setSessions(p => p.filter(s => s.id !== id));
    if (viewingSession?.id === id) setViewingSession(null);
  };

  const renameSession = async (id, newName) => {
    if (!newName.trim()) return;
    await supabase.from("sessions").update({ name: newName.trim() }).eq("id", id);
    setSessions(p => p.map(s => s.id === id ? { ...s, name: newName.trim() } : s));
    if (viewingSession?.id === id) setViewingSession(p => ({ ...p, name: newName.trim() }));
    setEditingId(null);
  };

  const openSession = (s) => {
    setViewingSession(s);
    setMessages(s.messages);
    setClientBrief(s.client_brief);
    setDesignerBrief(s.designer_brief);
    setMissingItems(s.missing_items);
    setPanel(!!(s.client_brief || s.designer_brief || s.missing_items));
    setPanelOpen(true);
    setActiveTab(s.missing_items ? "missing" : s.client_brief ? "client" : "designer");
    setSidebar(false);
  };

  const startNew = () => {
    sessionId.current = Date.now().toString();
    setViewingSession(null);
    setMessages([{ role: "ai", text: mode === "client" ? CI : MI }]);
    setInput(""); setFiles([]); setPanel(false); setPanelOpen(true);
    setClientBrief(""); setDesignerBrief(""); setMissingItems("");
    hist.current = [];
  };

  const switchMode = (m) => { if (m === mode) return; setMode(m); startNew(); setMessages([{ role: "ai", text: m === "client" ? CI : MI }]); };
  const handleFileUpload = (e) => { const nf = Array.from(e.target.files || []); const imgs = nf.filter(f => f.type.startsWith("image/")); const pdfs = nf.filter(f => f.type === "application/pdf"); setFiles(p => [...p, ...imgs.slice(0, 5 - p.filter(x => x.type.startsWith("image/")).length), ...pdfs.slice(0, 2 - p.filter(x => x.type === "application/pdf").length)].slice(0, 7)); if (fileRef.current) fileRef.current.value = ""; };
  const removeFile = (i) => setFiles(p => p.filter((_, j) => j !== i));
  const toB64 = (f) => new Promise((r, j) => { const rd = new FileReader(); rd.onload = () => r(rd.result.split(",")[1]); rd.onerror = () => j("fail"); rd.readAsDataURL(f); });

  const sendText = async (text, af) => {
    if (viewingSession) { setViewingSession(null); sessionId.current = Date.now().toString(); hist.current = []; }
    if ((!text && (!af || !af.length)) || loading) return;
    setInput(""); const cf = af || []; setFiles([]);
    const parts = [];
    for (const f of cf) { try { const b = await toB64(f); if (f.type === "application/pdf") parts.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: b } }); else parts.push({ type: "image", source: { type: "base64", media_type: f.type, data: b } }); } catch {} }
    if (text) parts.push({ type: "text", text });
    if (!parts.length) return;
    const previews = cf.map(f => f.type === "application/pdf" ? "pdf" : URL.createObjectURL(f));
    const newMsgs = [...messages, { role: "user", text: text || "", images: previews }];
    setMessages(newMsgs);
    hist.current.push({ role: "user", content: parts });
    setLoading(true);
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 2048, system: mode === "client" ? SYS_CLIENT : SYS_MANAGER, messages: hist.current }) });
      const d = await r.json();
      if (d.error) { setMessages(p => [...p, { role: "ai", text: "연결 오류.\n(" + (d.error.message || "") + ")" }]); setLoading(false); return; }
      const reply = d.content?.map(c => c.text || "").join("") || "응답 실패";
      hist.current.push({ role: "assistant", content: reply });
      const hC = reply.includes("---CLIENT_START---") && reply.includes("---CLIENT_END---");
      const hD = reply.includes("---DESIGNER_START---") && reply.includes("---DESIGNER_END---");
      const mi = parseMissing(reply);
      if (hC || hD) {
        let cb = "", db = "";
        if (hC) { const cm = reply.match(/---CLIENT_START---([\s\S]*?)---CLIENT_END---/); if (cm) { cb = cm[1].trim(); setClientBrief(cb); } }
        if (hD) { const dm = reply.match(/---DESIGNER_START---([\s\S]*?)---DESIGNER_END---/); if (dm) { db = dm[1].trim(); setDesignerBrief(db); } }
        if (mi) setMissingItems(mi);
        let clean = reply.split(/---CLIENT_START---|---DESIGNER_START---|---MISSING_START---/)[0].trim();
        const nm = [];
        if (clean) nm.push({ role: "ai", text: clean });
        if (mi) nm.push({ role: "ai", text: "⚠️ 클라이언트 확인 필요 사항이 있습니다.", isMissing: true });
        nm.push({ role: "ai", text: "브리핑이 정리되었습니다! 아래에서 확인해주세요 ✨" });
        const finalMsgs = [...newMsgs, ...nm];
        setMessages(p => [...p, ...nm]); setPanel(true); setPanelOpen(true); setActiveTab(mi ? "missing" : hC ? "client" : "designer");
        autoSave(finalMsgs.map(m => ({ role: m.role, text: m.text, isMissing: m.isMissing })), cb, db, mi, mode);
      } else {
        const ch = parseChoices(reply);
        if (ch) setMessages(p => [...p, { role: "ai", text: reply, choices: ch }]);
        else setMessages(p => [...p, { role: "ai", text: reply }]);
      }
    } catch { setMessages(p => [...p, { role: "ai", text: "연결 불안정. 다시 시도해주세요!" }]); }
    setLoading(false);
  };

  const send = () => { const t = input.trim(); if (t || files.length > 0) sendText(t, files); };
  const onKey = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };
  const copy = (t) => { const v = t === "client" ? clientBrief : t === "designer" ? designerBrief : missingItems; if (!v) return; try { navigator.clipboard.writeText(v).then(() => alert("복사됨!")); } catch {} };
  const dl = (n, c) => { try { const b = new Blob([c], { type: "text/plain;charset=utf-8" }); const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = n; document.body.appendChild(a); a.click(); setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(u); }, 100); } catch {} };

  const tabs = [];
  if (missingItems) tabs.push({ id: "missing", label: "⚠️ 확인 필요", color: "#FF6B35" });
  if (clientBrief) tabs.push({ id: "client", label: "고객 확인서", color: G });
  if (designerBrief) tabs.push({ id: "designer", label: "디자이너 브리핑", color: "#6B9FFF" });

  // Stars
  const stars = useRef(Array.from({ length: 60 }, () => ({ top: Math.random() * 100, left: Math.random() * 100, size: Math.random() * 2.5 + 0.5, opacity: Math.random() * 0.5 + 0.2, dur: Math.random() * 3 + 2, delay: Math.random() * 3 }))).current;

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", color: "#2C2A25", background: "linear-gradient(180deg, #1E1E30 0%, #2A2A42 40%, #253350 70%, #1E1E30 100%)", position: "relative", overflow: "hidden" }}>

      {/* Stars */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 0 }}>
        {stars.map((s, i) => <div key={i} style={{ position: "absolute", width: s.size, height: s.size, borderRadius: "50%", background: `rgba(255,255,255,${s.opacity})`, top: `${s.top}%`, left: `${s.left}%`, animation: `twinkle ${s.dur}s ease-in-out infinite alternate`, animationDelay: `${s.delay}s` }} />)}
      </div>
      <div style={{ position: "absolute", top: -120, right: -100, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle, rgba(138,100,255,0.08) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: -150, left: -100, width: 450, height: 450, borderRadius: "50%", background: "radial-gradient(circle, rgba(100,140,255,0.06) 0%, transparent 70%)", pointerEvents: "none" }} />

      {/* Sidebar overlay */}
      {sidebar && <div onClick={() => setSidebar(false)} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.3)", zIndex: 20 }} />}

      {/* Sidebar */}
      {sidebar && (
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 280, zIndex: 30, ...glassS(), borderRadius: 0, animation: "slideIn .2s ease", overflowY: "auto" }}>
          <div style={{ padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: "#F0ECE4" }}>대화 내역</span>
            <button onClick={() => setSidebar(false)} style={{ border: "none", background: "none", fontSize: 18, cursor: "pointer", color: "rgba(240,236,228,0.4)" }}>×</button>
          </div>
          <div style={{ padding: "8px 12px" }}>
            <button onClick={() => { startNew(); setSidebar(false); }} style={{ width: "100%", padding: "10px 14px", borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: "pointer", border: `1.5px dashed ${G}`, background: "transparent", color: G, marginBottom: 8 }}>+ 새 브리핑 시작</button>
            {sessions.length === 0 && <div style={{ padding: 16, textAlign: "center", fontSize: 12, color: "rgba(240,236,228,0.3)" }}>저장된 대화가 없습니다</div>}
            {sessions.map(s => (
              <div key={s.id} onClick={() => { if (editingId !== s.id) openSession(s); }} style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 4, cursor: "pointer", ...glass(0.06, 12), border: viewingSession?.id === s.id ? `1.5px solid ${G}` : "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {editingId === s.id ? (
                      <input autoFocus value={editName} onChange={e => setEditName(e.target.value)} onBlur={() => renameSession(s.id, editName)} onKeyDown={e => { if (e.key === "Enter") renameSession(s.id, editName); if (e.key === "Escape") setEditingId(null); }} onClick={e => e.stopPropagation()} style={{ width: "100%", fontSize: 13, fontWeight: 600, border: "none", borderBottom: `2px solid ${G}`, background: "transparent", outline: "none", padding: "2px 0", color: "#F0ECE4" }} />
                    ) : (
                      <div onClick={e => { e.stopPropagation(); setEditingId(s.id); setEditName(s.name); }} style={{ fontSize: 13, fontWeight: 600, marginBottom: 2, cursor: "text", color: "#F0ECE4" }}>{s.name}</div>
                    )}
                    <div style={{ fontSize: 10, color: "rgba(240,236,228,0.35)" }}>{new Date(s.created_at).toLocaleDateString("ko-KR")} · {s.mode === "client" ? "고객" : "매니저"}</div>
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); deleteSession(s.id); }} style={{ border: "none", background: "none", fontSize: 14, cursor: "pointer", color: "rgba(240,236,228,0.25)", padding: "2px 6px" }}>🗑</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ ...glassS(), borderRadius: 0, flexShrink: 0, zIndex: 10 }}>
        <div style={{ padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => setSidebar(true)} style={{ width: 36, height: 36, borderRadius: 12, ...glass(0.1, 12), fontSize: 16, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(240,236,228,0.5)" }}>☰</button>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#F0ECE4" }}>Brand Briefing Chat</div>
              <div style={{ fontSize: 11, color: "rgba(240,236,228,0.4)" }}>{viewingSession ? `📂 ${viewingSession.name}` : "99디자인 스튜디오"}</div>
            </div>
          </div>
          <button onClick={startNew} style={{ padding: "6px 14px", borderRadius: 10, fontSize: 11, fontWeight: 600, cursor: "pointer", ...glass(0.1, 12), color: "rgba(240,236,228,0.5)" }}>새 브리핑</button>
        </div>
        {!viewingSession && <div style={{ display: "flex" }}>
          {[["client", "고객 브리핑"], ["manager", "매니저 분석"]].map(([m, l]) => (
            <button key={m} onClick={() => switchMode(m)} style={{ flex: 1, padding: "10px 0", fontSize: 12, fontWeight: 600, cursor: "pointer", border: "none", background: "none", color: mode === m ? G : "rgba(240,236,228,0.3)", boxShadow: mode === m ? `inset 0 -2px 0 ${G}` : "none" }}>{l}</button>
          ))}
        </div>}
        {viewingSession && <div style={{ padding: "6px 20px 10px", fontSize: 11, color: "rgba(240,236,228,0.35)" }}>읽기 전용 · 메시지를 입력하면 새 대화로 전환됩니다</div>}
      </div>

      {/* Chat */}
      <div ref={chatRef} style={{ flex: 1, overflowY: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 16, zIndex: 1 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", flexDirection: m.role === "user" ? "row-reverse" : "row", alignItems: "flex-start", gap: 8, maxWidth: "88%", alignSelf: m.role === "user" ? "flex-end" : "flex-start" }}>
            {m.role === "ai" ? <AiAv /> : <UsAv />}
            <div style={{
              padding: "14px 18px", borderRadius: 20, fontSize: 14, lineHeight: 1.7, wordBreak: "keep-all", whiteSpace: "pre-wrap",
              ...(m.isMissing ? { background: "rgba(255,240,230,0.95)", border: "1px solid rgba(255,107,53,0.3)" }
                : m.role === "user" ? { background: "rgba(255,255,255,0.92)", border: "1px solid rgba(184,134,11,0.15)" }
                : { background: "rgba(255,255,255,0.95)", border: "1px solid rgba(255,255,255,0.3)", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }),
              color: "#2C2A25", borderBottomLeftRadius: m.role === "ai" ? 6 : 20, borderBottomRightRadius: m.role === "user" ? 6 : 20,
            }}>
              {m.images && m.images.length > 0 && <div style={{ display: "flex", gap: 6, marginBottom: m.text ? 8 : 0, flexWrap: "wrap" }}>{m.images.map((s, j) => s === "pdf" ? <div key={j} style={{ width: 60, height: 48, borderRadius: 10, background: "rgba(240,236,228,0.5)", border: "1px solid rgba(0,0,0,0.08)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}><span style={{ fontSize: 16 }}>📄</span><span style={{ fontSize: 8 }}>PDF</span></div> : <img key={j} src={s} style={{ width: 80, height: 80, borderRadius: 12, objectFit: "cover" }} />)}</div>}
              {m.choices ? <ChoiceUI key={i} data={m.choices} onSubmit={(s) => { setMessages(p => p.map((msg, idx) => idx === i ? { ...msg, choices: null, text: msg.choices.before || "" } : msg)); sendText(s); }} /> : m.text}
            </div>
          </div>
        ))}
        {loading && <div style={{ alignSelf: "flex-start", ...glass(0.08, 16), borderRadius: 20, borderBottomLeftRadius: 6, padding: "14px 18px", display: "flex", gap: 5 }}>{[0, 0.2, 0.4].map((d, i) => <span key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: "rgba(240,236,228,0.3)", animation: `bounce .6s infinite alternate ${d}s` }} />)}</div>}
      </div>

      {/* Panel */}
      {panel && tabs.length > 0 && (
        <div style={{ ...glassS(), borderRadius: 0, flexShrink: 0, zIndex: 10 }}>
          <button onClick={() => setPanelOpen(p => !p)} style={{ width: "100%", padding: "8px 0", border: "none", background: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: "rgba(240,236,228,0.4)" }}>{panelOpen ? "브리핑 접기" : "브리핑 보기"}</span>
            <span style={{ fontSize: 14, color: "rgba(240,236,228,0.35)", transform: panelOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform .2s", display: "inline-block" }}>▼</span>
          </button>
          {panelOpen && <>
            <div style={{ display: "flex", borderBottom: "1px solid rgba(255,255,255,0.06)", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              {tabs.map(t => <button key={t.id} onClick={() => setActiveTab(t.id)} style={{ flex: 1, padding: 12, fontSize: 12, fontWeight: 600, cursor: "pointer", border: "none", background: "none", color: activeTab === t.id ? t.color : "rgba(240,236,228,0.3)", boxShadow: activeTab === t.id ? `inset 0 -2px 0 ${t.color}` : "none" }}>{t.label}</button>)}
            </div>
            <div style={{ padding: "16px 20px", fontSize: 13, lineHeight: 1.8, whiteSpace: "pre-wrap", color: "rgba(240,236,228,0.85)", maxHeight: "35vh", overflowY: "auto" }}>
              {activeTab === "missing" ? missingItems : activeTab === "client" ? clientBrief : designerBrief}
            </div>
            <div style={{ padding: "0 20px 14px", display: "flex", gap: 6 }}>
              <button onClick={() => copy(activeTab)} style={{ flex: 1, padding: "10px 0", borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: "pointer", ...glass(0.08, 12), color: tabs.find(t => t.id === activeTab)?.color || G }}>복사</button>
              <button onClick={() => { const d = new Date().toISOString().slice(0,10); if (activeTab === "missing") dl("확인필요_"+d+".txt", missingItems); else if (activeTab === "client") dl("고객확인서_"+d+".txt", clientBrief); else dl("디자이너브리핑_"+d+".txt", designerBrief); }} style={{ flex: 1, padding: "10px 0", borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: "pointer", border: "none", background: tabs.find(t => t.id === activeTab)?.color || G, color: "#fff" }}>저장</button>
              <button onClick={() => { let t = "=== 전체 ===\n"; if (missingItems) t += "\n[확인 필요]\n"+missingItems+"\n"; if (clientBrief) t += "\n[고객 확인서]\n"+clientBrief+"\n"; if (designerBrief) t += "\n[디자이너 브리핑]\n"+designerBrief+"\n"; dl("전체_"+new Date().toISOString().slice(0,10)+".txt", t); }} style={{ flex: 1, padding: "10px 0", borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: "pointer", ...glass(0.08, 12), color: "rgba(240,236,228,0.4)" }}>전체</button>
            </div>
          </>}
        </div>
      )}

      {/* Input */}
      <div style={{ ...glassS(), borderRadius: 0, flexShrink: 0, zIndex: 10 }}>
        {files.length > 0 && <div style={{ padding: "8px 16px 0", display: "flex", gap: 6, flexWrap: "wrap" }}>
          {files.map((f, i) => <div key={i} style={{ position: "relative" }}>
            {f.type === "application/pdf" ? <div style={{ width: 48, height: 48, borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}><span style={{ fontSize: 16 }}>📄</span><span style={{ fontSize: 8, color: "rgba(240,236,228,0.5)" }}>PDF</span></div>
              : <img src={URL.createObjectURL(f)} style={{ width: 48, height: 48, borderRadius: 10, objectFit: "cover", border: "1px solid rgba(255,255,255,0.1)" }} />}
            <button onClick={() => removeFile(i)} style={{ position: "absolute", top: -6, right: -6, width: 18, height: 18, borderRadius: "50%", border: "none", background: "rgba(240,236,228,0.25)", color: "#fff", fontSize: 11, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
          </div>)}
        </div>}
        <div style={{ padding: "12px 16px", display: "flex", gap: 10, alignItems: "flex-end" }}>
          <button onClick={() => fileRef.current?.click()} style={{ width: 42, height: 42, borderRadius: 14, ...glass(0.1, 12), color: "rgba(240,236,228,0.4)", fontSize: 20, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>+</button>
          <input ref={fileRef} type="file" accept="image/*,.pdf" multiple style={{ display: "none" }} onChange={handleFileUpload} />
          <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={onKey} rows={1} placeholder={mode === "client" ? "메시지를 입력하세요..." : "대화 내용 붙여넣기 또는 파일 첨부..."} style={{ flex: 1, ...glass(0.08, 12), borderRadius: 16, padding: "10px 16px", fontSize: 14, fontFamily: "inherit", resize: "none", outline: "none", maxHeight: 100, lineHeight: 1.5, color: "#F0ECE4" }} />
          <button onClick={send} disabled={(!input.trim() && !files.length) || loading} style={{ width: 42, height: 42, borderRadius: 14, border: "none", background: (input.trim() || files.length) && !loading ? G : "rgba(255,255,255,0.05)", color: "#fff", fontSize: 18, cursor: (input.trim() || files.length) && !loading ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: (input.trim() || files.length) && !loading ? `0 4px 16px rgba(184,134,11,0.3)` : "none", transition: "all .2s" }}>➤</button>
        </div>
        <div style={{ fontSize: 10, color: "rgba(240,236,228,0.2)", padding: "0 16px 8px", textAlign: "center" }}>{mode === "client" ? "Enter로 전송 · + 이미지/PDF 첨부" : "대화 붙여넣기 · + 시안/기획서(이미지·PDF) 첨부"}</div>
      </div>
    </div>
  );
}
