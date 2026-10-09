import React from "react";
import Divider from "@mui/material/Divider";
import List from "@mui/material/List";
import DashboardRounded from "@mui/icons-material/DashboardRounded";
import WorkOutlineRounded from "@mui/icons-material/WorkOutlineRounded";
import GroupOutlined from "@mui/icons-material/GroupOutlined";
import AccountBalanceWalletOutlined from "@mui/icons-material/AccountBalanceWalletOutlined";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import QueryStatsRounded from "@mui/icons-material/QueryStatsRounded";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import VuiBox from "../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../vendor/vision-ui/src/components/VuiTypography";
import SidenavRoot from "../vendor/vision-ui/src/examples/Sidenav/SidenavRoot";
import SidenavCollapse from "../vendor/vision-ui/src/examples/Sidenav/SidenavCollapse";
import { useVisionUIController } from "../vendor/vision-ui/src/context";

const navigation = [
  ["Overview", DashboardRounded],
  ["Jobs", WorkOutlineRounded],
  ["Clients", GroupOutlined],
  ["Cash", AccountBalanceWalletOutlined],
  ["Calendar", CalendarMonthOutlined],
  ["Growth", QueryStatsRounded],
  ["Settings", SettingsOutlined],
];

function Navigation({ active, onNavigate, mobile = false }) {
  return (
    <VuiBox component="nav" aria-label="Main navigation" className="papayai-sidenav">
      <VuiBox display="flex" alignItems="center" px={3} pt={3.5} pb={2.5}>
        <VuiBox
          aria-hidden="true"
          sx={{
            width: 34,
            height: 34,
            mr: 1.5,
            borderRadius: "12px",
            display: "grid",
            placeItems: "center",
            color: "white.main",
            background: theme => theme.palette.gradients.info.main,
          }}
        >
          <DashboardRounded fontSize="small" />
        </VuiBox>
        <VuiTypography variant="button" color="logo" textGradient fontWeight="bold" letterSpacing={1.2}>
          papayai
        </VuiTypography>
      </VuiBox>
      <Divider light />
      <VuiTypography
        color="white"
        display="block"
        variant="caption"
        fontWeight="bold"
        textTransform="uppercase"
        pl={3}
        mt={2.5}
        mb={1}
        ml={1}
      >
        Workspace
      </VuiTypography>
      <List component="ul" disablePadding>
        {navigation.map(([label, Icon]) => (
          <SidenavCollapse
            key={label}
            component="button"
            type="button"
            className="papayai-sidenav-item"
            aria-current={active === label ? "page" : undefined}
            color="info"
            icon={<Icon fontSize="small" />}
            name={label}
            active={active === label}
            onClick={() => onNavigate(label, mobile)}
          />
        ))}
      </List>
    </VuiBox>
  );
}

export default function VisionSidenav({ active, onNavigate, mobileOpen, onClose }) {
  const [controller] = useVisionUIController();
  const { miniSidenav, transparentSidenav } = controller;
  const ownerState = { miniSidenav, transparentSidenav };
  const paperSx = {
    width: 250,
    boxSizing: "border-box",
    top: 16,
    left: 16,
    height: "calc(100vh - 32px)",
    borderRadius: "15px",
    overflow: "hidden",
  };

  return (
    <>
      <SidenavRoot
        variant="permanent"
        ownerState={ownerState}
        sx={{
          display: { xs: "none", xl: "block" },
          width: 250,
          flexShrink: 0,
          "& .MuiDrawer-paper": paperSx,
        }}
      >
        <Navigation active={active} onNavigate={onNavigate} />
      </SidenavRoot>
      <SidenavRoot
        variant="temporary"
        open={mobileOpen}
        onClose={onClose}
        ModalProps={{ keepMounted: true }}
        ownerState={{ miniSidenav: false, transparentSidenav: false }}
        sx={{
          display: { xs: "block", xl: "none" },
          "& .MuiDrawer-paper": { ...paperSx, left: 0, top: 0, height: "100vh", borderRadius: 0 },
        }}
      >
        <Navigation active={active} onNavigate={onNavigate} mobile />
      </SidenavRoot>
    </>
  );
}
