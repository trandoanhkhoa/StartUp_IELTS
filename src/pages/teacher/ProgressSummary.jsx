import { LinearProgress, Stack, Typography } from "@mui/material";

export default function ProgressSummary({ label, done, total, unit }) {
  const percent = total ? Math.floor((done / total) * 100) : 0;

  return (
    <Stack spacing={1} sx={{ flex: 1, bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 3, p: 2 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography fontWeight={700}>{label}</Typography>
        <Typography fontWeight={750} color="#0369a1">{percent}%</Typography>
      </Stack>
      <LinearProgress variant="determinate" value={percent} aria-label={label}
        sx={{ height: 7, borderRadius: 4, "& .MuiLinearProgress-bar": { bgcolor: "#0369a1" } }} />
      <Typography variant="body2" color="text.secondary">{done}/{total} {unit} hoàn thành</Typography>
    </Stack>
  );
}
