import { useCallback, useState } from "react";
import {
  Alert, Autocomplete, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControl, FormControlLabel, MenuItem, Radio, RadioGroup, Stack, TextField,
} from "@mui/material";
import { classWorkApi } from "@/api/classWorkApi.js";
import { classroomApi, classroomError } from "@/api/classroomApi.js";
import { kinds, loadExercises } from "./exerciseCatalog.js";
import { useClassroomData } from "./classroomData.js";

export default function AssignmentForm({ classId, onClose, onSaved }) {
  const [kind, setKind] = useState("reading");
  const [exercise, setExercise] = useState(null);
  const [allStudents, setAllStudents] = useState(true);
  const [selected, setSelected] = useState([]);
  const [details, setDetails] = useState({ title: "", description: "", deadline: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback((signal) => loadExercises(kind, signal), [kind]);
  const loadRoster = useCallback((signal) => classroomApi.roster(classId, signal), [classId]);
  const exercises = useClassroomData(load, kind);
  const roster = useClassroomData(loadRoster, classId);

  async function save(event) {
    event.preventDefault();
    if (busy || !exercise || !details.deadline || (!allStudents && !selected.length)) return;
    setError("");
    setBusy(true);
    try {
      await classWorkApi.assign(classId, {
        ...details,
        deadline: new Date(details.deadline).toISOString(),
        kind,
        exerciseId: exercise.id,
        section: exercise.section,
        allStudents,
        studentIds: selected.map((item) => item.id),
      });
      onSaved();
    } catch (requestError) {
      setError(classroomError(requestError, "Chưa giao được bài. Hãy kiểm tra đề, học sinh và hạn nộp."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <form onSubmit={save}>
        <DialogTitle>Giao bài tập</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {(roster.error || exercises.error) && <Alert severity="error">Không tải được danh sách đề hoặc học sinh.</Alert>}
            {!roster.loading && !roster.error && !roster.data.length && <Alert severity="info">Hãy thêm học sinh vào lớp trước khi giao bài.</Alert>}
            <TextField select label="Loại bài" value={kind} onChange={(event) => {
              setKind(event.target.value);
              setExercise(null);
            }}>
              {Object.entries(kinds).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </TextField>
            <Autocomplete options={exercises.data} loading={exercises.loading} value={exercise}
              getOptionKey={(item) => `${item.id}:${item.section}`} getOptionLabel={(item) => item.label}
              isOptionEqualToValue={(first, second) => first.id === second.id && first.section === second.section}
              onChange={(_, value) => setExercise(value)}
              renderInput={(params) => <TextField {...params} label="Chọn đề IELTS" />} />
            <FormControl>
              <RadioGroup row aria-label="Người nhận" value={allStudents ? "all" : "selected"}
                onChange={(_, value) => setAllStudents(value === "all")}>
                <FormControlLabel value="all" control={<Radio />} label="Toàn bộ lớp" />
                <FormControlLabel value="selected" control={<Radio />} label="Chọn học sinh" />
              </RadioGroup>
            </FormControl>
            {!allStudents && <Autocomplete multiple options={roster.data} value={selected}
              getOptionLabel={(item) => `${item.name} (${item.email})`} getOptionKey={(item) => item.id}
              isOptionEqualToValue={(first, second) => first.id === second.id}
              onChange={(_, items) => setSelected(items)}
              renderInput={(params) => <TextField {...params} label="Học sinh nhận bài" />} />}
            <TextField label="Tên bài giao (không bắt buộc)" value={details.title} inputProps={{ maxLength: 200 }}
              onChange={(event) => setDetails({ ...details, title: event.target.value })} />
            <TextField multiline minRows={2} label="Mô tả" value={details.description} inputProps={{ maxLength: 2000 }}
              onChange={(event) => setDetails({ ...details, description: event.target.value })} />
            <TextField required type="datetime-local" label="Hạn nộp (giờ trên thiết bị)" value={details.deadline}
              slotProps={{ inputLabel: { shrink: true } }}
              onChange={(event) => setDetails({ ...details, deadline: event.target.value })} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="submit" variant="contained" disabled={busy || !exercise || !roster.data.length || (!allStudents && !selected.length)}>Giao bài</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
