import { Alert, Button, Container, Stack, Typography } from "@mui/material";

export function AdminPage({ title, action, children }) {
  return (
    <Container maxWidth="xl" sx={{ py: { xs: 3, md: 4 } }}>
      <Stack spacing={2.5}>
        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1.5}>
          <Typography component="h1" variant="h4" fontWeight={850}>{title}</Typography>
          {action}
        </Stack>
        {children}
      </Stack>
    </Container>
  );
}

export function AdminLoadState({ result, message }) {
  if (result.error) return <Alert severity="error" action={<Button onClick={result.reload}>Thử lại</Button>}>{message}</Alert>;
  if (result.loading) return <Typography role="status">Đang tải…</Typography>;
  return null;
}
