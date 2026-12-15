import api from "@/api/axiosClient";
import { useEffect, useState } from "react";
import { Alert, Box, Button, Chip, Container, FormControlLabel, LinearProgress, Paper, Radio, RadioGroup, Stack, TextField, Typography } from "@mui/material";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import ScheduleOutlined from "@mui/icons-material/ScheduleOutlined";
import { Link } from "react-router-dom";
import { createSections, scorePlacement, writingCriteria, writingTasks } from "./placementContent";

const sections = createSections({
    title: "Bicycle sharing in Alderford",
    passage: [
      "When the town of Alderford introduced a bicycle-sharing scheme, planners expected commuters to be its main users. The first six months told a different story. Most journeys took place at weekends, and stations near the river were busier than those near the railway station. Interviews suggested that many residents saw the bicycles as a way to explore the town, while commuters worried that they might not find a bicycle when they needed one.",
      "In response, the town began moving bicycles to transport hubs before the morning rush. It also added a feature showing how many bicycles were available at each station. Weekday journeys rose in the following months. However, the changes took effect just as the weather improved and a new cycle lane opened. The researchers therefore warned against attributing the increase to any single change.",
      "The evaluation also highlighted a limitation in the data. The scheme counted every trip, but it did not record how riders would otherwise have travelled. A trip that replaces a car journey has a different effect on traffic from one that replaces walking. The council now plans to ask a sample of riders about their previous travel habits before deciding whether the scheme should expand.",
    ],
    questions: [
      ["Who did planners originally expect to use the scheme most?", ["Visitors", "Commuters", "Schoolchildren", "Weekend cyclists"], 1],
      ["What discouraged some commuters?", ["A lack of cycle lanes by the river", "The cost of a journey", "Uncertainty about bicycle availability", "The location of weekend events"], 2],
      ["What did the new feature tell riders?", ["How many bicycles were at each station", "How busy the roads were", "How much rain to expect", "Which route was shortest"], 0],
      ["Why were the researchers cautious about the rise in weekday journeys?", ["The total was never measured.", "Weekend journeys had stopped.", "The stations were closed in the mornings.", "Several changes coincided with the rise."], 3],
      ["Which information was missing from the trip totals?", ["The number of stations", "How riders would have travelled otherwise", "The time of each rush hour", "The location of the new cycle lane"], 1],
      ["What is the main purpose of the final paragraph?", ["To announce that the scheme will expand", "To explain how the bicycles are maintained", "To show why the council needs more information", "To compare the cost of two transport systems"], 2],
    ],
});
const duration = 70 * 60;
const questionCount = sections.flatMap(({ groups = [] }) => groups.flatMap(({ questions }) => questions)).length;
const wordCount = (value = "") => value.trim().split(/\s+/).filter(Boolean).length;
const clockLabel = (seconds) => [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");

function SaveResult({ name, phone, email, scores, suggestion, essays }) {
  const [submission] = useState(() => ({
    id: Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0"))
      .join("").replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5"),
    name: name.trim(), phone, email: email.trim(), scores, suggestion, essays,
  }));
  const [status, setStatus] = useState("saving");
  useEffect(() => {
    if (status !== "saving") return;
    let active = true;
    api.post("/placement-tests", submission).then(
      () => active && setStatus("saved"),
      () => active && setStatus("failed"),
    );
    return () => { active = false; };
  }, [submission, status]);

  if (status === "saved") return <Alert severity="success">Đã lưu kết quả cho giáo viên và quản trị viên.</Alert>;
  if (status === "failed") return (
    <Alert severity="error" action={<Button onClick={() => setStatus("saving")}>Thử lại</Button>}>
      Chưa xác nhận được kết quả đã lưu. Hãy thử lại hoặc tải phiếu trước khi rời trang.
    </Alert>
  );
  return <Alert severity="info">Đang lưu kết quả…</Alert>;
}

export default function PlacementTest() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const normalizedPhone = phone.replace(/[\s().-]/g, "");
  const validPhone = /^\+?[0-9]{8,15}$/.test(normalizedPhone);
  const [step, setStep] = useState(-1);
  const [answers, setAnswers] = useState({});
  const [essays, setEssays] = useState({});
  const [unavailableAudio, setUnavailableAudio] = useState([]);

  const [deadline, setDeadline] = useState(0);
  const [remaining, setRemaining] = useState(duration);
  const [review, setReview] = useState(false);
  const active = step >= 0 && step < sections.length;

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) setStep(sections.length);
    }, 250);
    return () => window.clearInterval(timer);
  }, [active, deadline]);

  const { scores, suggestion } = scorePlacement(sections, answers, unavailableAudio);
  const total = scores.reduce((sum, score) => sum + (score.available ? score.correct : 0), 0);
  const scoredQuestions = scores.reduce((sum, score) => sum + (score.available ? score.total : 0), 0);
  const section = sections[step];

  function navigate(nextStep) {
    setReview(false);
    setStep(nextStep);
    window.scrollTo(0, 0);
  }

  function start(event) {
    event.preventDefault();
    if (!name.trim() || !validPhone || !email.trim()) return;
    setAnswers({});
    setEssays({});
    setUnavailableAudio([]);
    setReview(false);
    setRemaining(duration);
    setDeadline(Date.now() + duration * 1000);
    setStep(0);
  }

  function download() {
    const report = [
      "PHIẾU KIỂM TRA ĐẦU VÀO IELTS",
      "Học sinh: " + name.trim(),
      ...scores.map(({ title, correct, total, available }) => title + " — " + (available ? correct + "/" + total : "Cần kiểm tra lại âm thanh")),
      "Lộ trình tham khảo — " + suggestion,
      "Giáo viên nhận xét phần Viết theo các tiêu chí dưới đây trước khi xếp lớp.",
      ...writingCriteria,
      ...writingTasks.flatMap(({ id, title, prompt, data, minimum }) => [
        "",
        title,
        prompt,
        ...(data ? ["Mode | 2015 | 2025", ...data.map(([mode, before, after]) => `${mode} | ${before}% | ${after}%`)] : []),
        `Bài viết (${wordCount(essays[id])}/${minimum} từ)`,
        essays[id]?.trim() || "(Bỏ trống)",
      ]),
    ].join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", report], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "ket-qua-dau-vao-ielts.txt";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "#eef3f1", color: "#17332d", pb: 8 }}>
      <Box component="header" sx={{ bgcolor: "#102e28", color: "#fff" }}>
        <Container maxWidth="lg">
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ minHeight: 68 }}>
            <Stack component={Link} to="/" direction="row" gap={1.25} alignItems="center" sx={{ color: "inherit", textDecoration: "none", fontWeight: 800 }}>
              <SchoolOutlined /> StartUp IELTS
            </Stack>
            {active && <Chip icon={<ScheduleOutlined />} label={clockLabel(remaining)} sx={{ bgcolor: remaining <= 60 ? "#a33b26" : "#265448", color: "#fff", "& .MuiChip-icon": { color: "inherit" }, fontVariantNumeric: "tabular-nums" }} />}
          </Stack>
        </Container>
      </Box>
      <Container component="main" maxWidth="lg" sx={{ pt: { xs: 3, md: 6 } }}>
        {step === -1 && (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.35fr 1fr" }, gap: 2.5 }}>
            <Paper elevation={0} sx={{ p: { xs: 3, md: 6 }, borderRadius: 4, bgcolor: "#173e34", color: "#fff" }}>
              <Typography sx={{ color: "#b7eacb", fontWeight: 700 }}>XẾP LỚP IELTS</Typography>
              <Typography component="h1" sx={{ fontSize: { xs: "2.6rem", md: "4.4rem" }, lineHeight: 1.04, letterSpacing: "-0.045em", fontWeight: 850, my: 2.5 }}>Kiểm tra đầu vào IELTS</Typography>
              <Typography sx={{ color: "#dcebe5", maxWidth: 440 }}>Đánh giá nền tảng tiếng Anh và tìm lộ trình học phù hợp với bạn.</Typography>
              <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 4 }}>
                {[duration / 60 + " phút", questionCount + " câu trắc nghiệm", writingTasks.length + " bài viết"].map((label) => <Chip key={label} label={label} sx={{ bgcolor: "#285448", color: "#fff" }} />)}
              </Stack>
            </Paper>
            <Paper component="form" onSubmit={start} elevation={0} sx={{ p: { xs: 3, md: 4 }, borderRadius: 4 }}>
              <Typography component="h2" variant="h5" fontWeight={800}>Chuẩn bị làm bài</Typography>
              <Stack component="ol" gap={1} sx={{ pl: 2.5, my: 2 }}>
                {sections.map(({ title }) => <Typography component="li" key={title}>{title}</Typography>)}
              </Stack>
              <Typography color="text.secondary" sx={{ mb: 2.5 }}>Chuẩn bị tai nghe và bật âm thanh. Đồng hồ bắt đầu khi bạn vào bài. Khi hết giờ, hệ thống tự nộp bài.</Typography>
              <TextField fullWidth required label="Họ và tên" value={name} onChange={(event) => setName(event.target.value)} slotProps={{ htmlInput: { maxLength: 120, autoComplete: "name" } }} />
              <TextField
                fullWidth required type="tel" label="Số điện thoại" autoComplete="tel"
                value={phone} onChange={event => setPhone(event.target.value)}
                error={!!phone && !validPhone}
                helperText={phone && !validPhone ? "Nhập từ 8 đến 15 chữ số, có thể bắt đầu bằng +." : ""}
                slotProps={{ htmlInput: { maxLength: 32 } }} sx={{ mt: 2 }}
              />
              <TextField
                fullWidth required type="email" label="Email" autoComplete="email"
                value={email} onChange={event => setEmail(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 254 } }} sx={{ mt: 2 }}
              />
              <Typography variant="body2" color="text.secondary" mt={1}>Sau khi hoàn thành, họ tên, số điện thoại, email, điểm và bài viết sẽ được lưu để giáo viên và quản trị viên xem.</Typography>
              <Button fullWidth type="submit" variant="contained" size="large" disabled={!name.trim() || !validPhone || !email.trim()} sx={{ mt: 2 }}>Bắt đầu làm bài</Button>
            </Paper>
          </Box>
        )}
        {active && (
          <Stack gap={2.5}>
            <Typography component="h1" variant="h4" fontWeight={800}>{section.title}</Typography>
            <LinearProgress variant="determinate" value={((step + 1) / sections.length) * 100} aria-label="Tiến độ theo phần" />
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {sections.map(({ title }, index) => <Button key={title} variant={step === index ? "contained" : "outlined"} aria-current={step === index ? "step" : undefined} onClick={() => { if (step !== index) navigate(index); }}>{title}</Button>)}
            </Stack>
            {section.groups?.map((group, groupIndex) => {
              const offset = section.groups.slice(0, groupIndex).reduce((sum, previous) => sum + previous.questions.length, 0);

              return (
                <Paper component="section" key={group.title} elevation={0} sx={{ p: { xs: 2.5, md: 4 }, borderRadius: 3 }}>
                  <Typography component="h2" variant="h6" fontWeight={800} lang="en">{group.title}</Typography>
                  {group.audio && (
                    <Stack gap={1} alignItems="flex-start" sx={{ my: 2 }}>
                      <Box
                        component="audio"
                        aria-label={group.title}
                        controls
                        preload="none"
                        src={import.meta.env.BASE_URL + "placement/" + group.audio}
                        onError={() => setUnavailableAudio((current) => current.includes(group.title) ? current : [...current, group.title])}
                        onEnded={() => setUnavailableAudio((current) => current.filter((title) => title !== group.title))}
                        sx={{ width: "100%", maxWidth: 400 }}
                      />
                      {unavailableAudio.includes(group.title) && <Alert severity="warning">Hãy thử phát lại đoạn nghe. Nếu vẫn gặp lỗi, kết quả sẽ ghi nhận cần kiểm tra lại phần Nghe.</Alert>}
                      <Button size="small" disabled={unavailableAudio.includes(group.title)} onClick={() => {
                        setUnavailableAudio((current) => [...current, group.title]);
                      }}>{unavailableAudio.includes(group.title) ? "Đã báo lỗi âm thanh" : "Tôi không nghe được âm thanh"}</Button>
                    </Stack>
                  )}
                  <Box sx={{ display: "grid", alignItems: "start", gap: 3, mt: 2, gridTemplateColumns: group.passage ? { xs: "1fr", md: "1fr 1fr" } : "1fr" }}>
                    {group.passage && <Box lang="en" sx={{ position: { md: "sticky" }, top: 20 }}>
                      {group.passage.map((paragraph) => <Typography key={paragraph} sx={{ mb: 2, lineHeight: 1.75 }}>{paragraph}</Typography>)}
                    </Box>}
                    <Box>
                      {group.questions.map(([prompt, options], index) => (
                        <Box component="fieldset" key={prompt} lang="en" sx={{ border: 0, m: 0, p: 0, mb: 2, minWidth: 0 }}>
                          <Typography component="legend" fontWeight={750}>{offset + index + 1}. {prompt}</Typography>
                          <RadioGroup name={`option-${step}-${offset + index}`} value={answers[prompt] ?? ""} onChange={(event) => {
                            const value = Number(event.target.value);
                            setAnswers((current) => ({ ...current, [prompt]: value }));
                          }}>
                            {options.map((option, optionIndex) => <FormControlLabel key={option} value={optionIndex} control={<Radio />} label={option} />)}
                          </RadioGroup>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                </Paper>
              );
            })}
            {!section.groups && writingTasks.map(({ id, title, prompt, minimum, data }) => (
              <Paper component="section" key={id} elevation={0} sx={{ p: { xs: 2.5, md: 4 }, borderRadius: 3 }}>
                <Stack gap={2}>
                  <Typography component="h2" variant="h6" fontWeight={800}>{title}</Typography>
                  <Typography lang="en">{prompt}</Typography>
                  {data && (
                    <Box component="table" lang="en" sx={{ textAlign: "left", "& td, & th": { py: 0.5, pr: 1 } }}>
                      <thead><tr><th scope="col">Mode</th><th scope="col">2015</th><th scope="col">2025</th></tr></thead>
                      <tbody>{data.map(([mode, before, after]) => <tr key={mode}><th scope="row">{mode}</th><td>{before}%</td><td>{after}%</td></tr>)}</tbody>
                    </Box>
                  )}
                  <TextField multiline minRows={7} label={`Bài viết ${title}`} value={essays[id] ?? ""} onChange={(event) => {
                    const value = event.target.value;
                    setEssays((current) => ({ ...current, [id]: value }));
                  }} helperText={`${wordCount(essays[id])} từ · Mục tiêu tối thiểu ${minimum} từ tiếng Anh`} />
                </Stack>
              </Paper>
            ))}
            <Stack direction="row" justifyContent="space-between" gap={1}>
              <Button disabled={step === 0} onClick={() => navigate(step - 1)}>Phần trước</Button>
              <Button variant="contained" onClick={() => {
                if (step === sections.length - 1) setReview(true);
                else navigate(step + 1);
              }}>{step === sections.length - 1 ? "Kiểm tra trước khi nộp" : "Phần tiếp theo"}</Button>
            </Stack>
            {review && <Alert severity="info" action={<Button color="inherit" onClick={() => navigate(sections.length)}>Nộp bài</Button>}>
              Đã trả lời {Object.keys(answers).length}/{questionCount} câu trắc nghiệm. {writingTasks.map(({ id }, index) => `Task ${index + 1} có ${wordCount(essays[id])} từ.`).join(" ")}
            </Alert>}
          </Stack>
        )}
        {step === sections.length && (
          <Paper elevation={0} sx={{ p: { xs: 3, md: 5 }, borderRadius: 4, maxWidth: 760, mx: "auto" }}>
            <Stack gap={2}>
              <Typography component="h1" variant="h4" fontWeight={800}>Kết quả kiểm tra đầu vào</Typography>
              <Typography color="text.secondary">{name.trim()}{remaining === 0 && " · Đã hết giờ"}</Typography>
              <SaveResult name={name} phone={normalizedPhone} email={email} scores={scores} suggestion={suggestion} essays={essays} />
              <Typography variant="h3" fontWeight={850}>{total}/{scoredQuestions}</Typography>
              <Stack component="ul" gap={0.5} sx={{ m: 0, pl: 2.5 }}>
                {scores.map(({ title, correct, total, available }) => (
                  <Typography component="li" key={title}>{title} · {available ? `${correct}/${total}` : "Cần kiểm tra lại âm thanh"}</Typography>
                ))}
              </Stack>
              <Typography component="h2" variant="h6" fontWeight={800}>Lộ trình tham khảo · {suggestion}</Typography>
              <Alert severity="info">Kết quả phục vụ xếp lớp nội bộ. Giáo viên xem hai bài viết theo các tiêu chí bên dưới trước khi xếp lớp.</Alert>
              <Typography>{writingCriteria.join(" · ")}</Typography>
              {writingTasks.map(({ id, title }) => (
                <Box key={id}>
                  <Typography component="h3" fontWeight={750}>{title} · {wordCount(essays[id])} từ</Typography>
                  <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{essays[id]?.trim() || "Bài viết bỏ trống."}</Typography>
                </Box>
              ))}
              <Stack direction="row" flexWrap="wrap" gap={1}>
                <Button variant="contained" onClick={download}>Tải phiếu kết quả</Button>
                <Button onClick={() => { setName(""); setPhone(""); setEmail(""); setStep(-1); }}>Làm bài mới</Button>
              </Stack>
            </Stack>
          </Paper>
        )}
      </Container>
    </Box>
  );
}
