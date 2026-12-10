import { createElement } from "react";
import { Link } from "react-router-dom";
import { Box, Button, Container, Paper, Stack, Typography } from "@mui/material";
import {
  ArrowForwardRounded, BookmarkBorderRounded, ChevronRightRounded,
  GraphicEqRounded, HistoryRounded,
  SchoolOutlined, TimerOutlined,
} from "@mui/icons-material";
import { useAuth } from "@/api/AuthContext.jsx";
import { Mascot } from "@/components/Mascot.jsx";

const practice = [
  {
    title: "Listening", image: "listening", to: "/listening", full: "/listening-full-tests",
    description: "Luyện từng phần và xem lại đáp án sau khi nộp bài.",
    color: "#0369a1", tint: "rgba(14,165,233,0.12)",
  },
  {
    title: "Reading", image: "reading", to: "/reading", full: "/reading-full-tests",
    description: "Chọn bài đọc và luyện trả lời câu hỏi theo từng passage.",
    color: "#047857", tint: "rgba(16,185,129,0.12)",
  },
  {
    title: "Writing", image: "practice", to: "/writing", full: "/writing-full",
    description: "Luyện Task 1 và Task 2, nhận band ước lượng và góp ý theo bốn tiêu chí.",
    color: "#6d28d9", tint: "rgba(139,92,246,0.12)",
  },
  {
    title: "Nghe chép chính tả", icon: GraphicEqRounded, to: "/dictation",
    description: "Nghe từng câu và gõ lại nội dung để luyện bắt âm.",
    color: "#92400e", tint: "rgba(245,158,11,0.14)",
  },
];

const accountLinks = [
  { label: "Lịch sử làm bài", to: "/history", icon: HistoryRounded },
  { label: "Từ vựng", to: "/vocabulary", icon: BookmarkBorderRounded },
  { label: "Lớp của tôi", to: "/my-classes", icon: SchoolOutlined },
];

const brand = (name) => `/pen-ielts/${name}.png`;

const ink = "#0f172a";
const edge = "rgba(15,23,42,0.10)";
const glass = {
  border: `1px solid ${edge}`,
  bgcolor: "rgba(255,255,255,0.82)",
  borderRadius: 5,
  backdropFilter: "blur(12px)",
};
const button = { textTransform: "none", fontWeight: 800, minHeight: 44, borderRadius: 3 };
const tile = {
  width: 44, height: 44, flexShrink: 0, borderRadius: 3,
  display: "grid", placeItems: "center", border: "1px solid rgba(15,23,42,0.06)",
};
const linkSurface = {
  textDecoration: "none",
  color: "inherit",
  transition: "background-color .18s ease, border-color .18s ease",
  "&:hover": { bgcolor: "white", borderColor: "rgba(14,165,233,0.45)" },
  "&:focus-visible": { outline: "2px solid #0369a1", outlineOffset: 3 },
  "@media (hover: hover) and (prefers-reduced-motion: no-preference)": {
    "& .MuiSvgIcon-root:last-child": { transition: "transform .18s ease" },
    "&:hover .MuiSvgIcon-root:last-child": { transform: "translateX(3px)" },
  },
};

