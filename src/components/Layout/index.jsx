
import { useMemo, useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/api/AuthContext.jsx";
import { overallGoal, useGoalPlan } from "@/pages/student/goalPlan.js";

import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
  Collapse,
} from "@mui/material";

import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import EditNoteRoundedIcon from "@mui/icons-material/EditNoteRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import BookmarksIcon from "@mui/icons-material/Bookmarks";
import AutoStoriesIcon from "@mui/icons-material/AutoStories";
import HeadphonesIcon from "@mui/icons-material/Headphones";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";

const drawerWidth = 280;

// ================= NAVIGATION =================

export const navigation = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: <DashboardRoundedIcon />,
  },

  {
    name: "Writing",
    icon: <MenuBookRoundedIcon />,
    children: [
      {
        name: "Danh sách Topic",
        href: "/writing",
        icon: <EditNoteRoundedIcon />,
      },
      {
        name: "Topic của bạn",
        href: "/writingtest",
        icon: <DescriptionRoundedIcon />,
      },
      {
        name: "Lịch sử",
        href: "/history",
        icon: <HistoryRoundedIcon />,
      },
    ],
  },

  {
    name: "Reading",
    icon: <AutoStoriesIcon />,
    children: [
      {
        name: "Bài lẻ",
        href: "/reading",
        icon: <AutoStoriesIcon />,
      },
      {
        name: "Luyện đề",
        href: "/reading-full-tests",
        icon: <DescriptionRoundedIcon />,
      },
    ],
  },

  {
    name: "Listening",
    icon: <HeadphonesIcon />,
    children: [
      {
        name: "Bài lẻ",
        href: "/listening",
        icon: <HeadphonesIcon />,
      },
      {
        name: "Luyện đề",
        href: "/listening-full-tests",
        icon: <DescriptionRoundedIcon />,
      },
    ],
  },

  {
    name: "Từ vựng",
    href: "/vocabulary",
    icon: <BookmarksIcon />,
  },
];

// ================= HELPERS =================

function getInitials(name, avatar) {
  if (avatar) return avatar;

  if (name?.trim()) {
    return name
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  }

  return "U";
}

function BandChip({ band }) {
  const v = Number(band || 0);

  let sx = {};

  if (v >= 7) {
    sx = {
      bgcolor: "rgba(16,185,129,0.12)",
      color: "#047857",
    };
  } else if (v >= 5.5) {
    sx = {
      bgcolor: "rgba(245,158,11,0.14)",
      color: "#92400E",
    };
  } else {
    sx = {
      bgcolor: "rgba(244,63,94,0.12)",
      color: "#9F1239",
    };
  }

  return (
    <Chip
      size="small"
      label={`Band ${band || "--"}`}
      sx={{
        borderRadius: 999,
        fontWeight: 700,
        ...sx,
      }}
    />
  );
}

// ================= APP LAYOUT =================

