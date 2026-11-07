import React from "react";
import Divider from "@mui/material/Divider";
import List from "@mui/material/List";
import DashboardRounded from "@mui/icons-material/DashboardRounded";
import WorkOutlineRounded from "@mui/icons-material/WorkOutlineRounded";
import GroupOutlined from "@mui/icons-material/GroupOutlined";
import AccountBalanceWalletOutlined from "@mui/icons-material/AccountBalanceWalletOutlined";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import QueryStatsRounded from "@mui/icons-material/QueryStatsRounded";
import BusinessCenterOutlined from "@mui/icons-material/BusinessCenterOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import VuiBox from "../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../vendor/vision-ui/src/components/VuiTypography";
import SidenavRoot from "../vendor/vision-ui/src/examples/Sidenav/SidenavRoot";
import SidenavCollapse from "../vendor/vision-ui/src/examples/Sidenav/SidenavCollapse";
import { useVisionUIController } from "../vendor/vision-ui/src/context";
import { routeById } from "../route-registry.mjs";

const navigation = [
  {
    id: "focus",
    name: "Focus",
    items: [
      { id: "prehled", Icon: DashboardRounded },
      { id: "zakazky", Icon: WorkOutlineRounded },
      { id: "vyhled", Icon: QueryStatsRounded },
      { id: "kasa", Icon: AccountBalanceWalletOutlined },
      { id: "hromadka", Icon: WorkOutlineRounded },
      { id: "zapis", Icon: WorkOutlineRounded },
      { id: "ukony", Icon: SettingsOutlined },
    ],
  },
  {
    id: "work",
    name: "Work",
    items: [
      { id: "klienti", Icon: GroupOutlined },
      { id: "pipeline", Icon: QueryStatsRounded },
      { id: "nova", Icon: WorkOutlineRounded },
      { id: "nabidky", Icon: WorkOutlineRounded },
      { id: "sliby", Icon: CalendarMonthOutlined },
      { id: "terminy", Icon: CalendarMonthOutlined },
      { id: "kalendar", Icon: CalendarMonthOutlined },
      { id: "dokumenty", Icon: WorkOutlineRounded },
      { id: "provoz", Icon: BusinessCenterOutlined },
      { id: "ridic", Icon: QueryStatsRounded },
    ],
  },
  {
    id: "tools",
    name: "Tools",
    items: [
      { id: "soukromi", Icon: SettingsOutlined },
      { id: "seo", Icon: QueryStatsRounded },
      { id: "radar", Icon: QueryStatsRounded },
      { id: "pripojeni", Icon: SettingsOutlined },
      { id: "github", Icon: QueryStatsRounded },
      { id: "board", Icon: WorkOutlineRounded },
      { id: "report", Icon: QueryStatsRounded },
      { id: "outreach", Icon: GroupOutlined },
      { id: "automation-leads", Icon: GroupOutlined },
      { id: "automation-sends", Icon: WorkOutlineRounded },
      { id: "automation-accounts", Icon: GroupOutlined },
      { id: "automation-replies", Icon: GroupOutlined },
      { id: "automation", Icon: SettingsOutlined },
      { id: "nastaveni", Icon: SettingsOutlined },
    ],
  },
  {
    id: "account",
    name: "Account",
    items: [{ id: "prihlaseni", Icon: SettingsOutlined }],
  },
];

function Navigation({ active, onNavigate, mobile = false }) {
  return (
    <VuiBox
      component="nav"
      aria-label="Main navigation"
      className="papayai-sidenav"
      sx={theme => ({
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        "--vision-text-on-dark": theme.palette.text.onDark,
        "--vision-text-strong": theme.palette.white.main
      })}
    >
      <VuiBox display="flex" alignItems="center" px={3} pt={3.5} pb={2.5} sx={{ flexShrink: 0 }}>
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
      <Divider light sx={{ flexShrink: 0 }} />
      <VuiBox
        data-nav-scroll-region
        sx={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehaviorY: "contain", pb: 1 }}
      >
        {navigation.map(group => {
          const headingId = `papayai-navigation-${mobile ? "mobile" : "desktop"}-${group.id}`;
          return (
            <VuiBox component="section" key={group.id} aria-labelledby={headingId}>
              <VuiTypography
                id={headingId}
                component="h2"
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
                {group.name}
              </VuiTypography>
              <List component="ul" disablePadding aria-labelledby={headingId}>
                {group.items.map(({ id, Icon }) => {
                  const { label, status } = routeById[id];
                  return (
                    <SidenavCollapse
                      key={id}
                      component="button"
                      type="button"
                      className="papayai-sidenav-item"
                      data-route-id={id}
                      data-route-status={status}
                      aria-current={active === label ? "page" : undefined}
                      color="info"
                      icon={<Icon fontSize="small" />}
                      name={status === "unavailable" ? `${label} (Unavailable)` : label}
                      active={active === label}
                      onClick={() => onNavigate(label, mobile)}
                    />
                  );
                })}
              </List>
            </VuiBox>
          );
        })}
      </VuiBox>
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
