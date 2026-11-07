import React from "react";
import { useTheme } from "@mui/material/styles";
import VuiBox from "../vendor/vision-ui/src/components/VuiBox";
import { visionColors } from "../theme.js";

const CONTRAST_TOKENS = {
  "--vision-text-on-dark": visionColors.textOnDark,
  "--vision-text-strong": visionColors.white,
  "--vision-primary-on-dark": visionColors.brandOnDark
};

export default function VisionCard({ children, sx, ...props }) {
  const theme = useTheme();
  const background = theme.palette.mode === "dark" ? visionColors.templateCard : visionColors.card;
  const cardSx = sx == null
    ? CONTRAST_TOKENS
    : [CONTRAST_TOKENS, ...(Array.isArray(sx) ? sx : [sx])];

  return (
    <VuiBox {...props} variant="contained" bgColor={background} sx={cardSx}>
      {children}
    </VuiBox>
  );
}
