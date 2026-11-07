import React from "react";
import AccountCircleRounded from "@mui/icons-material/AccountCircleRounded";
import ArrowDownwardRounded from "@mui/icons-material/ArrowDownwardRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import ArrowUpwardRounded from "@mui/icons-material/ArrowUpwardRounded";
import DateRangeRounded from "@mui/icons-material/DateRangeRounded";
import DeleteRounded from "@mui/icons-material/DeleteRounded";
import DonutLargeRounded from "@mui/icons-material/DonutLargeRounded";
import EditRounded from "@mui/icons-material/EditRounded";
import HomeRounded from "@mui/icons-material/HomeRounded";
import KeyRounded from "@mui/icons-material/KeyRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import MoreVertRounded from "@mui/icons-material/MoreVertRounded";
import NotificationsRounded from "@mui/icons-material/NotificationsRounded";
import PersonRounded from "@mui/icons-material/PersonRounded";
import PriorityHighRounded from "@mui/icons-material/PriorityHighRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import SettingsRounded from "@mui/icons-material/SettingsRounded";

const ICONS = Object.freeze({
  account_circle: AccountCircleRounded,
  arrow_downward: ArrowDownwardRounded,
  arrow_forward: ArrowForwardRounded,
  arrow_upward: ArrowUpwardRounded,
  date_range: DateRangeRounded,
  delete: DeleteRounded,
  donut_large: DonutLargeRounded,
  edit: EditRounded,
  home: HomeRounded,
  key: KeyRounded,
  menu: MenuRounded,
  more_vert: MoreVertRounded,
  notifications: NotificationsRounded,
  person: PersonRounded,
  priority_high: PriorityHighRounded,
  search: SearchRounded,
  settings: SettingsRounded
});

export default function MaterialIcon({ children, ...props }) {
  if (React.isValidElement(children)) {
    return React.cloneElement(children, {
      ...props,
      className: ["material-icons-round", props.className].filter(Boolean).join(" "),
      "aria-hidden": true
    });
  }
  const name = String(children ?? "").trim();
  const Icon = ICONS[name];
  if (!Icon) throw new Error(`Unmapped pinned Vision icon: ${name || "<empty>"}`);
  return <Icon {...props} className={["material-icons-round", props.className].filter(Boolean).join(" ")} fontSize={props.fontSize || "inherit"} aria-hidden="true" />;
}
