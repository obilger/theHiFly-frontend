import { BACKEND_URL } from "@/lib/backendUrl";
import { useTranslation } from "../../i18n/LanguageContext";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NEW_PANE_PINE_SCRIPT } from "./pineWorkspaceScripts";
import axios from "axios";
import { ChevronDown, ChevronUp, Play, Save, Code, Terminal, FileCode, Check, AlertCircle, BookOpen, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";

export const TEMPLATES = {
  emaRibbon: `//@version=6
indicator("EMA Ribbon Custom", overlay=true)
e20 = ta.ema(close, 20)
e25 = ta.ema(close, 25)
e30 = ta.ema(close, 30)
e35 = ta.ema(close, 35)
e40 = ta.ema(close, 40)
e45 = ta.ema(close, 45)
e50 = ta.ema(close, 50)
e55 = ta.ema(close, 55)

plot(e20, "EMA 20", color=#f44336)
plot(e25, "EMA 25", color=#e91e63)
plot(e30, "EMA 30", color=#9c27b0)
plot(e35, "EMA 35", color=#673ab7)
plot(e40, "EMA 40", color=#3f51b5)
plot(e45, "EMA 45", color=#2196f3)
plot(e50, "EMA 50", color=#03a9f4)
plot(e55, "EMA 55", color=#00bcd4)
`,
  rsiStrategy: `//@version=6
indicator("RSI Custom Signal", overlay=false)
rsiVal = ta.rsi(close, 14)
plot(rsiVal, "RSI", color=#7e57c2)
hline(70, "Overbought", color=#f44336)
hline(30, "Oversold", color=#4caf50)
`,
  simpleSma: `//@version=6
indicator("Double SMA", overlay=true)
fastSma = ta.sma(close, 10)
slowSma = ta.sma(close, 30)
plot(fastSma, "Fast SMA", color=#2196f3)
plot(slowSma, "Slow SMA", color=#ff9800)
`
};

export const PineEditorPanel = (props) => (
  <OwnedPineEditorPanel key={props.user?.user_id ?? "guest"} {...props} />
);

const OwnedPineEditorPanel = ({
 script, onScriptChange, onRunScript, isExpanded, onToggleExpand, user, onRequireAuth, desktopWeb = false }) => {
  const { t } = useTranslation();
  const initialCode = typeof script === "string" ? script : "";
  const [code, setCode] = useState(initialCode);
  const codeInputRef = useRef(null);
  const active = useRef(false);
  const privateToasts = useRef(new Set());
  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      privateToasts.current.forEach((id) => toast.dismiss(id));
      privateToasts.current.clear();
    };
  }, []);
  const [logs, setLogs] = useState([]);
  const [activeTab, setActiveTab] = useState("editor"); // 'editor' | 'console' | 'library'
  const [status, setStatus] = useState("ready"); // 'ready' | 'success' | 'error'

  const [savedScripts, setSavedScripts] = useState([]);
  const [communityScripts, setCommunityScripts] = useState([]);
  const [scriptTitle, setScriptTitle] = useState("");
  const [scriptDesc, setScriptDesc] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [savingScript, setSavingScript] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);

  // Sync internal code state with prop if changed externally
  useEffect(() => {
    if (script !== undefined && script !== null) {
      const scriptStr = typeof script === "string" ? script : String(script);
      if (scriptStr !== code) {
        setCode(scriptStr);
      }
    }
  }, [script]);

  // Load saved PineScript library for logged in user and community scripts
  useEffect(() => {
    axios
      .get(`${BACKEND_URL}/api/user/community-pinescripts`)
      .then((res) => setCommunityScripts(res.data?.scripts || []))
      .catch(() => {});

    if (!user?.user_id) {
      setSavedScripts([]);
      return;
    }
    const controller = new AbortController();
    axios
      .get(`${BACKEND_URL}/api/user/pinescripts`, { signal: controller.signal })
      .then((res) => { if (!controller.signal.aborted && active.current) setSavedScripts(res.data?.scripts || []); })
      .catch(() => {});
    return () => controller.abort();
  }, [user?.user_id]);

  const checkUserAuth = (actionMsg) => {
    if (!user) {
      if (onRequireAuth) onRequireAuth(actionMsg);
      return false;
    }
    return true;
  };

  const handleNewScript = () => {
    setCode(NEW_PANE_PINE_SCRIPT);
    onScriptChange(NEW_PANE_PINE_SCRIPT);
    setActiveTab("editor");
    setStatus("ready");
    requestAnimationFrame(() => codeInputRef.current?.focus());
  };

  const handleRun = () => {
    if (!checkUserAuth("Please log in to your profile to create and run PineScript scripts.")) {
      return;
    }
    try {
      onScriptChange(code);
      if (onRunScript) {
        if (onRunScript(code) === false) return;
      }
      setStatus("success");
      const timestamp = new Date().toLocaleTimeString();
      setLogs((prev) => [
        { type: "info", text: `[${timestamp}] Script compiled and applied to Vela PineEngine.` },
        ...prev
      ]);
    } catch (err) {
      setStatus("error");
      const timestamp = new Date().toLocaleTimeString();
      setLogs((prev) => [
        { type: "error", text: `[${timestamp}] Execution error: ${err.message}` },
        ...prev
      ]);
    }
  };

  const handleOpenSaveModal = () => {
    if (!checkUserAuth("Please log in to your profile to save your PineScript scripts.")) {
      return;
    }
    // Extract indicator title from script comment or default
    const titleMatch = code.match(/indicator\s*\(\s*["']([^"']+)["']/i);
    setScriptTitle(titleMatch ? titleMatch[1] : "My PineScript Script");
    setShowSaveModal(true);
  };

  const handleSaveScript = async () => {
    if (!active.current || !user?.user_id) return;
    if (!scriptTitle.trim()) {
      toast.error("Please enter a title for your script");
      return;
    }
    setSavingScript(true);
    try {
      const res = await axios.post(`${BACKEND_URL}/api/user/pinescripts`, {
        title: scriptTitle,
        code,
        description: scriptDesc,
        is_public: isPublic,
      });
      if (!active.current) return;
      setSavedScripts((prev) => [res.data, ...prev]);
      toast.success("PineScript script saved to your library!");
      setShowSaveModal(false);
      setScriptDesc("");
    } catch (e) {
      if (active.current) toast.error("Error saving script");
    } finally {
      if (active.current) setSavingScript(false);
    }
  };

  const handleDeleteScript = async (id, e) => {
    e.stopPropagation();
    if (!active.current || !user?.user_id) return;
    try {
      await axios.delete(`${BACKEND_URL}/api/user/pinescripts/${id}`);
      if (!active.current) return;
      setSavedScripts((prev) => prev.filter((s) => s.id !== id));
      toast.success("Script removed from your library");
    } catch (_) {
      if (active.current) toast.error("Error deleting script");
    }
  };

  const handleLoadScript = (s) => {
    setCode(s.code);
    onScriptChange(s.code);
    privateToasts.current.add(toast.success(`Script "${s.title}" loaded in editor`));
    setActiveTab("editor");
  };

  if (!isExpanded) {
    return (
      <div className={`${desktopWeb ? "web-pine-panel" : ""} h-9 shrink-0 border-t border-[color:var(--pine-line,#2a2e39)] bg-[var(--pine-surface,#1e222d)] px-3 flex items-center justify-between text-[12px] text-[color:var(--pine-quiet,#868993)]`}>
        <button
          onClick={onToggleExpand}
          data-testid="pine-editor-toggle"
          className="flex items-center gap-2 font-medium hover:text-[color:var(--pine-text,#d1d4dc)] transition-colors"
        >
          <Code size={14} className="text-[#2962ff]" />
          <span>{t("pineEditor.titleFull")}</span>
          <ChevronUp size={14} />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-[color:var(--pine-quiet,#787b86)]">{t("pineEditor.engineActive")}</span>
          <button
            onClick={onToggleExpand}
            className="text-[11px] text-[#2962ff] hover:underline"
          >
            Open editor
          </button>
        </div>
      </div>
    );
  }

  const safeCode = typeof code === "string" ? code : (code ? String(code) : "");
  const lineCount = safeCode.split("\n").length;

  return (
    <div
      className={`${desktopWeb ? "web-pine-panel motion-reduce:transition-none" : ""} h-[260px] shrink-0 border-t border-[color:var(--pine-line,#2a2e39)] bg-[var(--pine-surface,#1e222d)] flex flex-col text-[color:var(--pine-text,#d1d4dc)] transition-all`}
      data-testid="pine-editor-panel"
    >
      {/* Header toolbar */}
      <div className={`border-b border-[color:var(--pine-line,#2a2e39)] bg-[var(--pine-inset,#131722)] px-3 flex items-center justify-between shrink-0 ${desktopWeb ? "min-h-9 flex-wrap gap-x-3 gap-y-1 py-1" : "h-9"}`}>
        <div className={`flex min-w-0 items-center gap-3 ${desktopWeb ? "flex-wrap" : ""}`}>
          <button
            onClick={onToggleExpand}
            data-testid="pine-editor-toggle"
            className={`flex items-center gap-1.5 text-[12px] font-semibold text-[color:var(--pine-text,#d1d4dc)] hover:text-[color:var(--pine-strong,#fff)] ${desktopWeb ? "shrink-0 whitespace-nowrap" : ""}`}
          >
            <Code size={14} className="text-[#2962ff]" />
            <span>{t("pineEditor.title")}</span>
            <ChevronDown size={14} />
          </button>

          <div className="h-4 w-[1px] bg-[var(--pine-line,#2a2e39)]" />

          <div className={`flex gap-1 text-[12px] ${desktopWeb ? "web-pine-tabs flex-wrap" : ""}`}>
            <button
              onClick={() => setActiveTab("editor")}
              aria-pressed={desktopWeb ? activeTab === "editor" : undefined}
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 ${
                activeTab === "editor"
                  ? "bg-[var(--pine-hover,#2a2e39)] text-[color:var(--pine-strong,#fff)]"
                  : "text-[color:var(--pine-quiet,#787b86)] hover:text-[color:var(--pine-text,#d1d4dc)]"
              }`}
            >
              <FileCode size={12} />
              {desktopWeb ? t("pineEditor.tabCode") : "Code"}
            </button>
            <button
              onClick={() => setActiveTab("console")}
              aria-pressed={desktopWeb ? activeTab === "console" : undefined}
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 ${
                activeTab === "console"
                  ? "bg-[var(--pine-hover,#2a2e39)] text-[color:var(--pine-strong,#fff)]"
                  : "text-[color:var(--pine-quiet,#787b86)] hover:text-[color:var(--pine-text,#d1d4dc)]"
              }`}
            >
              <Terminal size={12} />
              {desktopWeb ? t("pineEditor.tabConsole") : "Console"} {logs.length > 0 && `(${logs.length})`}
            </button>
            <button
              onClick={() => setActiveTab("community")}
              aria-pressed={desktopWeb ? activeTab === "community" : undefined}
              className="px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1"
              data-testid="pine-tab-community"
            >
              <BookOpen size={12} />
              {desktopWeb ? t("pineEditor.tabCommunity") : "Community Scripts"}
            </button>
            <button
              onClick={() => {
                if (checkUserAuth("Please log in to access your PineScript library.")) {
                  setActiveTab("library");
                }
              }}
              aria-pressed={desktopWeb ? activeTab === "library" : undefined}
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 ${
                activeTab === "library"
                  ? "bg-[var(--pine-hover,#2a2e39)] text-[color:var(--pine-strong,#fff)]"
                  : "text-[color:var(--pine-quiet,#787b86)]"
              }`}
              data-testid="pine-tab-library"
            >
              <BookOpen size={12} />
              {desktopWeb ? t("pineEditor.tabMyScripts") : "My Scripts"} {savedScripts.length > 0 && `(${savedScripts.length})`}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[12px]">
          {desktopWeb && (
            <button
              type="button"
              onClick={handleNewScript}
              data-testid="pine-new-script"
              className="web-pine-secondary h-7 px-2.5 rounded flex items-center gap-1 whitespace-nowrap hover:bg-[var(--pine-line,#2a2e39)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2962ff]"
            >
              <Plus size={14} aria-hidden="true" />
              <span>{t("pineEditor.newScript")}</span>
            </button>
          )}
          <button
            onClick={handleOpenSaveModal}
            data-testid="pine-save-btn"
            className="web-pine-secondary h-7 px-2.5 bg-[var(--pine-line,#2a2e39)] hover:bg-[var(--pine-hover,#363a45)] text-[color:var(--pine-text,#d1d4dc)] font-medium text-[11px] rounded flex items-center gap-1 transition-colors"
            title={t("pineEditor.saveTooltip")}
          >
            <Save size={12} />
            <span>{t("pineEditor.save")}</span>
          </button>

          <button
            onClick={handleRun}
            data-testid="pine-editor-run-btn"
            disabled={desktopWeb && !safeCode.trim()}
            className="h-7 px-3 bg-[#2962ff] hover:bg-[#1e53e5] text-white font-medium text-[11px] rounded flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
          >
            <Play size={12} fill="currentColor" />
            {/\boverlay\s*=\s*false\b/i.test(code)
              ? (desktopWeb ? t("pineEditor.addToNewPane") : "Add to new pane")
              : (desktopWeb ? t("pineEditor.addToChart") : "Add to chart")}
          </button>
        </div>
      </div>

      {/* Save Script Modal */}
      {showSaveModal && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--pine-surface,#1e222d)] border border-[color:var(--pine-line,#2a2e39)] rounded-lg p-4 w-full max-w-md shadow-xl text-[12px] space-y-3">
            <div className="font-semibold text-[14px] text-[color:var(--pine-strong,#fff)] flex items-center gap-2 border-b border-[color:var(--pine-line,#2a2e39)] pb-2">
              <Save size={16} className="text-[#2962ff]" />
              {t("pineEditor.saveModalTitle")}
            </div>
            <div>
              <label className="block text-[color:var(--pine-quiet,#787b86)] uppercase text-[10px] tracking-wider mb-1 font-semibold">{t("pineEditor.scriptTitle")}</label>
              <input
                type="text"
                value={scriptTitle}
                onChange={(e) => setScriptTitle(e.target.value)}
                placeholder={t("pineEditor.scriptTitlePlaceholder")}
                className="w-full h-8 bg-[var(--pine-inset,#131722)] border border-[color:var(--pine-line,#2a2e39)] rounded px-2.5 text-[color:var(--pine-text,#d1d4dc)] outline-none focus:border-[#2962ff]"
              />
            </div>
            <div>
              <label className="block text-[color:var(--pine-quiet,#787b86)] uppercase text-[10px] tracking-wider mb-1 font-semibold">{t("pineEditor.scriptDesc")}</label>
              <input
                type="text"
                value={scriptDesc}
                onChange={(e) => setScriptDesc(e.target.value)}
                placeholder={t("pineEditor.scriptDescPlaceholder")}
                className="w-full h-8 bg-[var(--pine-inset,#131722)] border border-[color:var(--pine-line,#2a2e39)] rounded px-2.5 text-[color:var(--pine-text,#d1d4dc)] outline-none focus:border-[#2962ff]"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="rounded border-[color:var(--pine-line,#2a2e39)] bg-[var(--pine-inset,#131722)] text-[#2962ff]"
              />
              <span className="text-[color:var(--pine-text,#d1d4dc)] text-[11px]">{t("pineEditor.shareCommunity")}</span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[color:var(--pine-line,#2a2e39)]">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="h-8 px-3 rounded text-[#b2b5be] hover:bg-[var(--pine-line,#2a2e39)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveScript}
                disabled={savingScript}
                className="h-8 px-4 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white font-semibold flex items-center gap-1.5"
              >
                {savingScript ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {activeTab === "community" ? (
        <div className="flex-1 min-h-0 bg-[var(--pine-inset,#131722)] p-3 overflow-y-auto" data-testid="pine-community-scripts">
          <div className="text-[13px] font-semibold text-[color:var(--pine-strong,#fff)] mb-3">{t("pineEditor.tabCommunity")}</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {[
              { id: "emaRibbon", title: "EMA Ribbon", author_name: "theHiFly team", description: "Multiple exponential moving averages.", code: TEMPLATES.emaRibbon, overlay: true },
              { id: "rsiStrategy", title: "RSI Signal", author_name: "theHiFly team", description: "RSI oscillator with overbought and oversold levels.", code: TEMPLATES.rsiStrategy, overlay: false },
              { id: "simpleSma", title: "Double SMA", author_name: "theHiFly team", description: "Fast and slow simple moving averages.", code: TEMPLATES.simpleSma, overlay: true },
              ...communityScripts.map((s) => ({
                id: s.id,
                title: s.title,
                author_name: s.author_name,
                description: s.description,
                code: s.code,
                overlay: !/\boverlay\s*=\s*false\b/i.test(s.code || ""),
              })),
            ].map((item) => (
              <button type="button" key={item.id} onClick={() => { setCode(item.code); onScriptChange(item.code); setActiveTab("editor"); }} className="text-left p-3 bg-[var(--pine-surface,#1e222d)] hover:bg-[var(--pine-line,#2a2e39)] border border-[color:var(--pine-line,#2a2e39)] rounded-lg">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-[12px] text-[color:var(--pine-text,#d1d4dc)] truncate">{item.title}</div>
                  {item.author_name && <span className="text-[10px] text-[color:var(--pine-quiet,#787b86)] shrink-0 font-medium">{item.author_name}</span>}
                </div>
                <div className="text-[11px] text-[color:var(--pine-quiet,#787b86)] mt-2 line-clamp-2">{item.description}</div>
                <div className="text-[10px] text-[#2962ff] mt-3">{item.overlay ? "Overlay on chart" : "Separate pane"} · Load script</div>
              </button>
            ))}
          </div>
        </div>
      ) : activeTab === "editor" ? (
        <div className="flex-1 flex min-h-0 bg-[var(--pine-inset,#131722)] font-mono text-[12px] leading-5">
          {/* Line Numbers */}
          <div className="w-10 bg-[var(--pine-inset,#191d28)] border-r border-[color:var(--pine-line,#2a2e39)] text-[color:var(--pine-quiet,#4a4e5a)] text-right pr-2 py-2 select-none">
            {Array.from({ length: Math.max(lineCount, 1) }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>

          {/* Code Textarea */}
          <textarea
            ref={codeInputRef}
            value={safeCode}
            onChange={(e) => {
              setCode(e.target.value);
              onScriptChange(e.target.value);
            }}
            data-testid="pine-code-input"
            aria-label={desktopWeb ? t("pineEditor.tabCode") : undefined}
            className="flex-1 bg-[var(--pine-inset,#131722)] text-[color:var(--pine-text,#d1d4dc)] p-2 outline-none resize-none font-mono selection:bg-[#2962ff]/30 border-none"
            spellCheck={false}
            placeholder={t("pineEditor.codePlaceholder")}
          />
        </div>
      ) : activeTab === "console" ? (
        <div className="flex-1 bg-[var(--pine-inset,#131722)] p-3 font-mono text-[11px] overflow-y-auto space-y-1">
          {logs.length === 0 ? (
            <div className="text-[color:var(--pine-quiet,#4a4e5a)] italic">{t("pineEditor.noConsoleLogs")}</div>
          ) : (
            logs.map((log, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-2 ${
                  log.type === "error" ? "text-[#f23645]" : "text-[#26a69a]"
                }`}
              >
                {log.type === "error" ? <AlertCircle size={14} className="shrink-0 mt-0.5" /> : <Check size={14} className="shrink-0 mt-0.5" />}
                <span>{log.text}</span>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="flex-1 bg-[var(--pine-inset,#131722)] p-3 overflow-y-auto space-y-2">
          {savedScripts.length === 0 ? (
            <div className="text-center py-6 text-[color:var(--pine-quiet,#787b86)] text-[12px]">
              {desktopWeb ? t("pineEditor.noMyScripts") : "No saved scripts in your profile."}
              <br />
              <button onClick={handleOpenSaveModal} className="text-[#2962ff] hover:underline mt-2 inline-flex items-center gap-1 font-medium">
                <Plus size={14} /> {desktopWeb ? t("pineEditor.saveCurrentScript") : "Save current script"}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {savedScripts.map((s) => (
                <div
                  key={s.id}
                  onClick={() => handleLoadScript(s)}
                  className="p-3 bg-[var(--pine-surface,#1e222d)] hover:bg-[var(--pine-line,#2a2e39)]/60 border border-[color:var(--pine-line,#2a2e39)] rounded cursor-pointer group flex items-start justify-between gap-2 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[13px] text-[color:var(--pine-text,#d1d4dc)] group-hover:text-[color:var(--pine-strong,#fff)] truncate flex items-center gap-2">
                      <Code size={14} className="text-[#2962ff] shrink-0" />
                      <span className="truncate">{s.title}</span>
                      {s.is_public && (
                        <span className="bg-[#089981]/20 text-[#089981] text-[9px] px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">
                          Community
                        </span>
                      )}
                    </div>
                    {s.author_name && <div className="text-[10px] text-[color:var(--pine-quiet,#787b86)] mt-0.5">par {s.author_name}</div>}
                    {s.description && <div className="text-[11px] text-[color:var(--pine-quiet,#787b86)] truncate mt-0.5">{s.description}</div>}
                    <div className="text-[10px] text-[color:var(--pine-quiet,#50535e)] mt-1">Created on {new Date(s.created_at).toLocaleDateString()}</div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteScript(s.id, e)}
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 text-[color:var(--pine-quiet,#787b86)] hover:text-[#f23645] rounded hover:bg-[var(--pine-inset,#131722)] transition-opacity"
                    title={t("pineEditor.removeFromProfile")}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Status Bar */}
      <div className="h-6 border-t border-[color:var(--pine-line,#2a2e39)] bg-[var(--pine-inset,#191d28)] px-3 flex items-center justify-between text-[10px] text-[color:var(--pine-quiet,#787b86)]">
        <div className="flex items-center gap-2">
          <span>PineScript v6 Transpiler (PineTS)</span>
          <span>•</span>
          <span>{lineCount} lines</span>
        </div>
        <div>
          {status === "success" && <span className="text-[#26a69a]">{t("pineEditor.engineActive")}</span>}
          {status === "error" && <span className="text-[#f23645]">{t("pineEditor.errorInLastRun")}</span>}
          {status === "ready" && <span>{t("pineEditor.waitingExecution")}</span>}
        </div>
      </div>
    </div>
  );
};
