import { useEffect, useState } from "react";
import { Alert, Box, Button, Dialog, DialogContent, DialogTitle, IconButton, LinearProgress, Stack, Typography } from "@mui/material";
import CloseRounded from "@mui/icons-material/CloseRounded";
import VolumeUpRounded from "@mui/icons-material/VolumeUpRounded";
import api from "@/api/axiosClient.jsx";
import { useAuth } from "@/api/AuthContext.jsx";
import { studentPracticeApi } from "@/api/user_api/studentPracticeApi.js";

export default function VocabularyLookup({ query, exerciseId, section, onClose }) {
  const { isStudent, isAdmin } = useAuth();
  const [entry, setEntry] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const tooLong = query.term.length > 3000;
  const word = entry?.keyword || query.term;

  useEffect(() => {
    if (tooLong) return;
    const controller = new AbortController();
    api.post("/vocabulary/lookup", query, { signal: controller.signal, timeout: 35000 })
      .then(({ data }) => {
        if (!data?.meaning) throw new Error();
        if (!controller.signal.aborted) setEntry(data);
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        setError(({ 401: "Hãy đăng nhập để tra từ.", 429: "Có quá nhiều yêu cầu. Vui lòng thử lại sau.",
          503: "Máy chủ chưa cấu hình dịch vụ tra từ." })[e.response?.status] || "Chưa tra được từ. Vui lòng thử lại.");
      });
    return () => controller.abort();
  }, [query, retry, tooLong]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function speak() {
    window.speechSynthesis.cancel();
    const audio = new SpeechSynthesisUtterance(word);
    audio.lang = "en-GB";
    audio.onerror = () => setNotice("Không thể phát âm trên thiết bị này.");
    window.speechSynthesis.speak(audio);
  }

  async function save() {
    setBusy(true);
    try {
      const { data } = await studentPracticeApi.saveWord({ term: word, kind: "reading", exerciseId, section });
      setNotice(data.added ? "Đã lưu từ vựng." : "Từ này đã có trong sổ.");
    } catch {
      setNotice("Chưa lưu được từ vựng. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="lookup-title"
      slotProps={{ paper: { sx: { borderRadius: 3, m: 1.5, width: "100%", overflowWrap: "anywhere" } } }}>
      <DialogTitle id="lookup-title" sx={{ display: "flex", alignItems: "center", gap: 1, py: 1.5 }}>
        {window.speechSynthesis && word.length <= 160 && (
          <IconButton aria-label="Nghe phát âm" onClick={speak} color="primary"><VolumeUpRounded /></IconButton>
        )}
        <Box component="span" sx={{ flex: 1, fontWeight: 750, maxHeight: "15vh", overflow: "auto" }}>
          {word.length <= 160 ? word : "Tra từ vựng"}
          {entry && <Typography component="span" sx={{ ml: 1, color: "text.secondary" }}>{entry.ipa} · {entry.partOfSpeech}</Typography>}
        </Box>
        <IconButton aria-label="Đóng" onClick={onClose}><CloseRounded /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          {tooLong ? <Alert severity="info">Hãy chọn tối đa 3.000 ký tự mỗi lần tra.</Alert>
            : error ? <Alert severity="warning" action={<Button onClick={() => { setError(""); setRetry(retry + 1); }}>Thử lại</Button>}>{error}</Alert>
            : !entry ? <><LinearProgress /><Typography>Đang tra từ vựng…</Typography></> : (
              <>
                <Typography color="success.dark" fontWeight={700}>{entry.meaning}</Typography>
                {entry.related && <Typography><b>Từ và cấu trúc liên quan</b> · {entry.related}</Typography>}
                <Typography>{entry.explanation}</Typography>
                <Box sx={{ bgcolor: "action.hover", p: 1.5, borderRadius: 2 }}>
                  <b>Ví dụ</b>
                  <Typography>{entry.example}</Typography>
                  <Typography color="text.secondary">{entry.exampleVi}</Typography>
                </Box>
                <b>{query.context ? "Dịch câu trong bài" : "Bản dịch"}</b>
                <Typography fontStyle="italic">{query.context || query.term}</Typography>
                <Typography color="primary.dark">{entry.translation}</Typography>
                <Typography variant="caption" color="text.secondary">Nội dung do AI tạo, có thể có sai sót.</Typography>
              </>
            )}
          {notice && <Typography role="status">{notice}</Typography>}
          <Stack direction="row" spacing={1}>
            {(isStudent || isAdmin) && word.length <= 160 && <Button variant="outlined" color="success" disabled={busy} onClick={save}>+ Lưu từ vựng</Button>}
            <Button onClick={async () => {
              try {
                await navigator.clipboard.writeText(entry ? [word, entry.ipa, entry.meaning, entry.example, entry.exampleVi, entry.translation].join("\n") : query.term);
                setNotice("Đã sao chép.");
              } catch { setNotice("Không thể sao chép."); }
            }}>Sao chép</Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
