import React from "react";
import IconButton from "@mui/material/IconButton";
import VuiBox from "../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../vendor/vision-ui/src/components/VuiTypography";
import VuiInput from "../vendor/vision-ui/src/components/VuiInput";
import MenuRounded from "@mui/icons-material/MenuRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import NotificationsNoneRounded from "@mui/icons-material/NotificationsNoneRounded";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";

export default function VisionNavbar({ active, onMenu, searchQuery = "", onSearchQueryChange, onSearchSubmit, titleColor = "white" }) {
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
      <VuiBox display="flex" alignItems="center" gap={1.5} minWidth={0}>
        <IconButton
          aria-label="Open navigation"
          onClick={onMenu}
          sx={{ display: { xs: "inline-flex", xl: "none" }, color: titleColor === "dark" ? "dark.main" : "white.main" }}
        >
          <MenuRounded />
        </IconButton>
        <VuiBox minWidth={0}>
          <VuiTypography variant="caption" color="text" display="block" sx={{ display: { xs: "none", sm: "block" } }}>
            Papayai / {active}
          </VuiTypography>
          <VuiTypography variant="button" color={titleColor} fontWeight="bold" noWrap sx={{ display: { xs: "none", sm: "block" } }}>
            {active}
          </VuiTypography>
        </VuiBox>
      </VuiBox>
      <VuiBox display="flex" alignItems="center" gap={1}>
        <VuiBox sx={{ display: { xs: "block", sm: "block" }, width: { xs: 120, sm: 180, md: 220 } }}>
          <VuiInput
            type="search"
            placeholder="Search"
            value={searchQuery}
            onChange={event => onSearchQueryChange?.(event.target.value)}
            onKeyDown={event => {
              if (event.key !== "Enter" || event.isComposing || event.nativeEvent?.isComposing || event.nativeEvent?.keyCode === 229) return;
              event.preventDefault();
              onSearchSubmit?.();
            }}
            inputProps={{ id: "papayai-search", name: "q", "aria-label": "Search Papayai", autoComplete: "off" }}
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
