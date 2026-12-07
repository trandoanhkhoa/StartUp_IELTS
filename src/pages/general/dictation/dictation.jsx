import { usePracticeProgress } from "../shared/PracticeProgress.jsx";

import { useState, useRef, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import userApi from "@/api/user_api/userApi.jsx";

import {
  Box,
  Container,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Stack,
  Button,
  CircularProgress,
  Alert,
  Chip,
} from "@mui/material";

import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import HeadphonesOutlinedIcon from "@mui/icons-material/HeadphonesOutlined";

// Danh sách Cambridge
const cambridgeBooks = [
  ...Array.from({ length: 19 }, (_, index) => {
    const id = 21 - index;

    return {
      id,
      quantity: 16,
      bookName: `Cambridge ${id}`,
      searchName: `Cam${id}`,
    };
  }),
  {
    id: 2,
    quantity: 56,
    bookName: "IELTS Recent Actual Test",
    searchName: "IELTS Recent Actual Test",
  },
];

// Nhóm dữ liệu theo bookName
const groupListeningByBook = (data) => {
  const groups = data.reduce((result, item) => {
    const bookName = item.bookName || "Chưa có tên bài";

    if (!result[bookName]) {
      result[bookName] = [];
    }

    result[bookName].push(item);

    return result;
  }, {});

  return Object.entries(groups).map(([bookName, lessons]) => ({
    bookName,
    lessons,
  }));
};


const lessonStatuses = {
  notStarted: { label: "Mới", color: "#475569", background: "#F1F5F9" },
  inProgress: { label: "Dở dang", color: "#075985", background: "#E0F2FE" },
  completed: { label: "Đã xong", color: "#047857", background: "#ECFDF5" },
};

function LessonStatus({ status }) {
  const appearance = lessonStatuses[status];
  if (!appearance) return null;
  return (
    <Box component="span" sx={{
      px: 0.75, py: 0.2, borderRadius: 1,
      fontSize: "0.6875rem", fontWeight: 700, lineHeight: 1.4,
      color: appearance.color, bgcolor: appearance.background, whiteSpace: "nowrap",
    }}>
      {appearance.label}
    </Box>
  );
}
export default function Listening() {
  const progress = usePracticeProgress();
  // Mặc định mở Cambridge 21
  const [expanded, setExpanded] = useState(21);

  const [dataByBook, setDataByBook] = useState({});
  const [loadingByBook, setLoadingByBook] = useState({});
  const [errorByBook, setErrorByBook] = useState({});

  const loadedBooksRef = useRef(new Set());
  const loadingBooksRef = useRef(new Set());

  // Gọi API lấy dữ liệu Cambridge
  const loadData = useCallback(async (book) => {
    const bookId = book.id;

    if (loadedBooksRef.current.has(bookId)) {
      return;
    }

    if (loadingBooksRef.current.has(bookId)) {
      return;
    }

    try {
      loadingBooksRef.current.add(bookId);

      setLoadingByBook((prev) => ({
        ...prev,
        [bookId]: true,
      }));

      setErrorByBook((prev) => ({
        ...prev,
        [bookId]: "",
      }));

      const res = await userApi.getListeningByName(
        book.searchName
      );

      //console.log(`${book.bookName} API response:`, res.data);

      const result = Array.isArray(res.data) ? res.data : [];

      setDataByBook((prev) => ({
        ...prev,
        [bookId]: result,
      }));

      loadedBooksRef.current.add(bookId);
    } catch (err) {
      console.error(`Lỗi tải ${book.bookName}:`, err);

      const errorMessage =
        typeof err.response?.data === "string"
          ? err.response.data
          : err.response?.data?.message ||
            `Không thể tải dữ liệu ${book.bookName}. Vui lòng thử lại!`;

      setErrorByBook((prev) => ({
        ...prev,
        [bookId]: errorMessage,
      }));
    } finally {
      loadingBooksRef.current.delete(bookId);

      setLoadingByBook((prev) => ({
        ...prev,
        [bookId]: false,
      }));
    }
  }, []);

  // Tự động tải Cambridge 21 khi vào trang
  useEffect(() => {
    const defaultBook = cambridgeBooks.find(
      (book) => book.id === 21
    );

    if (defaultBook) {
      loadData(defaultBook);
    }
  }, [loadData]);

  // Mở Accordion và tải dữ liệu khi cần
  const handleChange = (book) => async (_, isExpanded) => {
    setExpanded(isExpanded ? book.id : false);

    if (isExpanded) {
      await loadData(book);
    }
  };

  // Chọn bài Listening
  const handleSelectTest = (lesson) => {
    console.log("Listening ID:", lesson.listeningId);
    console.log("Book Name:", lesson.bookName);
    console.log("Lesson Name:", lesson.lessonName);
    console.log("Audio:", lesson.audioSrc);
    console.log("Total Questions:", lesson.totalQuestion);

    // TODO: Điều hướng sang trang làm bài
    // navigate(`/listening/${lesson.listeningId}`);
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#F8FAFC",
        py: { xs: 3, sm: 4 },
      }}
    >
      <Container maxWidth="lg">
        {/* Header */}
        <Box sx={{ mb: 3 }}>
          <Typography
            sx={{
              fontSize: 24,
              fontWeight: 800,
              color: "#0F172A",
              letterSpacing: "-0.5px",
            }}
          >
            IELTS Listening
          </Typography>

          <Typography
            sx={{
              fontSize: 13,
              color: "#64748B",
              mt: 0.5,
            }}
          >
            Chọn Cambridge và bài Test bạn muốn luyện tập
          </Typography>
        </Box>

        {/* Cambridge Accordion */}
        <Stack spacing={1.2}>
          {cambridgeBooks.map((book) => {
            const bookData = dataByBook[book.id] || [];

            const groupedTests = groupListeningByBook(bookData);

            // Gộp tất cả bài học thành một danh sách
            const allLessons = groupedTests.flatMap(
              (group) => group.lessons
            );

            const totalLessons = bookData.length;
            const isLoading = !!loadingByBook[book.id];
            const error = errorByBook[book.id];

            return (
              <Accordion
                key={book.id}
                expanded={expanded === book.id}
                onChange={handleChange(book)}
                disableGutters
                elevation={0}
                sx={{
                  border: "1px solid rgba(15,23,42,0.08)",
                  borderRadius: "12px !important",
                  bgcolor: "#FFFFFF",
                  overflow: "hidden",
                  "&:before": {
                    display: "none",
                  },
                }}
              >
                {/* Cambridge Header */}
                <AccordionSummary
                  expandIcon={
                    <ExpandMoreIcon sx={{ color: "#64748B" }} />
                  }
                  sx={{
                    px: 2,
                    minHeight: 72,
                    "& .MuiAccordionSummary-content": {
                      my: 1.5,
                    },
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1.5}
                    sx={{
                      width: "100%",
                      minWidth: 0,
                    }}
                  >
                    <Box
                      sx={{
                        width: 38,
                        height: 38,
                        borderRadius: "10px",
                        bgcolor: "#E0F2FE",
                        color: "#0284C7",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <MenuBookOutlinedIcon />
                    </Box>

                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography
                        sx={{
                          fontSize: 14,
                          fontWeight: 750,
                          color: "#0F172A",
                          mb: 0.5,
                        }}
                      >
                        {book.bookName}
                      </Typography>

                      <Typography
                        sx={{
                          fontSize: 11,
                          color: "#94A3B8",
                        }}
                      >
                        {book.quantity} bài Listening
                      </Typography>
                    </Box>

                    <Chip
                      label={`${groupedTests.length ===0 ? book.quantity : groupedTests.length} Tests`}
                      size="small"
                      sx={{
                        bgcolor: "#E0F2FE",
                        color: "#0284C7",
                        fontWeight: 700,
                        fontSize: 11,
                      }}
                    />
                  </Stack>
                </AccordionSummary>

                {/* Test List */}
                <AccordionDetails
                  sx={{
                    px: 2,
                    pt: 1.5,
                    pb: 2,
                    bgcolor: "#FAFCFE",
                    borderTop: "1px solid #F1F5F9",
                  }}
                >
                  {/* Loading */}
                  {isLoading && (
                    <Box
                      sx={{
                        py: 4,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 1.5,
                      }}
                    >
                      <CircularProgress
                        size={32}
                        sx={{ color: "#0EA5E9" }}
                      />

                      <Typography
                        sx={{
                          fontSize: 12,
                          color: "#64748B",
                        }}
                      >
                        Đang tải {book.bookName}...
                      </Typography>
                    </Box>
                  )}

                  {/* Error */}
                  {!isLoading && error && (
                    <Box sx={{ py: 2 }}>
                      <Alert
                        severity="error"
                        sx={{ mb: 2, borderRadius: 2 }}
                      >
                        {error}
                      </Alert>

                      <Button
                        variant="contained"
                        onClick={() => loadData(book)}
                        sx={{
                          bgcolor: "#0EA5E9",
                          textTransform: "none",
                          borderRadius: 2,
                          "&:hover": {
                            bgcolor: "#0284C7",
                          },
                        }}
                      >
                        Thử lại
                      </Button>
                    </Box>
                  )}

                  {/* Empty */}
                  {!isLoading &&
                    !error &&
                    loadedBooksRef.current.has(book.id) &&
                    allLessons.length === 0 && (
                      <Typography
                        sx={{
                          textAlign: "center",
                          py: 3,
                          color: "#94A3B8",
                          fontSize: 13,
                        }}
                      >
                        Chưa có bài Listening nào.
                      </Typography>
                    )}

                    {/* Listening Cards */}
                    {!isLoading && !error && allLessons.length > 0 && (
                      <Box
                        sx={{
                          display: "grid",
                          gridTemplateColumns: {
                            xs: "repeat(2, minmax(0, 1fr))",
                            sm: "repeat(3, minmax(0, 1fr))",
                            md: "repeat(4, minmax(0, 1fr))",
                          },
                          gap: {
                            xs: 0.75,
                            sm: 1,
                          },
                          width: "100%",
                        }}
                      >
                        {allLessons.map((lesson) => (
                           <Link
                            key={lesson.listeningId}
                            to={`/dictationdetail/${lesson.listeningId}`}
                            style={{ textDecoration: "none", color: "inherit" }}
                            >
                               <Button
                            key={lesson.listeningId}
                            fullWidth
                            onClick={() => handleSelectTest(lesson)}
                            sx={{
                              minWidth: 0,
                              minHeight: { xs: 76, sm: 82, md: 86 },
                              p: { xs: 0.8, sm: 1 },
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "flex-start",
                              justifyContent: "space-between",
                              textAlign: "left",
                              textTransform: "none",
                              color: "#0F172A",
                              bgcolor: "#FFFFFF",
                              border: "1px solid #E2E8F0",
                              borderRadius: "8px",
                              overflow: "hidden",
                              boxShadow: "none",
                              "&:hover": {
                                bgcolor: "#F0F9FF",
                                borderColor: "#0EA5E9",
                                boxShadow: "0 2px 6px rgba(14,165,233,0.08)",
                              },
                            }}
                          >
                            {/* Book Name */}
                            <Typography
                              sx={{
                                width: "100%",
                                fontSize: { xs: 8, sm: 9, md: 10 },
                                fontWeight: 700,
                                color: "#0284C7",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                lineHeight: 1.2,
                              }}
                              title={lesson.bookName}
                            >
                              {lesson.bookName}
                            </Typography>
                            
                            {/* Lesson Name */}
                            <Typography
                              sx={{
                                width: "100%",
                                fontSize: { xs: 10, sm: 11, md: 12 },
                                fontWeight: 700,
                                color: "#0F172A",
                                lineHeight: 1.3,
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical",
                                overflow: "hidden",
                                overflowWrap: "anywhere",
                                my: 0.3,
                              }}
                              title={lesson.lessonName}
                            >
                              {lesson.lessonName}
                            </Typography>
                            
                            <Stack direction="row" alignItems="center" justifyContent="space-between"
                              flexWrap="wrap" gap={0.5} sx={{ width: "100%" }}>
                              <Stack direction="row" alignItems="center" gap={0.4}>
                                <HeadphonesOutlinedIcon aria-hidden sx={{ fontSize: 12, color: "#64748B" }} />
                                <Typography sx={{ fontSize: "0.6875rem", color: "#475569", whiteSpace: "nowrap" }}>
                                  {lesson.totalQuestion} câu hỏi
                                </Typography>
                              </Stack>
                              <LessonStatus status={progress("dictation", lesson.listeningId)} />
                            </Stack>
                          </Button>
                          </Link>
                         
                        ))}
                      </Box>
                    )}

                </AccordionDetails>
              </Accordion>
            );
          })}
        </Stack>
      </Container>
    </Box>
  );
}
