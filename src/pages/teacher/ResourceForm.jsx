import { useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from "@mui/material";
import { classWorkApi } from "@/api/classWorkApi.js";
import { classroomError } from "@/api/classroomApi.js";

export default function ResourceForm({ classId, item, onClose, onSaved }) {
  const [form, setForm] = useState({ title: item?.title || "", category: item?.category || "", description: item?.description || "" });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const change = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function save(event) {
    event.preventDefault();
    if (busy || (!item && !file)) return;
    if (file?.size > 10 * 1024 * 1024) {
      setError("Tệp vượt quá 10 MB.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (item) {
        await classWorkApi.updateResource(classId, item.id, form);
      } else {
        const data = new FormData();
        Object.entries(form).forEach(([key, value]) => data.append(key, value));
        data.append("file", file);
        await classWorkApi.upload(classId, data);
      }
      onSaved();
    } catch (requestError) {
      setError(classroomError(requestError, "Chưa lưu được tài liệu."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <form onSubmit={save}>
        <DialogTitle>{item ? "Sửa tài liệu" : "Tải tài liệu lên"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField required label="Tên tài liệu" value={form.title} onChange={change("title")} inputProps={{ maxLength: 160 }} />
            <TextField required label="Danh mục" value={form.category} onChange={change("category")} inputProps={{ maxLength: 80 }} />
            <TextField multiline minRows={2} label="Mô tả" value={form.description} onChange={change("description")} inputProps={{ maxLength: 2000 }} />
            {!item && <TextField required type="file" label="Tệp PDF, DOCX hoặc PPTX"
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { accept: ".pdf,.docx,.pptx" } }}
              onChange={(event) => setFile(event.target.files?.[0] || null)} helperText="Tối đa 10 MB" />}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>Hủy</Button>
          <Button variant="contained" type="submit" disabled={busy || (!item && !file)}>Lưu tài liệu</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
