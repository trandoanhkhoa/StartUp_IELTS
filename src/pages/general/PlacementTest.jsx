import { useEffect, useState } from "react";
import { Alert, Box, Button, Chip, Container, FormControlLabel, LinearProgress, Paper, Radio, RadioGroup, Stack, TextField, Typography } from "@mui/material";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import ScheduleOutlined from "@mui/icons-material/ScheduleOutlined";
import { Link } from "react-router-dom";

const sections = [
  {
    title: "Ngữ pháp & Từ vựng",
    questions: [
      ["My sister ___ English every evening.", ["study", "studies", "studying", "is study"], 1],
      ["We have lived here ___ 2021.", ["during", "for", "since", "until"], 2],
      ["If the bus is late, we ___ a taxi.", ["will take", "took", "would have taken", "had taken"], 0],
      ["The report ___ by the research team last week.", ["has written", "wrote", "is writing", "was written"], 3],
      ["Although the solution is costly, it may be more ___ in the long run.", ["benefit", "beneficial", "benefited", "beneficially"], 1],
      ["The results should be interpreted with caution. In this sentence, caution means ___.", ["enthusiasm", "speed", "care", "certainty"], 2],
      ["The survey, ___ findings were published in June, included 600 participants.", ["whose", "which", "who", "whom"], 0],
      ["Had the researchers collected more data, they ___ a stronger conclusion.", ["draw", "will draw", "would have drawn", "have drawn"], 2],
    ],
  },
  {
    title: "Đọc hiểu",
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
  },
  { title: "Viết" },
];

