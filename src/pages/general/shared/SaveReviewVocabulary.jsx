import { useEffect, useState } from "react";
import { Alert, Button, Snackbar } from "@mui/material";
import { useAuth } from "@/api/AuthContext.jsx";
import { studentPracticeApi } from "@/api/user_api/studentPracticeApi.js";

export default function SaveReviewVocabulary({ kind, exerciseId, section = 0 }) {
  const { isStudent, isAdmin } = useAuth();
  const enabled = isStudent || isAdmin;
  const [selection, setSelection] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    function collect() {
      const current = window.getSelection();
      const term = current?.toString().replace(/\s+/g, " ").trim();
      if (!current?.rangeCount || current.isCollapsed || !term || term.length > 160 || !/\p{L}/u.test(term)) {
        setSelection(null);
        return;
      }
      const range = current.getRangeAt(0);
      const node = range.commonAncestorContainer;
      const parent = node instanceof Element ? node : node.parentElement;
      if (!parent?.closest("[data-review-vocabulary]")) {
        setSelection(null);
        return;
      }
      const rect = range.getBoundingClientRect();
      setSelection({
        term,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 185)),
        top: Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - 48)),
      });
    }
    function clear() { setSelection(null); }
    document.addEventListener("pointerup", collect);
    document.addEventListener("keyup", collect);
    document.addEventListener("selectionchange", collect);
    window.addEventListener("resize", clear);
    window.addEventListener("scroll", clear, true);
    return () => {
      document.removeEventListener("pointerup", collect);
      document.removeEventListener("keyup", collect);
      document.removeEventListener("selectionchange", collect);
      window.removeEventListener("resize", clear);
      window.removeEventListener("scroll", clear, true);
    };
  }, [enabled]);

  async function save() {
    if (!selection || busy) return;
    setBusy(true);
    try {
      const { data } = await studentPracticeApi.saveWord({ term: selection.term, kind, exerciseId, section });
      setMessage(data.added ? "Đã thêm vào từ vựng." : "Từ này đã có trong danh sách.");
      setSelection(null);
      window.getSelection()?.removeAllRanges();
    } catch {
      setMessage("Chưa lưu được từ vựng. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) return null;
  return (
    <>
      {selection && (
        <Button variant="contained" size="small" disabled={busy} onPointerDown={(event) => event.preventDefault()}
          onClick={save} sx={{ position: "fixed", left: selection.left, top: selection.top, zIndex: 1400 }}>
          Add to Vocabulary
        </Button>
      )}
      <Snackbar open={Boolean(message)} autoHideDuration={4000} onClose={() => setMessage("")}>
        <Alert severity="info" onClose={() => setMessage("")}>{message}</Alert>
      </Snackbar>
    </>
  );
}
