import { Box, Stack, Typography } from "@mui/material";
import { keyframes } from "@mui/system";

const launch = keyframes`
  0%, 100% { transform: translateY(0) rotate(0deg); }
  50% { transform: translateY(-8%) rotate(-4deg); }
`;

export function Mascot({ width, motion = "greeting", sx }) {
  return (
    <Box
      component="img"
      src="/pen-ielts/mascot-transparent.png"
      alt=""
      width={360}
      height={316}
      sx={{
        display: "block",
        width,
        height: "auto",
        flexShrink: 0,
        animation: motion === "loading"
          ? `${launch} 1.2s ease-in-out infinite`
          : `${launch} 1.8s ease-in-out 250ms 2`,
        ...sx,
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
      }}
    />
  );
}

export function MascotLoading({ label, compact = false, fullPage = false }) {
  return (
    <Stack
      component={compact ? "span" : "div"}
      role="status"
      direction={compact ? "row" : "column"}
      justifyContent="center"
      alignItems="center"
      gap={compact ? 1 : 1.5}
      sx={compact ? undefined : { minHeight: fullPage ? "100dvh" : 184, py: 3, color: "text.secondary" }}
    >
      <Mascot width={compact ? 25 : 82} motion="loading" />
      <Typography component="span" variant="body2" sx={{ fontWeight: "inherit" }}>{label}</Typography>
    </Stack>
  );
}
