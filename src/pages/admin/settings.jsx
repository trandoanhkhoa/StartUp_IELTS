import * as React from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Fade,
  FormControl,
  Grid,
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Checkbox,
} from "@mui/material";

import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import DoneAllRoundedIcon from "@mui/icons-material/DoneAllRounded";

import api from "@/api/axiosClient.jsx";
import { adminLmsApi } from "@/api/adminLmsApi.js";

const ui = {
  primary: "#0EA5E9",
  bg: "#F8FAFC",
  card: "#FFFFFF",
  text: "#0F172A",
  muted: "rgba(15,23,42,.62)",
  border: "rgba(15,23,42,.08)",
};

function LinearCard({ children, sx }) {
  return (
    <Box
      sx={{
        borderRadius: 4,
        bgcolor: ui.card,
        border: "1px solid",
        borderColor: ui.border,
        overflow: "hidden",
        transition: "all .18s ease",
        "&:hover": { boxShadow: "0 14px 40px rgba(2,6,23,.06)" },
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

const roles = ["Teacher", "Student"];

const PERMISSION_GROUPS = [
  {
    group: "Classes",
    items: [
      { key: "classes.view", label: "Xem danh sách lớp học" },
      { key: "classes.create", label: "Thêm lớp học" },
      { key: "classes.edit", label: "Sửa lớp học" },
      { key: "classes.delete", label: "Lưu trữ lớp học" },
    ],
  },
  {
    group: "Students",
    items: [
      { key: "students.view", label: "Xem học sinh" },
      { key: "students.create", label: "Thêm học sinh" },
      { key: "students.edit", label: "Thêm hoặc gỡ thành viên lớp" },
      { key: "students.delete", label: "Xóa học sinh" },
      { key: "students.changeClass", label: "Đổi lớp học sinh" },
    ],
  },
  {
    group: "Teachers",
    items: [
      { key: "teachers.view", label: "Xem giáo viên" },
      { key: "teachers.create", label: "Thêm giáo viên" },
      { key: "teachers.edit", label: "Sửa giáo viên" },
      { key: "teachers.delete", label: "Xóa giáo viên" },
    ],
  },
  {
    group: "Writing / Band",
    items: [
      { key: "writing.view", label: "Xem lịch sử và kết quả Writing cá nhân" },
      { key: "writing.grade", label: "Yêu cầu chấm Writing bằng AI" },
      { key: "writing.feedback", label: "Gửi nhận xét cho học sinh" },
      { key: "band.manage", label: "Quản lý band scores" },
    ],
  },
];

function PermissionRow({ label, value, onChange, disabled }) {
  return (
    <TableRow
      hover
      sx={{
        transition: "all .15s ease",
        "&:hover": { bgcolor: "rgba(14,165,233,.05)" },
      }}
    >
      <TableCell sx={{ fontWeight: 900, color: ui.text }}>{label}</TableCell>
      <TableCell align="center">
        <Checkbox
          checked={Boolean(value)}
          disabled={disabled}
          slotProps={{ input: { "aria-label": label } }}
          onChange={(e) => onChange(e.target.checked)}
        />
      </TableCell>
    </TableRow>
  );
}

function PermissionMatrix({
  title,
  description,
  permissions,
  setPermissions,
  supported,
  disabled,
}) {
  const allKeys = Object.keys(supported);
  const setAll = (checked) =>
    setPermissions(Object.fromEntries(allKeys.map((key) => [key, checked])));

  const countEnabled = allKeys.filter((k) => permissions[k]).length;

  return (
    <LinearCard>
      <Box sx={{ px: 3, py: 2 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="flex-start"
          spacing={2}
        >
          <Box>
            <Typography sx={{ fontWeight: 1000, color: ui.text }}>
              {title}
            </Typography>
            <Typography sx={{ fontSize: 13, color: ui.muted, mt: 0.5 }}>
              {description}
            </Typography>
          </Box>

          <Chip
            icon={<DoneAllRoundedIcon />}
            label={`${countEnabled} quyền bật`}
            sx={{
              borderRadius: 999,
              fontWeight: 1000,
              bgcolor: "rgba(2,132,199,.10)",
              color: "#0284C7",
            }}
          />
        </Stack>
      </Box>

      <Divider sx={{ borderColor: ui.border }} />

      {allKeys.length > 0 && (
        <>
          <Box sx={{ px: 3, py: 1.5 }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Typography
                sx={{ fontSize: 13, color: ui.muted, fontWeight: 900 }}
              >
                Bulk:
              </Typography>
              <Button
                size="small"
                disabled={disabled}
                onClick={() => setAll(true)}
                sx={{ fontWeight: 950, borderRadius: 3 }}
              >
                Tick all
              </Button>
              <Button
                size="small"
                disabled={disabled}
                onClick={() => setAll(false)}
                sx={{ fontWeight: 950, borderRadius: 3 }}
              >
                Untick all
              </Button>
            </Stack>
          </Box>
          <Divider sx={{ borderColor: ui.border }} />
        </>
      )}

      <Table>
        <TableHead>
          <TableRow>
            <TableCell sx={{ fontWeight: 1000, color: ui.text }}>
              Chức năng
            </TableCell>
            <TableCell align="center" sx={{ fontWeight: 1000, color: ui.text }}>
              Cho phép
            </TableCell>
          </TableRow>
        </TableHead>

        <TableBody>
          {PERMISSION_GROUPS.map((group) => (
            <React.Fragment key={group.group}>
              <TableRow>
                <TableCell
                  colSpan={2}
                  sx={{
                    bgcolor: "rgba(15,23,42,.03)",
                    fontWeight: 1000,
                    color: ui.text,
                  }}
                >
                  {group.group}
                </TableCell>
              </TableRow>

              {group.items.map((item) => (
                <PermissionRow
                  key={item.key}
                  label={item.label}
                  disabled={disabled || !Object.hasOwn(supported, item.key)}
                  value={permissions[item.key]}
                  onChange={(checked) =>
                    setPermissions((prev) => ({ ...prev, [item.key]: checked }))
                  }
                />
              ))}
            </React.Fragment>
          ))}
        </TableBody>
      </Table>
    </LinearCard>
  );
}

/**
 * 3-state checkbox for override:
 * - null: inherit
 * - true: allow
 * - false: deny
 */
function TriStateCheckbox({ value, onChange, label, disabled }) {
  const checked = value === true;
  const indeterminate = value === null;

  return (
    <Checkbox
      checked={checked}
      indeterminate={indeterminate}
      disabled={disabled}
      slotProps={{ input: { "aria-label": label, "aria-checked": indeterminate ? "mixed" : checked } }}
      onClick={() => {
        // cycle: inherit(null) -> allow(true) -> deny(false) -> inherit(null)
        if (value === null) onChange(true);
        else if (value === true) onChange(false);
        else onChange(null);
      }}
    />
  );
}

export default function PermissionsPage() {
  const [tab, setTab] = React.useState(0);
  const [role, setRole] = React.useState("Teacher");
  const [savedRoles, setSavedRoles] = React.useState({});
  const [rolePermissions, setRolePermissions] = React.useState({});
  const [users, setUsers] = React.useState([]);
  const [qUser, setQUser] = React.useState("");
  const [selectedUserId, setSelectedUserId] = React.useState("");
  const [overrides, setOverrides] = React.useState({});
  const [notice, setNotice] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [reload, setReload] = React.useState(0);

  React.useEffect(() => {
    const request = new AbortController();
    Promise.all([
      api.get("/admin/permissions/roles", { signal: request.signal }),
      ...roles.map((type) => adminLmsApi.accounts(type, request.signal)),
    ]).then(([permissions, ...accounts]) => {
      if (request.signal.aborted) return;
      setSavedRoles(permissions.data);
      setRolePermissions(permissions.data);
      setUsers(accounts.flatMap(({ data }, index) =>
        data.map((account) => ({ ...account, type: roles[index] }))));
    }).catch(() => {
      if (!request.signal.aborted) {
        setNotice({ severity: "error", text: "Không tải được dữ liệu phân quyền.", retry: true });
      }
    });
    return () => request.abort();
  }, [reload]);

  const currentOverrides = overrides[selectedUserId];
  const loadedOverrides = currentOverrides !== undefined;
  React.useEffect(() => {
    if (!selectedUserId || loadedOverrides) return;
    const request = new AbortController();
    api.get(`/admin/permissions/users/${selectedUserId}`, { signal: request.signal })
      .then(({ data }) => {
        if (!request.signal.aborted) {
          setOverrides((previous) => ({ ...previous, [selectedUserId]: data }));
        }
      }).catch(() => {
        if (!request.signal.aborted) {
          setNotice({ severity: "error", text: "Không tải được quyền của tài khoản.", retry: true });
        }
      });
    return () => request.abort();
  }, [selectedUserId, loadedOverrides, reload]);

  const selectedUser = users.find((user) => user.id === selectedUserId);
  const search = qUser.trim().toLowerCase();
  const filteredUsers = users.filter(({ name, email }) =>
    [name, email].some((value) => value?.toLowerCase().includes(search)));

  const currentRolePerms = rolePermissions[role] ?? {};
  const setCurrentRolePerms = (next) => {
    setRolePermissions((previous) => ({
      ...previous,
      [role]: typeof next === "function" ? next(previous[role]) : next,
    }));
  };
  const setCurrentOverrides = (update) => {
    setOverrides((previous) => ({
      ...previous,
      [selectedUserId]: update(previous[selectedUserId]),
    }));
  };

  const save = async (path, values, onSaved) => {
    setSaving(true);
    setNotice(null);
    try {
      await api.put(path, values);
      onSaved?.();
      setNotice({ severity: "success", text: "Đã lưu phân quyền." });
    } catch {
      setNotice({ severity: "error", text: "Không lưu được phân quyền. Vui lòng thử lại." });
    } finally {
      setSaving(false);
    }
  };
  const saveRole = () => save(`/admin/permissions/roles/${role}`, currentRolePerms,
    () => setSavedRoles((previous) => ({ ...previous, [role]: currentRolePerms })));
  const saveOverrides = () => save(`/admin/permissions/users/${selectedUserId}`,
    Object.fromEntries(Object.entries(currentOverrides)
      .filter(([key]) => Object.hasOwn(savedRoles[selectedUser.type], key))));

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: ui.bg, py: { xs: 3, md: 5 } }}>
      <Container maxWidth="xl">
        <Fade in timeout={450}>
          <Box>
            {/* Header */}
            <Stack spacing={1.5} sx={{ mb: 3 }}>
              <Typography
                sx={{
                  fontSize: { xs: 22, md: 28 },
                  fontWeight: 1000,
                  color: ui.text,
                  letterSpacing: -0.5,
                }}
              >
                Phân quyền
              </Typography>
              <Typography sx={{ fontSize: 14, color: ui.muted }}>
                Thêm / xóa / sửa quyền cho role <b>Teacher</b> và <b>Student</b>
                , hoặc tùy chỉnh riêng cho từng user.
              </Typography>

              <Divider sx={{ borderColor: ui.border }} />
            </Stack>

            {/* Tabs */}
            <LinearCard sx={{ mb: 2 }}>
              <Tabs
                value={tab}
                onChange={(_, v) => setTab(v)}
                sx={{
                  px: 2,
                  "& .MuiTab-root": { fontWeight: 1000, textTransform: "none" },
                  "& .Mui-selected": { color: ui.primary },
                  "& .MuiTabs-indicator": { bgcolor: ui.primary },
                }}
              >
                <Tab label="Theo Role" />
                <Tab label="Tùy chỉnh theo User" />
              </Tabs>
            </LinearCard>

            {notice && (
              <Alert severity={notice.severity} sx={{ mb: 2 }}
                action={notice.retry && (
                  <Button color="inherit" onClick={() => {
                    setNotice(null);
                    setReload((previous) => previous + 1);
                  }}>Thử lại</Button>
                )}>
                {notice.text}
              </Alert>
            )}
            <Typography sx={{ mb: 2 }} color="text.secondary">
              Các quyền bị mờ chưa có thao tác tương ứng cho vai trò đang chọn.
            </Typography>

            {/* Content */}
            {tab === 0 && (
              <Stack spacing={2}>
                {/* Role selector */}
                <LinearCard>
                  <Box sx={{ px: 3, py: 2 }}>
                    <Grid container spacing={2} alignItems="center">
                      <Grid size={{ xs: 12, md: 6 }}>
                        <Typography sx={{ fontWeight: 1000, color: ui.text }}>
                          Chọn role
                        </Typography>
                        <Typography
                          sx={{ fontSize: 13, color: ui.muted, mt: 0.5 }}
                        >
                          Quyền áp dụng mặc định cho toàn bộ user thuộc role.
                        </Typography>
                      </Grid>

                      <Grid size={{ xs: 12, md: 6 }}>
                        <FormControl fullWidth size="small">
                          <Select
                            value={role}
                            onChange={(e) => setRole(e.target.value)}
                            sx={{ borderRadius: 3, bgcolor: "#fff" }}
                          >
                            <MenuItem value="Teacher">Teacher</MenuItem>
                            <MenuItem value="Student">Student</MenuItem>
                          </Select>
                        </FormControl>
                      </Grid>
                    </Grid>
                  </Box>

                  <Divider sx={{ borderColor: ui.border }} />

                  <Box sx={{ px: 3, py: 2 }}>
                    <Stack
                      direction="row"
                      spacing={1.5}
                      justifyContent="flex-end"
                    >
                      <Button
                        startIcon={<RestartAltRoundedIcon />}
                        disabled={saving || !savedRoles[role]}
                        onClick={() => setCurrentRolePerms(savedRoles[role])}
                        sx={{ fontWeight: 1000, borderRadius: 3 }}
                      >
                        Hoàn tác
                      </Button>
                      <Button
                        variant="contained"
                        startIcon={<SaveRoundedIcon />}
                        disabled={saving || !savedRoles[role]}
                        onClick={saveRole}
                        sx={{
                          fontWeight: 1000,
                          borderRadius: 3,
                          bgcolor: ui.primary,
                          "&:hover": { bgcolor: "#0284C7" },
                        }}
                      >
                        Lưu thay đổi
                      </Button>
                    </Stack>
                  </Box>
                </LinearCard>

                <PermissionMatrix
                  title={`Permission Matrix - ${role}`}
                  description="Tick để bật/tắt quyền."
                  permissions={currentRolePerms}
                  setPermissions={setCurrentRolePerms}
                  disabled={saving || !savedRoles[role]}
                  supported={savedRoles[role] ?? {}}
                />
              </Stack>
            )}

            {tab === 1 && (
              <Grid container spacing={2}>
                {/* Left: user list */}
                <Grid size={{ xs: 12, md: 4 }}>
                  <LinearCard>
                    <Box sx={{ px: 3, py: 2 }}>
                      <Typography sx={{ fontWeight: 1000, color: ui.text }}>
                        Chọn user
                      </Typography>
                      <Typography
                        sx={{ fontSize: 13, color: ui.muted, mt: 0.5 }}
                      >
                        Override sẽ ghi đè quyền theo role.
                      </Typography>

                      <TextField
                        value={qUser}
                        onChange={(e) => setQUser(e.target.value)}
                        placeholder="Tìm teacher/student..."
                        size="small"
                        fullWidth
                        sx={{
                          mt: 2,
                          "& .MuiOutlinedInput-root": {
                            borderRadius: 3,
                            bgcolor: "#fff",
                          },
                        }}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <SearchRoundedIcon
                                sx={{ color: "rgba(15,23,42,.45)" }}
                              />
                            </InputAdornment>
                          ),
                        }}
                      />
                    </Box>

                    <Divider sx={{ borderColor: ui.border }} />

                    <Box sx={{ p: 1.2 }}>
                      <Stack spacing={0.8}>
                        {!filteredUsers.length && (
                          <Typography sx={{ p: 1 }} color="text.secondary">
                            {Object.keys(savedRoles).length ? "Không tìm thấy tài khoản." : "Đang tải tài khoản…"}
                          </Typography>
                        )}
                        {filteredUsers.map((u) => {
                          const active = u.id === selectedUserId;
                          return (
                            <Box
                              component={Button}
                              key={u.id}
                              aria-pressed={active}
                              onClick={() => setSelectedUserId(u.id)}
                              sx={{
                                display: "block",
                                textAlign: "left",
                                textTransform: "none",
                                px: 2,
                                py: 1.2,
                                borderRadius: 3,
                                cursor: "pointer",
                                border: "1px solid",
                                borderColor: active
                                  ? "rgba(14,165,233,.30)"
                                  : "transparent",
                                bgcolor: active
                                  ? "rgba(14,165,233,.08)"
                                  : "transparent",
                                transition: "all .15s ease",
                                "&:hover": { bgcolor: "rgba(15,23,42,.04)" },
                              }}
                            >
                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                spacing={1}
                              >
                                <Box sx={{ minWidth: 0 }}>
                                  <Typography
                                    noWrap
                                    sx={{ fontWeight: 1000, color: ui.text }}
                                  >
                                    {u.name}
                                  </Typography>
                                  <Typography
                                    noWrap
                                    sx={{ fontSize: 12.5, color: ui.muted }}
                                  >
                                    {u.email}
                                  </Typography>
                                </Box>

                                <Chip
                                  size="small"
                                  label={u.type}
                                  sx={{
                                    borderRadius: 999,
                                    fontWeight: 1000,
                                    bgcolor:
                                      u.type === "Teacher"
                                        ? "rgba(2,132,199,.10)"
                                        : "rgba(34,197,94,.12)",
                                    color:
                                      u.type === "Teacher"
                                        ? "#0284C7"
                                        : "#16A34A",
                                  }}
                                />
                              </Stack>
                            </Box>
                          );
                        })}
                      </Stack>
                    </Box>
                  </LinearCard>
                </Grid>

                {/* Right: override matrix */}
                <Grid size={{ xs: 12, md: 8 }}>
                  <LinearCard>
                    <Box sx={{ px: 3, py: 2 }}>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        spacing={2}
                      >
                        <Box>
                          <Typography sx={{ fontWeight: 1000, color: ui.text }}>
                            Override quyền theo user
                          </Typography>
                          <Typography
                            sx={{ fontSize: 13, color: ui.muted, mt: 0.5 }}
                          >
                            {selectedUser
                              ? `${selectedUser.name} · Chọn để chuyển giữa Kế thừa, Cho phép và Từ chối.`
                              : "Chọn một tài khoản để chỉnh quyền."}
                          </Typography>
                        </Box>

                        <Button
                          variant="contained"
                          startIcon={<SaveRoundedIcon />}
                          disabled={saving || !loadedOverrides || !selectedUser}
                          onClick={saveOverrides}
                          sx={{
                            fontWeight: 1000,
                            borderRadius: 3,
                            bgcolor: ui.primary,
                            "&:hover": { bgcolor: "#0284C7" },
                            height: 40,
                          }}
                        >
                          Lưu override
                        </Button>
                      </Stack>
                    </Box>

                    <Divider sx={{ borderColor: ui.border }} />

                    {selectedUser && !loadedOverrides && !notice && (
                      <Typography sx={{ p: 2 }}>Đang tải quyền…</Typography>
                    )}
                    {selectedUser && loadedOverrides && <Table>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 1000, color: ui.text }}>
                            Chức năng
                          </TableCell>
                          <TableCell
                            align="center"
                            sx={{ fontWeight: 1000, color: ui.text }}
                          >
                            Override
                          </TableCell>
                          <TableCell
                            align="center"
                            sx={{ fontWeight: 1000, color: ui.text }}
                          >
                            Trạng thái
                          </TableCell>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {PERMISSION_GROUPS.map((group) => (
                          <React.Fragment key={group.group}>
                            <TableRow>
                              <TableCell
                                colSpan={3}
                                sx={{
                                  bgcolor: "rgba(15,23,42,.03)",
                                  fontWeight: 1000,
                                  color: ui.text,
                                }}
                              >
                                {group.group}
                              </TableCell>
                            </TableRow>

                            {group.items.map((item) => {
                              const supported = Object.hasOwn(savedRoles[selectedUser.type] ?? {}, item.key);
                              const v = currentOverrides[item.key] ?? null;

                              return (
                                <TableRow
                                  key={item.key}
                                  hover
                                  sx={{
                                    transition: "all .15s ease",
                                    "&:hover": {
                                      bgcolor: "rgba(14,165,233,.05)",
                                    },
                                  }}
                                >
                                  <TableCell
                                    sx={{ fontWeight: 900, color: ui.text }}
                                  >
                                    {item.label}
                                  </TableCell>

                                  <TableCell align="center">
                                    <TriStateCheckbox
                                      label={item.label}
                                      disabled={!supported || saving}
                                      value={v}
                                      onChange={(next) =>
                                        setCurrentOverrides((prev) => ({
                                          ...prev,
                                          [item.key]: next,
                                        }))
                                      }
                                    />
                                  </TableCell>

                                  <TableCell align="center">
                                    {!supported && "—"}
                                    {supported && v === null && (
                                      <Chip
                                        size="small"
                                        label={savedRoles[selectedUser.type][item.key] ? "Kế thừa · Cho phép" : "Kế thừa · Từ chối"}
                                        sx={{
                                          borderRadius: 999,
                                          fontWeight: 1000,
                                          bgcolor: "rgba(15,23,42,.08)",
                                          color: "rgba(15,23,42,.75)",
                                        }}
                                      />
                                    )}
                                    {supported && v === true && (
                                      <Chip
                                        size="small"
                                        label="Cho phép"
                                        sx={{
                                          borderRadius: 999,
                                          fontWeight: 1000,
                                          bgcolor: "rgba(34,197,94,.12)",
                                          color: "#16A34A",
                                        }}
                                      />
                                    )}
                                    {supported && v === false && (
                                      <Chip
                                        size="small"
                                        label="Từ chối"
                                        sx={{
                                          borderRadius: 999,
                                          fontWeight: 1000,
                                          bgcolor: "rgba(239,68,68,.12)",
                                          color: "#DC2626",
                                        }}
                                      />
                                    )}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </React.Fragment>
                        ))}
                      </TableBody>
                    </Table>}
                  </LinearCard>
                </Grid>
              </Grid>
            )}
          </Box>
        </Fade>
      </Container>
    </Box>
  );
}
