import { useAuth } from "@/api/AuthContext.jsx";
import { useSavedVocabulary } from "./SavedVocabulary.jsx";
import { practiceReviewPath } from "@/api/user_api/studentPracticeApi.js";
import { Link } from "react-router-dom";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Container,
  Typography,
  Stack,
  Card,
  CardContent,
  Chip,
  Button,
  IconButton,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Fade,
  Tooltip,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Switch,
  FormControlLabel,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Badge,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  Paper,
  Avatar,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import LibraryBooksRoundedIcon from "@mui/icons-material/LibraryBooksRounded";
import TopicRoundedIcon from "@mui/icons-material/TopicRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import HelpRoundedIcon from "@mui/icons-material/HelpRounded";

const SAVED_TOPIC_ID = "saved-review";
const PRIMARY = "#0EA5E9";

// status colors
const STATUS_META = {
  known: {
    label: "Đã biết",
    color: "success",
    icon: <VisibilityRoundedIcon fontSize="small" />,
  },
  mastered: {
    label: "Đã thuộc",
    color: "primary",
    icon: <CheckCircleRoundedIcon fontSize="small" />,
  },
  unknown: {
    label: "Chưa thuộc",
    color: "warning",
    icon: <HelpRoundedIcon fontSize="small" />,
  },
};

const mockTopics = [
  {
    id: "t1",
    name: "Education",
    description: "Từ vựng về trường học, học thuật",
    words: [
      {
        id: "w1",
        word: "curriculum",
        ipa: "/kəˈrɪkjələm/",
        meaning: "chương trình học",
        example: "The school updated its curriculum.",
        status: "known",
      },
      {
        id: "w2",
        word: "scholarship",
        ipa: "/ˈskɑːlərʃɪp/",
        meaning: "học bổng",
        example: "She won a scholarship.",
        status: "mastered",
      },
      {
        id: "w3",
        word: "tuition",
        ipa: "/tjuˈɪʃən/",
        meaning: "học phí",
        example: "Tuition fees are increasing.",
        status: "unknown",
      },
    ],
  },
  {
    id: "t2",
    name: "Technology",
    description: "AI, phần mềm, công nghệ",
    words: [
      {
        id: "w4",
        word: "scalable",
        ipa: "/ˈskeɪləbl/",
        meaning: "có thể mở rộng",
        example: "We need a scalable system.",
        status: "known",
      },
      {
        id: "w5",
        word: "latency",
        ipa: "/ˈleɪtənsi/",
        meaning: "độ trễ",
        example: "Lower latency improves UX.",
        status: "unknown",
      },
      {
        id: "w6",
        word: "deploy",
        ipa: "/dɪˈplɔɪ/",
        meaning: "triển khai",
        example: "Deploy the app to production.",
        status: "mastered",
      },
    ],
  },
];