export default function Landing() {
  const { profile } = useAuth();
  const workspace = { teacher: "/teacher-dashboard", admin: "/admin-dashboard" }[profile?.role] || "/dashboard";
  const accountLabel = workspace === "/dashboard" ? "Góc học của tôi" : "Vào trang quản lý";

  return (
    <Box sx={{
      minHeight: "100dvh", color: ink, bgcolor: "#f8fafc",
      backgroundImage: "radial-gradient(1200px 500px at 15% 0%, rgba(14,165,233,0.14), transparent 60%), radial-gradient(900px 500px at 85% 10%, rgba(16,185,129,0.10), transparent 60%)",
    }}>
      <Container maxWidth="lg" sx={{ pt: { xs: 2, md: 3 }, pb: { xs: 4, md: 6 } }}>
        <Paper component="header" elevation={0} sx={{ ...glass, p: { xs: 1.25, sm: 1.5 }, px: { sm: 2 } }}>
          <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between">
            <Stack component={Link} to="/" direction="row" gap={1.15} alignItems="center" sx={{ color: ink, textDecoration: "none", minWidth: 0 }}>
              <Box component="img" src={brand("logo-transparent")} alt="Pen IELTS" width={540} height={179}
                sx={{ display: "block", width: { xs: 127, sm: 180 }, maxWidth: "100%", height: "auto", borderRadius: 1 }} />
            </Stack>
            <Button component={Link} variant="outlined" to={profile ? workspace : "/login"} sx={{ ...button, px: { xs: 1.25, sm: 2 } }}>
              {profile ? accountLabel : "Đăng nhập"}
            </Button>
          </Stack>
        </Paper>

        <Stack component="main" spacing={{ xs: 3, md: 4 }} sx={{
          mt: { xs: 2, md: 2.5 },
          animation: "home-enter .25s ease-out",
          "@keyframes home-enter": { from: { opacity: 0, transform: "translateY(6px)" }, to: { opacity: 1, transform: "translateY(0)" } },
          "@media (prefers-reduced-motion: reduce)": { animation: "none" },
        }}>
          <Box component="img" src="/pen-ielts/banner-hd.jpg" alt="Pen IELTS — Easy to pass" width={2170} height={395}
            sx={{ display: "block", width: "100%", height: "auto", borderRadius: 3 }} />
          <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1.55fr) minmax(0, 1fr)" } }}>
            <Paper component="section" elevation={0} sx={{
              ...glass, bgcolor: "rgba(255,255,255,0.75)", position: "relative", overflow: "hidden",
              display: "grid", alignContent: "center", p: { xs: 3, sm: 4, lg: 6 },
            }}>
              <Box aria-hidden sx={{
                position: "absolute", inset: 0, pointerEvents: "none",
                background: "radial-gradient(ellipse at 14% 0%, rgba(14,165,233,0.19), transparent 59%), radial-gradient(ellipse at 96% 100%, rgba(16,185,129,0.14), transparent 58%)",
              }} />
              <Stack gap={2} sx={{ position: "relative" }}>
                <Mascot width={{ xs: 94, sm: 120 }} sx={{ alignSelf: "flex-start" }} />
                <Typography component="h1" fontWeight={950} sx={{
                  fontSize: { xs: "2.15rem", sm: "3rem", lg: "3.55rem" },
                  lineHeight: 1.1, letterSpacing: { xs: "-0.045em", lg: "-0.055em" },
                }}>
                  Luyện IELTS theo từng kỹ năng
                </Typography>
                <Typography color="text.secondary" sx={{ maxWidth: 490, lineHeight: 1.7 }}>
                  Luyện Listening, Reading, Writing và nghe chép chính tả.
                  {profile ? " Xem lại bài đã làm và tiếp tục luyện theo mục tiêu của bạn." : " Đăng nhập để lưu tiến độ, xem lại bài đã làm và vào lớp của bạn."}
                </Typography>
                <Stack direction="row" flexWrap="wrap" useFlexGap gap={1} sx={{ mt: 0.5 }}>
                  <Button component="a" href="#bai-luyen" variant="contained" disableElevation endIcon={<ArrowForwardRounded />}
                    sx={{ ...button, px: 2.25 }}>Chọn bài luyện</Button>
                  <Button component={Link} to="/placement-test" variant="contained" sx={{ ...button, px: 2 }}>Kiểm tra đầu vào</Button>
                  {!profile && <Button component={Link} to="/register" variant="outlined" sx={{ ...button, px: 2 }}>Tạo tài khoản</Button>}
                </Stack>
              </Stack>
            </Paper>

            <Paper component="section" aria-labelledby="full-test-title" elevation={0} sx={{ ...glass, p: { xs: 2.25, sm: 3 } }}>
              <Stack direction="row" gap={1.25} alignItems="center" sx={{ mb: 2 }}>
                <Box sx={{ ...tile, bgcolor: "rgba(16,185,129,0.12)", color: "#047857" }}><TimerOutlined /></Box>
                <Typography component="h2" id="full-test-title" variant="h6" fontWeight={900}>Làm đề đầy đủ</Typography>
              </Stack>
              <Stack gap={1}>
                {practice.filter(({ full }) => full).map(({ title, icon, image, full, tint, color }) => (
                  <Stack key={full} component={Link} to={full} aria-label={`Đề đầy đủ ${title}`}
                    direction="row" alignItems="center" gap={1.25} sx={{
                      ...linkSurface, minHeight: 56, borderRadius: 3, p: 1,
                      border: `1px solid ${edge}`, bgcolor: "rgba(248,250,252,0.78)",
                    }}>
                    <Box sx={{ ...tile, width: 36, height: 36, borderRadius: 2, bgcolor: tint, color, overflow: "hidden" }}>{image ? <Box component="img" src={brand(image)} alt="" sx={{ width: "100%", height: "100%" }} /> : createElement(icon)}</Box>
                    <Typography fontWeight={800}>{title}</Typography>
                    <ChevronRightRounded sx={{ ml: "auto", color: "text.secondary" }} />
                  </Stack>
                ))}
              </Stack>
            </Paper>
          </Box>

          <Box component="section" id="bai-luyen" aria-labelledby="practice-title" sx={{ scrollMarginTop: 20 }}>
            <Typography id="practice-title" component="h2" variant="h5" fontWeight={900} mb={1.5}>Kho bài luyện</Typography>
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: {
              xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))",
            } }}>
              {practice.map(({ title, icon, image, to, description, tint, color }) => (
                <Paper key={to} component={Link} to={to} elevation={0} aria-label={`Luyện ${title}`}
                  sx={{ ...glass, ...linkSurface, display: "block", p: 2.25 }}>
                  <Stack spacing={1.25} height="100%">
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Box sx={{ ...tile, bgcolor: tint, color, overflow: "hidden" }}>{image ? <Box component="img" src={brand(image)} alt="" sx={{ width: "100%", height: "100%" }} /> : createElement(icon)}</Box>
                      <ArrowForwardRounded fontSize="small" sx={{ color }} />
                    </Stack>
                    <Typography component="h3" fontWeight={900}>{title}</Typography>
                    <Typography variant="body2" color="text.secondary">{description}</Typography>
                  </Stack>
                </Paper>
              ))}
            </Box>
          </Box>

          {profile?.role !== "teacher" && (
            <Paper component="section" elevation={0} aria-labelledby="workspace-title" sx={{ ...glass, p: { xs: 2.25, sm: 3 } }}>
              <Typography id="workspace-title" component="h2" variant="h6" fontWeight={900} mb={1.5}>Góc học viên</Typography>
              <Stack direction={{ xs: "column", sm: "row" }} gap={1.25}>
                {accountLinks.map(({ label, to, icon }) => (
                  <Button key={to} component={Link} to={to} variant="outlined" startIcon={createElement(icon)}
                    sx={{ ...button, justifyContent: "flex-start", borderColor: edge, bgcolor: "rgba(248,250,252,0.75)", flex: 1, px: 2 }}>
                    {label}
                  </Button>
                ))}
              </Stack>
            </Paper>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
