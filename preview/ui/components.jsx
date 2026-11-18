/* D84 - sdelene komponenty pro vsechny obrazovky. Jeden design system. */
import React from "react";
import { Box, Card, CardContent, Chip, LinearProgress, Typography } from "@mui/material";
import { Inbox as InboxIcon } from "@mui/icons-material";
import "./components.css";

/* KPI karta - label, hodnota, volitelny hint. Hooky pro shoda/projdi. */
export function KpiCard({ label, value, hint, tone = "default" }) {
  return (
    <Card
      data-ui="metric-card"
      className={`d84-kpi d84-kpi--${tone}`}
      variant="outlined"
    >
      <CardContent>
        <Typography data-ui="metric-card-label" variant="caption" color="text.secondary" className="d84-kpi-label">
          {label}
        </Typography>
        <Typography
          data-ui="metric-card-value"
          variant="h1"
          className="d84-kpi-value"
          sx={{ fontVariantNumeric: "tabular-nums" }}
        >
          {value}
        </Typography>
        {hint ? (
          <Typography data-ui="metric-card-hint" variant="caption" color="text.secondary" className="d84-kpi-hint">
            {hint}
          </Typography>
        ) : null}
      </CardContent>
    </Card>
  );
}

/* Prázdný stav - jeden symbol, veta, volitelna akce. Hooky pro prazdno. */
export function EmptyState({ title, detail, action }) {
  return (
    <Box data-ui="empty-state" className="d84-empty" role="status">
      <InboxIcon className="d84-empty-icon" aria-hidden="true" />
      <Typography data-ui="empty-state-title" variant="h2" className="d84-empty-title">
        {title}
      </Typography>
      {detail ? (
        <Typography data-ui="empty-state-detail" variant="body2" color="text.secondary" className="d84-empty-detail">
          {detail}
        </Typography>
      ) : null}
      {action}
    </Box>
  );
}

/* Sekce s nadpisem */
export function Section({ title, children, action }) {
  return (
    <Box className="d84-section">
      <Box className="d84-section-head">
        <Typography variant="h2" component="h2">{title}</Typography>
        {action}
      </Box>
      {children}
    </Box>
  );
}

/* Jednoduchy seznam rádku - hook data-list-item */
export function DataList({ items, empty }) {
  if (!items || items.length === 0) return <EmptyState {...empty} />;
  return (
    <Box className="d84-list">
      {items.map((item, i) => (
        <Box data-ui="data-list-item" className="d84-list-item" key={item.id || i}>
          <Box className="d84-list-main">
            <Typography variant="body1">{item.title}</Typography>
            {item.subtitle ? (
              <Typography variant="caption" color="text.secondary">{item.subtitle}</Typography>
            ) : null}
          </Box>
          {item.value ? (
            <Typography variant="body1" className="d84-list-value" sx={{ fontVariantNumeric: "tabular-nums" }}>
              {item.value}
            </Typography>
          ) : null}
          {item.chip ? <Chip size="small" label={item.chip} /> : null}
        </Box>
      ))}
    </Box>
  );
}

/* Progress radek */
export function ProgressRow({ label, value, max = 100 }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <Box className="d84-progress">
      <Box className="d84-progress-head">
        <Typography variant="body2">{label}</Typography>
        <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums" }}>{pct}%</Typography>
      </Box>
      <LinearProgress variant="determinate" value={pct} className="d84-progress-bar" />
    </Box>
  );
}