export default function AppLayout({ children }) {
  const { profile: accountProfile, signOut } = useAuth();
  const goalPlan = useGoalPlan(accountProfile?.id ?? accountProfile?.email);

  const profile = JSON.parse(localStorage.getItem("profile")) || null;

  const location = useLocation();
  const navigate = useNavigate();

  const theme = useTheme();
  const isLgUp = useMediaQuery(theme.breakpoints.up("lg"));

  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);

  // Tách riêng trạng thái mở menu
  const [openWriting, setOpenWriting] = useState(false);
  const [openListening, setOpenListening] = useState(false);
  const [readingExpansion, setReadingExpansion] = useState(null);

  const menuOpen = Boolean(anchorEl);

  const initials = useMemo(
    () => getInitials(profile?.fullname, profile?.avatar),
    [profile?.fullname, profile?.avatar],
  );

  // ================= ACTIVE MENU =================

  const isActivePath = (href) => location.pathname === href;

  const isChildActive = (children) =>
    children?.some((child) => location.pathname === child.href);

  const activeWriting = [
    "/writing",
    "/writingtest",
    "/history",
  ].some((path) => location.pathname === path);

  const activeListening = [
    "/listening",
    "/full_listening_tests",
  ].some((path) => location.pathname === path);

  // Tự động mở nhóm tương ứng khi truy cập trang con
  useEffect(() => {
    if (activeWriting) {
      setOpenWriting(true);
    }

    if (activeListening) {
      setOpenListening(true);
    }
  }, [activeWriting, activeListening]);

  // ================= ACTIONS =================

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const handleCloseMobile = () => {
    setMobileOpen(false);
  };

  // ================= DRAWER CONTENT =================

  const drawerContent = (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Brand */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ px: 2, height: 64 }}
      >
        <Stack
          component={Link}
          to="/dashboard"
          direction="row"
          alignItems="center"
          spacing={1.2}
          sx={{
            textDecoration: "none",
            color: "inherit",
          }}
        >
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 3,
              bgcolor: "rgba(14,165,233,0.12)",
              display: "grid",
              placeItems: "center",
              border: "1px solid rgba(14,165,233,0.20)",
            }}
          >
            <Box component="img" src="/pen-ielts/app-icon.png" alt="" width={36} height={36} sx={{ borderRadius: 2 }} />
          </Box>

          <Box>
            <Typography fontWeight={800} fontSize={14} lineHeight={1.2}>
              Pen IELTS
            </Typography>

            <Typography fontSize={12} color="text.secondary">
              IELTS Practice
            </Typography>
          </Box>
        </Stack>

        {!isLgUp && (
          <IconButton onClick={handleCloseMobile}>
            <CloseRoundedIcon />
          </IconButton>
        )}
      </Stack>

      <Divider />

      {/* Navigation */}
      <Box
        sx={{
          px: 1.5,
          py: 2,
          flex: 1,
          overflow: "auto",
        }}
      >
        <Typography
          sx={{
            px: 1.5,
            pb: 1,
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 0.8,
            color: "text.secondary",
          }}
        >
          WORKSPACE
        </Typography>

        <List
          disablePadding
          sx={{
            display: "grid",
            gap: 0.5,
          }}
        >
          {navigation.map((item) => {
            const active = item.href
              ? isActivePath(item.href)
              : false;

            const childActive = isChildActive(item.children);

            // Xác định trạng thái mở của từng nhóm
            const isWriting = item.name === "Writing";
            const isListening = item.name === "Listening";
            const isReading = item.name === "Reading";

            const readingOpen = readingExpansion?.path === location.pathname
              ? readingExpansion.open
              : childActive;
            const isExpanded = isReading ? readingOpen : isWriting ? openWriting : isListening && openListening;

            const toggleGroup = () => {
              if (isWriting) {
                setOpenWriting((prev) => !prev);
              } else if (isListening) {
                setOpenListening((prev) => !prev);
              } else if (isReading) {
                setReadingExpansion({ path: location.pathname, open: !readingOpen });
              }
            };

            // ================= MENU CÓ CON =================

            if (item.children) {
              return (
                <Box key={item.name}>
                  <ListItemButton
                    onClick={toggleGroup}
                    sx={{
                      borderRadius: 3,
                      px: 1.5,
                      py: 1.2,
                      bgcolor: childActive
                        ? "rgba(14,165,233,0.08)"
                        : "transparent",
                      "&:hover": {
                        bgcolor: "rgba(15,23,42,0.04)",
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 36,
                        color: childActive
                          ? "primary.main"
                          : "text.secondary",
                      }}
                    >
                      {item.icon}
                    </ListItemIcon>

                    <ListItemText
                      primary={item.name}
                      primaryTypographyProps={{
                        fontSize: 14,
                        fontWeight: childActive ? 800 : 600,
                      }}
                    />

                    <Box
                      sx={{
                        transform: isExpanded
                          ? "rotate(90deg)"
                          : "rotate(0deg)",
                        transition: "transform .15s ease",
                        color: "text.secondary",
                        fontSize: 14,
                      }}
                    >
                      ▶
                    </Box>
                  </ListItemButton>

                  {/* MENU CON */}
                  <Collapse
                    in={isExpanded}
                    timeout="auto"
                    unmountOnExit
                  >
                    <List
                      disablePadding
                      sx={{
                        pl: 2,
                        mt: 0.5,
                      }}
                    >
                      {item.children.map((child) => {
                        const activeChild =
                          location.pathname === child.href;

                        return (
                          <ListItemButton
                            key={child.href}
                            component={Link}
                            to={child.href}
                            onClick={handleCloseMobile}
                            sx={{
                              borderRadius: 2.5,
                              px: 1.5,
                              py: 1,
                              mb: 0.5,

                              bgcolor: activeChild
                                ? "rgba(14,165,233,0.10)"
                                : "transparent",

                              border: activeChild
                                ? "1px solid rgba(14,165,233,0.18)"
                                : "1px solid transparent",

                              "&:hover": {
                                bgcolor: activeChild
                                  ? "rgba(14,165,233,0.12)"
                                  : "rgba(15,23,42,0.04)",
                              },
                            }}
                          >
                            <ListItemIcon
                              sx={{
                                minWidth: 32,
                                color: activeChild
                                  ? "primary.main"
                                  : "text.secondary",
                              }}
                            >
                              {child.icon}
                            </ListItemIcon>

                            <ListItemText
                              primary={child.name}
                              primaryTypographyProps={{
                                fontSize: 13,
                                fontWeight: activeChild ? 700 : 500,
                              }}
                            />
                          </ListItemButton>
                        );
                      })}
                    </List>
                  </Collapse>
                </Box>
              );
            }

            // ================= MENU THƯỜNG =================

            return (
              <ListItemButton
                key={item.href}
                component={Link}
                to={item.href}
                onClick={handleCloseMobile}
                sx={{
                  borderRadius: 3,
                  px: 1.5,
                  py: 1.2,

                  bgcolor: active
                    ? "rgba(14,165,233,0.10)"
                    : "transparent",

                  border: active
                    ? "1px solid rgba(14,165,233,0.18)"
                    : "1px solid transparent",

                  "&:hover": {
                    bgcolor: active
                      ? "rgba(14,165,233,0.12)"
                      : "rgba(15,23,42,0.04)",
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 36,
                    color: active
                      ? "primary.main"
                      : "text.secondary",
                  }}
                >
                  {item.icon}
                </ListItemIcon>

                <ListItemText
                  primary={item.name}
                  primaryTypographyProps={{
                    fontSize: 14,
                    fontWeight: active ? 800 : 600,
                  }}
                />
              </ListItemButton>
            );
          })}
        </List>
      </Box>

      {/* User Card */}
      <Divider />

      <Box sx={{ p: 2 }}>
        <Stack
          direction="row"
          alignItems="center"
          spacing={1.5}
          sx={{
            p: 1.5,
            borderRadius: 4,
            bgcolor: "rgba(15,23,42,0.03)",
            border: "1px solid rgba(15,23,42,0.08)",
          }}
        >
          <Avatar
            src={profile?.avatar || undefined}
            alt={profile?.fullname || "User"}
            sx={{
              width: 40,
              height: 40,
              bgcolor: "rgba(14,165,233,0.12)",
              color: "primary.main",
              fontWeight: 900,
            }}
          >
            {!profile?.avatar && initials}
          </Avatar>

          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography fontWeight={800} fontSize={13} noWrap>
              {profile?.fullname || "Người dùng"}
            </Typography>

            <Typography fontSize={12} color="text.secondary" noWrap>
              {profile?.email}
            </Typography>
          </Box>

          <Tooltip title="Đăng xuất">
            <IconButton onClick={handleSignOut}>
              <LogoutRoundedIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>
    </Box>
  );

  // ================= MAIN LAYOUT =================

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "background.default",
      }}
    >
      {/* AppBar */}
      <AppBar
        position="sticky"
        color="transparent"
        sx={{
          bgcolor: "rgba(255,255,255,0.70)",
        }}
      >
        <Toolbar sx={{ px: { xs: 1.5, lg: 4 } }}>
          {!isLgUp && (
            <IconButton
              onClick={() => setMobileOpen(true)}
              sx={{ mr: 1 }}
            >
              <MenuRoundedIcon />
            </IconButton>
          )}

          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              fontSize={12}
              color="text.secondary"
              fontWeight={700}
            >
              IELTS Practice
            </Typography>
          </Box>

          <Stack direction="row" alignItems="center" spacing={1.5}>
            <BandChip band={overallGoal(goalPlan)} />

            <Tooltip title={profile?.fullname || "Tài khoản"}>
              <IconButton onClick={(e) => setAnchorEl(e.currentTarget)}>
                <Badge
                  variant="dot"
                  overlap="circular"
                  color="primary"
                  anchorOrigin={{
                    vertical: "bottom",
                    horizontal: "right",
                  }}
                >
                  <Avatar
                    src={profile?.avatar || undefined}
                    alt={profile?.fullname || "User"}
                    sx={{
                      width: 36,
                      height: 36,
                      bgcolor: "rgba(14,165,233,0.12)",
                      color: "primary.main",
                      fontWeight: 900,
                    }}
                  >
                    {!profile?.avatar && initials}
                  </Avatar>
                </Badge>
              </IconButton>
            </Tooltip>

            <Menu
              anchorEl={anchorEl}
              open={menuOpen}
              onClose={() => setAnchorEl(null)}
              PaperProps={{
                sx: {
                  mt: 1,
                  borderRadius: 4,
                  minWidth: 220,
                  border: "1px solid rgba(15,23,42,0.10)",
                },
              }}
            >
              <Box sx={{ px: 2, py: 1.5 }}>
                <Typography fontWeight={900} fontSize={13} noWrap>
                  {profile?.fullname || "Người dùng"}
                </Typography>

                <Typography fontSize={12} color="text.secondary" noWrap>
                  {profile?.email}
                </Typography>
              </Box>

              <Divider />

              <MenuItem
                component={Link}
                to="/dashboard"
                onClick={() => setAnchorEl(null)}
              >
                Dashboard
              </MenuItem>

              <MenuItem
                component={Link}
                to="/history"
                onClick={() => setAnchorEl(null)}
              >
                Lịch sử
              </MenuItem>

              <Divider />

              <MenuItem
                onClick={handleSignOut}
                sx={{
                  color: "error.main",
                  fontWeight: 800,
                }}
              >
                Đăng xuất
              </MenuItem>
            </Menu>
          </Stack>
        </Toolbar>
      </AppBar>

      {/* Drawer */}
      <Box sx={{ display: "flex" }}>
        {/* Desktop Drawer */}
        {isLgUp && (
          <Drawer
            variant="permanent"
            sx={{
              width: drawerWidth,
              flexShrink: 0,
              [`& .MuiDrawer-paper`]: {
                width: drawerWidth,
                boxSizing: "border-box",
                bgcolor: "rgba(255,255,255,0.85)",
                backdropFilter: "blur(12px)",
              },
            }}
          >
            {drawerContent}
          </Drawer>
        )}

        {/* Mobile Drawer */}
        {!isLgUp && (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={handleCloseMobile}
            ModalProps={{
              keepMounted: true,
            }}
            sx={{
              [`& .MuiDrawer-paper`]: {
                width: drawerWidth,
                bgcolor: "rgba(255,255,255,0.92)",
                backdropFilter: "blur(12px)",
              },
            }}
          >
            {drawerContent}
          </Drawer>
        )}

        {/* Main Content */}
        <Box
          component="main"
          sx={{
            flex: 1,
            px: { xs: 2, lg: 0 },
            py: { xs: 2, lg: 0 },
            width: "100%",
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}