function StatCard({ icon, label, value, chip }) {
  return (
    <Card
      elevation={0}
      sx={{
        borderRadius: 3,
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "rgba(255,255,255,0.8)",
        backdropFilter: "blur(10px)",
      }}
    >
      <CardContent sx={{ p: 2.25 }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={2}
        >
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Avatar
              sx={{
                width: 40,
                height: 40,
                bgcolor: "rgba(14,165,233,0.12)",
                color: PRIMARY,
              }}
            >
              {icon}
            </Avatar>
            <Box>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {label}
              </Typography>
              <Typography
                variant="h5"
                sx={{ fontWeight: 800, letterSpacing: -0.3 }}
              >
                {value}
              </Typography>
            </Box>
          </Stack>
          {chip}
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function VocabularyPage() {
  const { profile } = useAuth();
  return profile?.id == null ? null : <AccountVocabulary key={profile.id} userId={profile.id} />;
}

function AccountVocabulary({ userId }) {
  const topicsKey = `voc_topics:${userId}`;
  const settingsKey = `voc_settings:${userId}`;
  const [topics, setTopics] = useState(() => {
    const saved = localStorage.getItem(topicsKey);
    return saved ? JSON.parse(saved) : mockTopics;
  });

  const assignmentKey = "voc_topic_assignments:" + userId;
  const [assignments, setAssignments] = useState(() => JSON.parse(localStorage.getItem(assignmentKey) || "{}"));
  const saved = useSavedVocabulary();
  const savedWords = (saved.words ?? []).map((word) => ({
    ...word,
    word: word.term,
    status: word.mastered ? "mastered" : "unknown",
  }));
  const topicIds = new Set(topics.map((topic) => topic.id));
  const savedTopic = {
    id: SAVED_TOPIC_ID,
    name: "Từ đã lưu",
    description: "Từ vựng lưu khi xem lại bài Reading và Listening",
    words: savedWords.filter((word) => !topicIds.has(assignments[word.id])),
  };
  const collections = [savedTopic, ...topics.map((topic) => ({
    ...topic,
    words: [...topic.words, ...savedWords.filter((word) => assignments[word.id] === topic.id)],
  }))];
  const [activeTopicId, setActiveTopicId] = useState(SAVED_TOPIC_ID);
  const activeTopic = collections.find((topic) => topic.id === activeTopicId) ?? savedTopic;
  const isSaved = activeTopic.id === SAVED_TOPIC_ID;
  const [moving, setMoving] = useState(null);
  const [destinationId, setDestinationId] = useState("");
  const [editing, setEditing] = useState(null);
  const [reviewIndex, setReviewIndex] = useState(null);
  const [revealed, setRevealed] = useState(false);

  // dialogs/drawers
  const [openAddTopic, setOpenAddTopic] = useState(false);
  const [openSettings, setOpenSettings] = useState(false);

  // add topic form
  const [newTopicName, setNewTopicName] = useState("");
  const [newTopicDesc, setNewTopicDesc] = useState("");

  // search/filter
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // settings for table
  const [settings, setSettings] = useState(() => {
    const saved = localStorage.getItem(settingsKey);
    return (
      (saved && JSON.parse(saved)) || {
        dense: false,
        showIPA: true,
        showExample: true,
        showMeaning: true,
        highlightUnknown: true,
      }
    );
  });

  useEffect(() => {
    localStorage.setItem(topicsKey, JSON.stringify(topics));
  }, [topics, topicsKey]);

  useEffect(() => {
    localStorage.setItem(settingsKey, JSON.stringify(settings));
  }, [settings, settingsKey]);

  const allWords = collections.flatMap((topic) => topic.words);
  const totals = { total: allWords.length, known: 0, mastered: 0, unknown: 0 };
  for (const word of allWords) totals[word.status] += 1;

  const destinations = (moving?.kind ? collections : topics).filter((topic) => topic.id !== activeTopic.id);
  const query = search.trim().toLowerCase();
  const filteredWords = activeTopic.words.filter((word) =>
    (statusFilter === "all" || word.status === statusFilter) &&
    [word.word, word.meaning, word.example].some((value) => value?.toLowerCase().includes(query)),
  );
  const reviewQueue = activeTopic.words.filter((word) => word.status !== "mastered");
  const reviewCard = reviewIndex === null || !reviewQueue.length
    ? null
    : reviewQueue[reviewIndex % reviewQueue.length];

  function selectTopic(id) {
    setActiveTopicId(id);
    setSearch("");
    setStatusFilter("all");
    setReviewIndex(null);
    setRevealed(false);
  }

  function moveWord() {
    if (!moving || !destinations.some((topic) => topic.id === destinationId)) return;
    if (moving.kind) {
      const next = { ...assignments };
      if (destinationId === SAVED_TOPIC_ID) delete next[moving.id];
      else next[moving.id] = destinationId;
      localStorage.setItem(assignmentKey, JSON.stringify(next));
      setAssignments(next);
    } else {
      setTopics((items) => items.map((topic) => {
        if (topic.id === activeTopic.id) return { ...topic, words: topic.words.filter((word) => word.id !== moving.id) };
        if (topic.id === destinationId) return { ...topic, words: [...topic.words, moving] };
        return topic;
      }));
    }
    setMoving(null);
    selectTopic(destinationId);
  }

  const handleAddTopic = () => {
    const name = newTopicName.trim();
    if (!name) return;

    const newTopic = {
      id: `t_${Date.now()}`,
      name,
      description: newTopicDesc.trim(),
      words: [],
    };

    setTopics((prev) => [newTopic, ...prev]);
    selectTopic(newTopic.id);

    setNewTopicName("");
    setNewTopicDesc("");
    setOpenAddTopic(false);
  };

  async function updateSavedStatus(word, mastered) {
    if (await saved.update({ ...word, mastered })) setRevealed(false);
  }

  const updateWordStatus = (wordId, status) => {
    setTopics((prev) =>
      prev.map((t) => {
        if (t.id !== activeTopicId) return t;
        return {
          ...t,
          words: t.words.map((w) => (w.id === wordId ? { ...w, status } : w)),
        };
      }),
    );
  };

  return (
    <Fade in timeout={500}>
      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: "#F8FAFC",
          py: { xs: 3, md: 5 },
        }}
      >
        <Container maxWidth="xl">
          {/* HEADER */}
          <Stack
            direction={{ xs: "column", md: "row" }}
            alignItems={{ xs: "flex-start", md: "center" }}
            justifyContent="space-between"
            spacing={2}
            sx={{ mb: 3 }}
          >
            <Box>
              <Stack direction="row" spacing={1.2} alignItems="center">
                <Avatar
                  sx={{
                    width: 44,
                    height: 44,
                    bgcolor: "rgba(14,165,233,0.12)",
                    color: PRIMARY,
                    borderRadius: 3,
                  }}
                >
                  <LibraryBooksRoundedIcon />
                </Avatar>
                <Box>
                  <Typography
                    variant="h4"
                    sx={{
                      fontWeight: 900,
                      letterSpacing: -0.8,
                      lineHeight: 1.15,
                    }}
                  >
                    Sổ từ vựng
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Tra cứu và ôn tập từ vựng theo chủ đề.
                  </Typography>
                </Box>
              </Stack>
            </Box>

            <Stack direction="row" spacing={1.2} alignItems="center">
              <Button
                variant="contained"
                startIcon={<AddRoundedIcon />}
                onClick={() => setOpenAddTopic(true)}
                sx={{
                  textTransform: "none",
                  fontWeight: 700,
                  borderRadius: 2.5,
                  color: "#FFFFFF",
                  boxShadow: "0 10px 25px rgba(14,165,233,0.25)",
                }}
              >
                Thêm topic
              </Button>

              <Tooltip title="Settings bảng từ vựng">
                <IconButton
                  onClick={() => setOpenSettings(true)}
                  sx={{
                    borderRadius: 2.5,
                    border: "1px solid",
                    borderColor: "divider",
                    bgcolor: "rgba(255,255,255,0.85)",
                  }}
                >
                  <SettingsRoundedIcon />
                </IconButton>
              </Tooltip>
            </Stack>
          </Stack>

          {/* STATS */}
          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, 1fr)",
                lg: "repeat(4, 1fr)",
              },
              mb: 3,
            }}
          >
            <StatCard
              icon={<TopicRoundedIcon />}
              label="Tổng số từ"
              value={totals.total}
              chip={
                <Chip
                  label="All topics"
                  size="small"
                  sx={{ fontWeight: 700 }}
                />
              }
            />

            <StatCard
              icon={STATUS_META.mastered.icon}
              label="Đã thuộc"
              value={totals.mastered}
              chip={
                <Chip
                  label="Mastered"
                  size="small"
                  color="primary"
                  sx={{ fontWeight: 800 }}
                />
              }
            />

            <StatCard
              icon={STATUS_META.known.icon}
              label="Đã biết"
              value={totals.known}
              chip={
                <Chip
                  label="Known"
                  size="small"
                  color="success"
                  sx={{ fontWeight: 800 }}
                />
              }
            />

            <StatCard
              icon={STATUS_META.unknown.icon}
              label="Chưa thuộc"
              value={totals.unknown}
              chip={
                <Chip
                  label="Need review"
                  size="small"
                  color="warning"
                  sx={{ fontWeight: 800 }}
                />
              }
            />
          </Box>

          {/* MAIN */}
          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "280px minmax(0, 1fr)" },
              alignItems: "start",
            }}
          >
            {/* LEFT: TOPICS */}
            <Card
              elevation={0}
              sx={{
                borderRadius: 3,
                border: "1px solid",
                borderColor: "divider",
                overflow: "hidden",
                bgcolor: "rgba(255,255,255,0.85)",
                backdropFilter: "blur(10px)",
              }}
            >
              <CardContent sx={{ p: 2 }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ mb: 1 }}
                >
                  <Typography sx={{ fontWeight: 900, letterSpacing: -0.2 }}>
                    Danh sách từ
                  </Typography>
                  <Chip
                    size="small"
                    label={`${collections.length} danh sách`}
                    sx={{ fontWeight: 800 }}
                  />
                </Stack>

                <Divider sx={{ mb: 1.5 }} />

                <List dense disablePadding>
                  {collections.map((t) => {
                    const isActive = t.id === activeTopicId;
                    const count = t.words.length;

                    return (
                      <ListItemButton
                        key={t.id}
                        selected={isActive}
                        onClick={() => selectTopic(t.id)}
                        sx={{
                          cursor: "pointer",
                          borderRadius: 2,
                          mb: 0.75,
                          border: "1px solid",
                          borderColor: isActive
                            ? "rgba(14,165,233,0.35)"
                            : "transparent",
                          bgcolor: isActive
                            ? "rgba(14,165,233,0.08)"
                            : "transparent",
                          "&:hover": {
                            bgcolor: isActive
                              ? "rgba(14,165,233,0.10)"
                              : "rgba(2,6,23,0.03)",
                          },
                        }}
                      >
                        <ListItemText
                          primary={
                            <Typography
                              sx={{ fontWeight: 900, letterSpacing: -0.2 }}
                            >
                              {t.name}
                            </Typography>
                          }
                          secondary={
                            <Typography
                              variant="caption"
                              sx={{ color: "text.secondary" }}
                            >
                              {t.description || "No description"}
                            </Typography>
                          }
                        />
                        <Box sx={{ mx: 2 }}>
                          <Badge
                            badgeContent={count}
                            showZero
                            color={isActive ? "primary" : "default"}
                            sx={{
                              "& .MuiBadge-badge": {
                                fontWeight: 900,
                              },
                            }}
                          />
                        </Box>
                      </ListItemButton>
                    );
                  })}
                </List>
              </CardContent>
            </Card>

            {/* RIGHT: TABLE */}
            <Card
              elevation={0}
              sx={{
                borderRadius: 3,
                border: "1px solid",
                borderColor: "divider",
                bgcolor: "rgba(255,255,255,0.85)",
                backdropFilter: "blur(10px)",
              }}
            >
              <CardContent sx={{ p: 2 }}>
                <Stack
                  direction={{ xs: "column", md: "row" }}
                  alignItems={{ xs: "flex-start", md: "center" }}
                  justifyContent="space-between"
                  spacing={1.5}
                  sx={{ mb: 2 }}
                >
                  <Stack spacing={1} alignItems="flex-start">
                    <Typography sx={{ fontWeight: 900, letterSpacing: -0.2 }}>
                      {activeTopic.name}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ color: "text.secondary" }}
                    >
                      {activeTopic.description}
                    </Typography>
                    <Button variant="contained" startIcon={<LibraryBooksRoundedIcon />}
                      sx={{ color: "#fff" }} onClick={() => {
                        saved.clearError();
                        setReviewIndex(0);
                        setRevealed(false);
                      }}>
                      Ôn tập
                    </Button>
                  </Stack>

                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={1}
                    sx={{ width: { xs: "100%", md: "auto" } }}
                  >
                    <TextField
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Tìm từ, nghĩa, ví dụ..."
                      size="small"
                      fullWidth
                      InputProps={{
                        startAdornment: (
                          <SearchRoundedIcon
                            fontSize="small"
                            style={{ marginRight: 8 }}
                          />
                        ),
                      }}
                      sx={{
                        minWidth: { xs: "100%", sm: 280 },
                        "& .MuiOutlinedInput-root": {
                          borderRadius: 2,
                          bgcolor: "rgba(248,250,252,0.9)",
                        },
                      }}
                    />

                    <FormControl size="small" sx={{ minWidth: 160 }}>
                      <InputLabel>Lọc</InputLabel>
                      <Select
                        value={statusFilter}
                        label="Lọc"
                        onChange={(e) => setStatusFilter(e.target.value)}
                        sx={{ borderRadius: 2 }}
                      >
                        <MenuItem value="all">Tất cả</MenuItem>
                        <MenuItem value="mastered">Đã thuộc</MenuItem>
                        {!isSaved && <MenuItem value="known">Đã biết</MenuItem>}
                        <MenuItem value="unknown">Chưa thuộc</MenuItem>
                      </Select>
                    </FormControl>
                  </Stack>
                </Stack>

                {saved.loadError && (
                  <Alert sx={{ mb: 2 }} severity="error" action={<Button onClick={saved.reload}>Thử lại</Button>}>
                    Không tải được từ lưu từ bài Review.
                  </Alert>
                )}
                {saved.error && !editing && reviewIndex === null && <Alert sx={{ mb: 2 }} severity="error">{saved.error}</Alert>}

                <TableContainer
                  component={Paper}
                  elevation={0}
                  sx={{
                    borderRadius: 2.5,
                    border: "1px solid",
                    borderColor: "divider",
                    overflowX: "auto",
                  }}
                >
                  <Table size={settings.dense ? "small" : "medium"}>
                    <TableHead>
                      <TableRow
                        sx={{
                          "& th": {
                            bgcolor: "rgba(2,6,23,0.02)",
                            fontWeight: 900,
                            color: "text.secondary",
                          },
                        }}
                      >
                        <TableCell>Từ / cụm từ</TableCell>
                        {!isSaved && settings.showIPA && (
                          <TableCell width={160}>IPA</TableCell>
                        )}
                        {settings.showMeaning && <TableCell>Nghĩa</TableCell>}
                        {!isSaved && settings.showExample && <TableCell>Ví dụ</TableCell>}
                        <TableCell>Trạng thái</TableCell>
                        <TableCell>Thao tác</TableCell>
                      </TableRow>
                    </TableHead>

                    <TableBody>
                      {filteredWords.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3 + Number(settings.showMeaning) + (isSaved ? 0 : Number(settings.showIPA) + Number(settings.showExample))}>
                            <Box sx={{ py: 6, textAlign: "center" }}>
                              <Typography sx={{ fontWeight: 900, mb: 0.5 }}>
                                {isSaved && !saved.words
                                  ? (saved.loadError ? "Danh sách chưa tải được" : "Đang tải từ vựng…")
                                  : activeTopic.words.length ? "Không có từ vựng phù hợp" : "Danh sách chưa có từ"}
                              </Typography>
                              <Typography
                                variant="body2"
                                sx={{ color: "text.secondary" }}
                              >
                                {isSaved && saved.words?.length === 0
                                  ? "Chọn một từ hoặc cụm từ khi xem lại bài Reading hoặc Listening để lưu vào đây."
                                  : activeTopic.words.length > 0 && "Thử đổi bộ lọc hoặc tìm kiếm từ khác."}
                              </Typography>
                            </Box>
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredWords.map((w) => {
                          const isUnknown = w.status === "unknown";
                          return (
                            <TableRow
                              key={w.id}
                              hover
                              sx={{
                                transition: "all 0.15s ease",
                                ...(settings.highlightUnknown &&
                                  isUnknown && {
                                    bgcolor: "rgba(245,158,11,0.08)",
                                  }),
                              }}
                            >
                              <TableCell>
                                <Typography
                                  sx={{
                                    fontWeight: 900,
                                    letterSpacing: -0.2,
                                    fontFamily:
                                      "Inter, system-ui, -apple-system, Segoe UI, Roboto",
                                  }}
                                >
                                  {w.word}
                                </Typography>
                              </TableCell>

                              {!isSaved && settings.showIPA && (
                                <TableCell>
                                  <Typography
                                    variant="body2"
                                    sx={{
                                      fontFamily:
                                        "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
                                      color: "text.secondary",
                                    }}
                                  >
                                    {w.ipa}
                                  </Typography>
                                </TableCell>
                              )}

                              {settings.showMeaning && (
                                <TableCell>
                                  <Typography variant="body2">
                                    {w.meaning}
                                  </Typography>
                                </TableCell>
                              )}

                              {!isSaved && settings.showExample && (
                                <TableCell>
                                  <Typography
                                    variant="body2"
                                    sx={{ color: "text.secondary" }}
                                  >
                                    {w.example}
                                  </Typography>
                                </TableCell>
                              )}

                              <TableCell>
                                <Select size="small" value={w.status}
                                  inputProps={{ "aria-label": "Trạng thái của " + w.word }}
                                  disabled={Boolean(w.kind) && saved.busy}
                                  onChange={(event) => {
                                    const status = event.target.value;
                                    if (w.kind) updateSavedStatus(w, status === "mastered");
                                    else updateWordStatus(w.id, status);
                                  }}
                                  renderValue={(status) => (
                                    <Chip icon={STATUS_META[status].icon} label={STATUS_META[status].label}
                                      color={STATUS_META[status].color} size="small" />
                                  )}>
                                  {Object.entries(STATUS_META).map(([status, meta]) => (
                                    (!w.kind || status !== "known") && <MenuItem key={status} value={status}>{meta.label}</MenuItem>
                                  ))}
                                </Select>
                              </TableCell>
                              <TableCell>
                                <Stack direction="row" flexWrap="wrap" gap={0.5}>
                                  <Button size="small" onClick={() => {
                                    setDestinationId("");
                                    setMoving(w);
                                  }}>Chuyển chủ đề</Button>
                                  {w.kind && (
                                    <>
                                      <Button component={Link} to={practiceReviewPath(w)} size="small">
                                        {w.kind === "reading" ? "Bài Reading" : "Bài Listening"}
                                      </Button>
                                      <Button size="small" disabled={saved.busy} onClick={() => {
                                        saved.clearError();
                                        setEditing(w);
                                      }}>Sửa</Button>
                                      <Button size="small" color="error" disabled={saved.busy} onClick={() => saved.remove(w)}>
                                        Xóa
                                      </Button>
                                    </>
                                  )}
                                </Stack>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Box>

          <Dialog open={reviewIndex !== null} onClose={() => setReviewIndex(null)} fullWidth maxWidth="sm">
            <DialogTitle>Ôn tập · {activeTopic.name}</DialogTitle>
            <DialogContent>
              {saved.error && <Alert severity="error" sx={{ mb: 1 }}>{saved.error}</Alert>}
              {reviewCard ? (
                <Stack spacing={1.5}>
                  <Typography color="text.secondary">{reviewQueue.length} từ chưa thuộc</Typography>
                  <Typography variant="h5" fontWeight={800}>{reviewCard.word}</Typography>
                  {revealed && (
                    <Box>
                      <Typography>{reviewCard.meaning || "Từ này chưa có nghĩa."}</Typography>
                      {reviewCard.example && <Typography color="text.secondary">{reviewCard.example}</Typography>}
                    </Box>
                  )}
                  <Stack direction="row" flexWrap="wrap" gap={1}>
                    <Button variant="outlined" onClick={() => setRevealed((value) => !value)}>
                      {revealed ? "Ẩn nghĩa" : "Hiện nghĩa"}
                    </Button>
                    <Button disabled={reviewQueue.length < 2 || saved.busy} onClick={() => {
                      setReviewIndex((index) => (index + 1) % reviewQueue.length);
                      setRevealed(false);
                    }}>Từ tiếp theo</Button>
                    <Button disabled={saved.busy} onClick={() => {
                      if (reviewCard.kind) updateSavedStatus(reviewCard, true);
                      else {
                        updateWordStatus(reviewCard.id, "mastered");
                        setRevealed(false);
                      }
                    }}>Đã thuộc</Button>
                  </Stack>
                </Stack>
              ) : (
                <Typography role="status">
                  {isSaved && saved.loadError ? "Chưa tải được danh sách. Hãy đóng ôn tập và thử tải lại."
                    : isSaved && !saved.words ? "Đang tải từ vựng…"
                    : activeTopic.words.length ? "Bạn đã thuộc hết từ trong danh sách này."
                    : "Danh sách này chưa có từ để ôn tập."}
                </Typography>
              )}
            </DialogContent>
            <DialogActions><Button onClick={() => setReviewIndex(null)}>Đóng</Button></DialogActions>
          </Dialog>

          <Dialog open={Boolean(moving)} onClose={() => setMoving(null)} fullWidth maxWidth="xs">
            <DialogTitle>Chuyển chủ đề</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                <Typography>Chuyển từ “{moving?.word}” sang danh sách nào?</Typography>
                {destinations.length ? (
                  <TextField select fullWidth label="Chủ đề đích" value={destinationId}
                    onChange={(event) => setDestinationId(event.target.value)}>
                    {destinations.map((topic) => <MenuItem key={topic.id} value={topic.id}>{topic.name}</MenuItem>)}
                  </TextField>
                ) : <Typography color="text.secondary">Hãy tạo thêm chủ đề để chuyển từ.</Typography>}
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setMoving(null)}>Hủy</Button>
              <Button variant="contained" disabled={!destinationId} onClick={moveWord}>Chuyển</Button>
            </DialogActions>
          </Dialog>

          <Dialog open={Boolean(editing)} onClose={() => !saved.busy && setEditing(null)} fullWidth maxWidth="sm">
            {editing && (
              <Box component="form" onSubmit={async (event) => {
                event.preventDefault();
                if (editing.term.trim() && await saved.update(editing)) {
                  setEditing(null);
                  setRevealed(false);
                }
              }}>
                <DialogTitle>Sửa từ vựng</DialogTitle>
                <DialogContent>
                  <Stack spacing={2} sx={{ mt: 1 }}>
                    {saved.error && <Alert severity="error">{saved.error}</Alert>}
                    <TextField autoFocus required disabled={saved.busy} label="Từ hoặc cụm từ" value={editing.term}
                      inputProps={{ maxLength: 160 }} onChange={(event) => setEditing({ ...editing, term: event.target.value })} />
                    <TextField disabled={saved.busy} label="Nghĩa hoặc ghi chú" value={editing.meaning ?? ""}
                      inputProps={{ maxLength: 500 }} onChange={(event) => setEditing({ ...editing, meaning: event.target.value })} />
                  </Stack>
                </DialogContent>
                <DialogActions>
                  <Button disabled={saved.busy} onClick={() => setEditing(null)}>Hủy</Button>
                  <Button type="submit" variant="contained" disabled={saved.busy || !editing.term.trim()}>Lưu</Button>
                </DialogActions>
              </Box>
            )}
          </Dialog>

          {/* ADD TOPIC DIALOG */}
          <Dialog
            open={openAddTopic}
            onClose={() => setOpenAddTopic(false)}
            fullWidth
            maxWidth="sm"
          >
            <DialogTitle sx={{ fontWeight: 900 }}>Thêm topic mới</DialogTitle>
            <DialogContent sx={{ pt: 1 }}>
              <Stack spacing={2} sx={{ mt: 1 }}>
                <TextField
                  label="Tên topic"
                  value={newTopicName}
                  onChange={(e) => setNewTopicName(e.target.value)}
                  placeholder="Ví dụ: Business, Health, Environment..."
                  autoFocus
                />
                <TextField
                  label="Mô tả (optional)"
                  value={newTopicDesc}
                  onChange={(e) => setNewTopicDesc(e.target.value)}
                  placeholder="Ví dụ: Từ vựng hay gặp trong IELTS Writing Task 2"
                  multiline
                  minRows={2}
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button
                onClick={() => setOpenAddTopic(false)}
                sx={{ textTransform: "none" }}
              >
                Huỷ
              </Button>
              <Button
                variant="contained"
                onClick={handleAddTopic}
                sx={{
                  textTransform: "none",
                  fontWeight: 800,
                  color: "#FFFFFF",
                }}
              >
                Tạo topic
              </Button>
            </DialogActions>
          </Dialog>

          {/* SETTINGS DRAWER */}
          <Drawer
            anchor="right"
            open={openSettings}
            onClose={() => setOpenSettings(false)}
          >
            <Box sx={{ width: 360, p: 2 }}>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ mb: 1 }}
              >
                <Typography sx={{ fontWeight: 900 }}>Settings</Typography>
                <IconButton onClick={() => setOpenSettings(false)}>
                  <CloseRoundedIcon />
                </IconButton>
              </Stack>

              <Typography
                variant="body2"
                sx={{ color: "text.secondary", mb: 2 }}
              >
                Điều chỉnh bảng từ vựng theo cách bạn học hiệu quả nhất.
              </Typography>

              <Divider sx={{ mb: 1.5 }} />

              <Stack spacing={1}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.dense}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, dense: e.target.checked }))
                      }
                    />
                  }
                  label="Dense mode (bảng gọn hơn)"
                />

                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.showIPA}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          showIPA: e.target.checked,
                        }))
                      }
                    />
                  }
                  label="Hiện cột IPA"
                />

                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.showMeaning}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          showMeaning: e.target.checked,
                        }))
                      }
                    />
                  }
                  label="Hiện cột Meaning"
                />

                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.showExample}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          showExample: e.target.checked,
                        }))
                      }
                    />
                  }
                  label="Hiện cột Example"
                />

                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.highlightUnknown}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          highlightUnknown: e.target.checked,
                        }))
                      }
                    />
                  }
                  label="Highlight từ chưa thuộc"
                />
              </Stack>
            </Box>
          </Drawer>
        </Container>
      </Box>
    </Fade>
  );
}
