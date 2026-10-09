import React from "react";
import IconButton from "@mui/material/IconButton";
import VuiBox from "../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../vendor/vision-ui/src/components/VuiTypography";
import VuiInput from "../vendor/vision-ui/src/components/VuiInput";
import MenuRounded from "@mui/icons-material/MenuRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import NotificationsNoneRounded from "@mui/icons-material/NotificationsNoneRounded";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";

export default function VisionNavbar({ active, onMenu }) {
  return (
    <VuiBox
      component="header"
      display="flex"
      alignItems="center"
      justifyContent="space-between"
      minHeight={88}
      gap={2}
      mb={1}
    >
      <VuiBox display="flex" alignItems="center" gap={1.5}>
        <IconButton
          aria-label="Open navigation"
          onClick={onMenu}
          sx={{ display: { xs: "inline-flex", xl: "none" }, color: "white.main" }}
        >
          <MenuRounded />
        </IconButton>
        <VuiBox>
          <VuiTypography variant="caption" color="text" display="block">
            Papayai / {active}
          </VuiTypography>
          <VuiTypography variant="button" color="white" fontWeight="bold">
            {active}
          </VuiTypography>
        </VuiBox>
      </VuiBox>
      <VuiBox display="flex" alignItems="center" gap={1}>
        <VuiBox sx={{ display: { xs: "none", sm: "block" }, width: { sm: 180, md: 220 } }}>
          <VuiInput
            placeholder="Search"
            inputProps={{ "aria-label": "Search Papayai" }}
            icon={{ component: <SearchRounded fontSize="small" />, direction: "left" }}
            size="small"
          />
        </VuiBox>
        <IconButton aria-label="Notifications" sx={{ color: "text.main" }}>
          <NotificationsNoneRounded />
        </IconButton>
        <IconButton aria-label="Settings" sx={{ color: "text.main" }}>
          <SettingsOutlined />
        </IconButton>
      </VuiBox>
    </VuiBox>
  );
}
