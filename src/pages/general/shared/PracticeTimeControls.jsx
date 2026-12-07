import { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from "@mui/material";
import { isValidPracticeMinutes, maxPracticeMinutes } from "../js/usePracticeTimer.js";

export function PracticeTimeField({ value, onChange, minimum = 1 }) {
  return (
    <TextField
      fullWidth
      type="number"
      label="Thời gian làm bài (phút)"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      error={value !== "" && !isValidPracticeMinutes(value, minimum)}
      helperText={`Từ ${minimum} đến ${maxPracticeMinutes} phút`}
      slotProps={{ htmlInput: { min: minimum, max: maxPracticeMinutes, step: 1, inputMode: "numeric" } }}
      sx={{ mt: 2 }}
    />
  );
}

export function PracticeTimeDialog({ minutes, onExtend, onClose }) {
  const [value, setValue] = useState(String(Math.min(maxPracticeMinutes, minutes + 5)));
  const atLimit = minutes >= maxPracticeMinutes;

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="practice-extend-title">
      <DialogTitle id="practice-extend-title">Chỉnh thời gian</DialogTitle>
      <DialogContent>
        <Typography>
          {atLimit
            ? `Bài đã có đủ ${maxPracticeMinutes} phút.`
            : `Hiện tại bài có ${minutes} phút. Tổng thời gian được tính từ lúc bắt đầu.`}
        </Typography>
        {!atLimit && <PracticeTimeField value={value} onChange={setValue} minimum={minutes + 1} />}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{atLimit ? "Đóng" : "Hủy"}</Button>
        {!atLimit && (
          <Button variant="contained" disabled={!isValidPracticeMinutes(value, minutes + 1)}
            onClick={() => { if (onExtend(value)) onClose(); }}>
            Thêm thời gian
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