const writingPrompt = "Some people believe public transport should be free for everyone. Others think passengers should pay for the service. Discuss both views and give your own opinion.";
const duration = 30 * 60;
const scoreSection = (questions, answers) => questions.filter((question) => answers[question[0]] === question[2]).length;
const clockLabel = (seconds) => [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");

export default function PlacementTest() {
  const [name, setName] = useState("");
  const [step, setStep] = useState(-1);
  const [answers, setAnswers] = useState({});
  const [essay, setEssay] = useState("");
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

  const grammar = scoreSection(sections[0].questions, answers);
  const reading = scoreSection(sections[1].questions, answers);
  const total = grammar + reading;
  const suggestion = total >= 12 ? "Luyện đề IELTS" : total >= 8 ? "IELTS Cơ bản" : "Tiếng Anh nền tảng";
  const words = essay.trim().split(/\s+/).filter(Boolean).length;
  const section = sections[step];

  function start(event) {
    event.preventDefault();
    if (!name.trim()) return;
    setAnswers({});
    setEssay("");
    setReview(false);
    setRemaining(duration);
    setDeadline(Date.now() + duration * 1000);
    setStep(0);
  }

  function download() {
    const report = [
      "PHIẾU KIỂM TRA ĐẦU VÀO IELTS",
      "Học sinh: " + name.trim(),
      "Ngữ pháp & Từ vựng: " + grammar + "/8",
      "Đọc hiểu: " + reading + "/6",
      "Lộ trình tham khảo: " + suggestion,
      "Giáo viên nhận xét phần Viết và kiểm tra Nghe, Nói trước khi xếp lớp.",
      "",
      "Đề viết: " + writingPrompt,
      "Bài viết (" + words + " từ):",
      essay.trim() || "(Bỏ trống)",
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
                {["30 phút", "14 câu trắc nghiệm", "1 bài viết"].map((label) => <Chip key={label} label={label} sx={{ bgcolor: "#285448", color: "#fff" }} />)}
              </Stack>
            </Paper>
            <Paper component="form" onSubmit={start} elevation={0} sx={{ p: { xs: 3, md: 4 }, borderRadius: 4 }}>
              <Typography component="h2" variant="h5" fontWeight={800}>Chuẩn bị làm bài</Typography>
              <Stack component="ol" gap={1} sx={{ pl: 2.5, my: 2 }}>
                {sections.map(({ title }) => <Typography component="li" key={title}>{title}</Typography>)}
              </Stack>
              <Typography color="text.secondary" sx={{ mb: 2.5 }}>Đồng hồ bắt đầu khi bạn vào bài. Khi hết giờ, hệ thống chấm các câu đã trả lời.</Typography>
              <TextField fullWidth required label="Họ và tên" value={name} onChange={(event) => setName(event.target.value)} slotProps={{ htmlInput: { maxLength: 120, autoComplete: "name" } }} />
              <Button fullWidth type="submit" variant="contained" size="large" disabled={!name.trim()} sx={{ mt: 2 }}>Bắt đầu làm bài</Button>
            </Paper>
          </Box>
        )}
        {active && (
          <Stack gap={2.5}>
            <Typography component="h1" variant="h4" fontWeight={800}>{section.title}</Typography>
            <LinearProgress variant="determinate" value={((step + 1) / sections.length) * 100} aria-label="Tiến độ theo phần" />
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {sections.map(({ title }, index) => <Button key={title} variant={step === index ? "contained" : "outlined"} aria-current={step === index ? "step" : undefined} onClick={() => setStep(index)}>{title}</Button>)}
            </Stack>
            <Box sx={{ display: "grid", alignItems: "start", gap: 2.5, gridTemplateColumns: section.passage ? { xs: "1fr", md: "1fr 1fr" } : "1fr" }}>
              {section.passage && <Paper lang="en" elevation={0} sx={{ p: 3, borderRadius: 3, position: { md: "sticky" }, top: 20 }}>
                <Typography component="h2" variant="h6" fontWeight={800}>Bicycle sharing in Alderford</Typography>
                {section.passage.map((paragraph) => <Typography key={paragraph} sx={{ mt: 2, lineHeight: 1.75 }}>{paragraph}</Typography>)}
              </Paper>}
              <Paper elevation={0} sx={{ p: { xs: 2.5, md: 4 }, borderRadius: 3 }}>
                {section.questions ? section.questions.map(([prompt, options], index) => (
                  <Box component="fieldset" key={prompt} lang="en" sx={{ border: 0, m: 0, p: 0, mb: 3, minWidth: 0 }}>
                    <Typography component="legend" fontWeight={750}>{index + 1}. {prompt}</Typography>
                    <RadioGroup name={"option-" + step + "-" + index} value={answers[prompt] ?? ""} onChange={(event) => setAnswers({ ...answers, [prompt]: Number(event.target.value) })}>
                      {options.map((option, optionIndex) => <FormControlLabel key={option} value={optionIndex} control={<Radio />} label={option} />)}
                    </RadioGroup>
                  </Box>
                )) : (
                  <Stack gap={2}>
                    <Typography lang="en" fontWeight={650}>{writingPrompt}</Typography>
                    <Typography color="text.secondary">Viết bằng tiếng Anh. Mục tiêu khoảng 180–250 từ.</Typography>
                    <TextField multiline minRows={9} label="Bài viết của bạn" value={essay} onChange={(event) => setEssay(event.target.value)} helperText={words + " từ"} />
                  </Stack>
                )}
              </Paper>
            </Box>
            <Stack direction="row" justifyContent="space-between" gap={1}>
              <Button disabled={step === 0} onClick={() => { setStep(step - 1); window.scrollTo(0, 0); }}>Phần trước</Button>
              <Button variant="contained" onClick={() => {
                if (step === sections.length - 1) setReview(true);
                else { setStep(step + 1); window.scrollTo(0, 0); }
              }}>{step === sections.length - 1 ? "Kiểm tra trước khi nộp" : "Phần tiếp theo"}</Button>
            </Stack>
            {review && <Alert severity="info" action={<Button color="inherit" onClick={() => { setStep(sections.length); window.scrollTo(0, 0); }}>Nộp bài</Button>}>
              Đã trả lời {Object.keys(answers).length}/14 câu trắc nghiệm. Bài viết có {words} từ.
            </Alert>}
          </Stack>
        )}
        {step === sections.length && (
          <Paper elevation={0} sx={{ p: { xs: 3, md: 5 }, borderRadius: 4, maxWidth: 760, mx: "auto" }}>
            <Stack gap={2}>
              <Typography component="h1" variant="h4" fontWeight={800}>Kết quả kiểm tra đầu vào</Typography>
              <Typography color="text.secondary">{name.trim()}{remaining === 0 && " · Đã hết giờ"}</Typography>
              <Typography variant="h3" fontWeight={850}>{total}/14</Typography>
              <Typography>Ngữ pháp & Từ vựng {grammar}/8 · Đọc hiểu {reading}/6</Typography>
              <Typography component="h2" variant="h6" fontWeight={800}>Lộ trình tham khảo: {suggestion}</Typography>
              <Alert severity="info">Điểm trên dành cho bài xếp lớp nội bộ. Hãy gửi phiếu cho giáo viên để nhận xét bài viết và kiểm tra thêm Nghe, Nói trước khi xếp lớp.</Alert>
              <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{essay.trim() || "Bài viết bỏ trống."}</Typography>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                <Button variant="contained" onClick={download}>Tải phiếu kết quả</Button>
                <Button onClick={() => setStep(-1)}>Làm bài mới</Button>
              </Stack>
            </Stack>
          </Paper>
        )}
      </Container>
    </Box>
  );
}
