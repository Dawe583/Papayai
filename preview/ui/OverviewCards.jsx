import Card from "@mui/material/Card";
import CircularProgress from "@mui/material/CircularProgress";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import MiniStatisticsCard from "examples/Cards/StatisticsCards/MiniStatisticsCard";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiTypography from "components/VuiTypography";
import colors from "assets/theme/base/colors";
import linearGradient from "assets/theme/functions/linearGradient";
import welcomeImage from "assets/images/cardimgfree.png";
import { IoDocumentText, IoMail, IoRocketSharp, IoWallet } from "react-icons/io5";

const metricIcons = { paid: IoWallet, runway: IoRocketSharp, jobs: IoDocumentText, pending: IoMail };
const publicLabels = {
  technika: "Technical",
  obsah: "Content",
  stranka: "On-page",
  schema: "Structured data",
  rychlost: "Performance",
  ai: "AI discoverability",
  obrazky: "Images",
};

function money(value) {
  return `${window.Etalon.data.cislo(value || 0)} Kč`;
}

function publicCopy(finding) {
  const card = window.Etalon.seoKarta;
  return card ? card.prelozNalez({ kod: finding.code, zavaznost: finding.severity, text: "" }).text : `Audit check ${finding.code}`;
}

export function MetricCard({ metric }) {
  const IconGlyph = metricIcons[metric.key];
  const value = metric.key === "paid"
    ? money(metric.value)
    : metric.key === "jobs" || metric.key === "pending"
      ? window.Etalon.data.cislo(metric.value)
      : metric.value;

  return (
    <Grid item xs={12} md={6} xl={3}>
      <VuiBox
        component="a"
        href={`#${metric.route}`}
        data-go={metric.route}
        data-overview-metric={metric.key}
        aria-label={`Open ${metric.label}`}
        sx={{ display: "block", color: "inherit", textDecoration: "none" }}
      >
        <MiniStatisticsCard
          title={{ text: metric.label, fontWeight: "regular" }}
          count={<span data-overview-value={metric.key}>{value}</span>}
          percentage={{ color: "text", text: "" }}
          icon={{ color: "info", component: <IconGlyph size="22px" color="white" /> }}
        />
      </VuiBox>
    </Grid>
  );
}

export function WelcomeCard({ date }) {
  return (
    <Card
      data-overview-welcome
      sx={() => ({
        height: "340px",
        py: "32px",
        backgroundImage: `url(${welcomeImage})`,
        backgroundSize: "cover",
        backgroundPosition: "50%",
      })}
    >
      <VuiBox height="100%" display="flex" flexDirection="column" justifyContent="space-between">
        <VuiBox>
          <VuiTypography color="text" variant="button" fontWeight="regular" mb="12px">
            {date}
          </VuiTypography>
          <VuiTypography color="white" variant="h3" fontWeight="bold" mb="18px">
            Your work, in one place.
          </VuiTypography>
          <VuiTypography color="text" variant="h6" fontWeight="regular" mb="auto">
            Keep jobs, money and next steps visible.
          </VuiTypography>
        </VuiBox>
        <VuiButton
          component="a"
          href="#zapis"
          data-go="zapis"
          variant="text"
          color="white"
          sx={{ alignSelf: "flex-start", px: 0 }}
        >
          Capture a note
        </VuiButton>
      </VuiBox>
    </Card>
  );
}

export function RunwayCard({ runway }) {
  const { info, gradients } = colors;
  const { cardContent } = gradients;

  return (
    <Card data-overview-runway sx={{ height: "340px" }}>
      <VuiBox display="flex" flexDirection="column">
        <VuiTypography variant="lg" color="white" fontWeight="bold" mb="4px">
          Runway
        </VuiTypography>
        <VuiTypography variant="button" color="text" fontWeight="regular" mb="20px">
          52-week model horizon
        </VuiTypography>
        <VuiBox sx={{ alignSelf: "center", justifySelf: "center", zIndex: "-1" }}>
          <VuiBox sx={{ position: "relative", display: "inline-flex" }}>
            <CircularProgress variant="determinate" value={runway.progress} size={170} color="info" />
            <VuiBox
              sx={{
                top: 0,
                left: 0,
                bottom: 0,
                right: 0,
                position: "absolute",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <VuiBox
                sx={{
                  background: info.main,
                  transform: "translateY(-50%)",
                  width: "50px",
                  height: "50px",
                  borderRadius: "50%",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <IoWallet size="30px" color="#fff" />
              </VuiBox>
            </VuiBox>
          </VuiBox>
        </VuiBox>
        <VuiBox
          sx={{
            width: "90%",
            padding: "18px 22px",
            display: "flex",
            justifyContent: "space-between",
            flexDirection: "row",
            height: "82px",
            mx: "auto",
            borderRadius: "20px",
            background: linearGradient(cardContent.main, cardContent.state, cardContent.deg),
            transform: "translateY(-90%)",
            zIndex: 1000,
          }}
        >
          <VuiTypography color="text" variant="caption" display="inline-block" fontWeight="regular">
            0
          </VuiTypography>
          <VuiBox flexDirection="column" display="flex" justifyContent="center" alignItems="center" sx={{ minWidth: "100px" }}>
            <VuiTypography color="white" variant="h4">{runway.hasBalance ? runway.value : "Unknown"}</VuiTypography>
            <VuiTypography color="text" variant="caption" fontWeight="regular">
              {runway.hasBalance ? runway.label.replace(" of runway", "") : "No balance"}
            </VuiTypography>
          </VuiBox>
          <VuiTypography color="text" variant="caption" display="inline-block" fontWeight="regular">
            52
          </VuiTypography>
        </VuiBox>
      </VuiBox>
    </Card>
  );
}

export function PublicSeoCard({ state }) {
  const snapshot = state.snapshot;
  const age = snapshot?.measured_at ? Math.floor((Date.now() - Date.parse(snapshot.measured_at)) / 86400000) : null;
  const freshness = age === null ? "Measurement time not recorded" : age > 14 ? "Stale measurement" : age > 8 ? "Update due" : "Recorded measurement";
  const score = snapshot?.state === "recorded";
  const loading = state.status === "loading";
  const findings = snapshot?.findings?.reduce((sum, finding) => sum + (Number(finding.count) || 0), 0) ?? null;
  const { gradients } = colors;
  const { cardContent, cardDark } = gradients;
  const circleSize = window.innerWidth >= 1024 ? 200 : window.innerWidth >= 768 ? 170 : 200;

  return (
    <Card
      data-public-seo-react
      aria-label="dsak.tech Website health"
      sx={{ height: "100%", scrollMarginTop: "110px", background: linearGradient(cardDark.main, cardDark.state, cardDark.deg) }}
    >
      <VuiBox sx={{ width: "100%" }}>
        <VuiBox display="flex" alignItems="center" justifyContent="space-between" mb="24px">
          <VuiBox>
            <VuiTypography variant="caption" color="text">dsak.tech</VuiTypography>
            <VuiTypography variant="lg" color="white" fontWeight="bold">Website health</VuiTypography>
          </VuiBox>
          <VuiTypography className="public-seo-status" variant="caption" color={state.status === "error" ? "warning" : "text"}>
            {state.status === "loading" ? "Updating" : state.status === "error" ? "Update failed" : ""}
          </VuiTypography>
        </VuiBox>
        <VuiBox
          display="flex"
          sx={({ breakpoints }) => ({
            flexDirection: "column",
            gap: "16px",
            justifyContent: "center",
            alignItems: "center",
            [breakpoints.up("md")]: { flexDirection: "row", justifyContent: "flex-start" },
          })}
        >
          <Stack
            direction="column"
            spacing="16px"
            width="100%"
            maxWidth="100%"
            sx={({ breakpoints }) => ({
              mr: "auto",
              [breakpoints.up("md")]: { width: "500px", maxWidth: "50%" },
              [breakpoints.only("xl")]: { width: "500px", maxWidth: "40%" },
            })}
          >
            {[
              { label: "Pages assessed", value: snapshot ? String(snapshot.coverage.measured_pages) : "No report" },
              { label: "Recorded findings", value: findings === null ? "No report" : window.Etalon.data.cislo(findings) },
            ].map((item) => (
              <VuiBox
                key={item.label}
                display="flex"
                p="20px 22px"
                flexDirection="column"
                sx={{
                  background: linearGradient(cardContent.main, cardContent.state, cardContent.deg),
                  borderRadius: "20px",
                  width: "100%",
                }}
              >
                <VuiTypography color="text" variant="button" fontWeight="regular" mb="5px">
                  {item.label}
                </VuiTypography>
                <VuiTypography color="white" variant="lg" fontWeight="bold">
                  {item.value}
                </VuiTypography>
              </VuiBox>
            ))}
          </Stack>
          <VuiBox className="public-seo-score-ring" sx={{ position: "relative", display: "inline-flex" }}>
            <CircularProgress
              variant="determinate"
              value={score ? snapshot.score : 0}
              size={circleSize}
              color="success"
              aria-label={score ? `Static audit score ${snapshot.score} out of 100` : "No public score recorded"}
            />
            <VuiBox
              sx={{
                top: 0,
                left: 0,
                bottom: 0,
                right: 0,
                position: "absolute",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <VuiBox display="flex" flexDirection="column" justifyContent="center" alignItems="center">
                <VuiTypography color="text" variant="button" mb="4px">Score</VuiTypography>
                <VuiTypography
                  data-public-score
                  color="white"
                  variant="d5"
                  fontWeight="bold"
                  mb="4px"
                  sx={({ breakpoints }) => ({ [breakpoints.only("xl")]: { fontSize: "32px" } })}
                >
                  {score ? `${snapshot.score}/100` : "No score"}
                </VuiTypography>
                <VuiTypography color="text" variant="button">
                  {score ? (age === null ? "Undated" : age > 14 ? "Stale" : age > 8 ? "Due" : "Recent") : snapshot?.state === "blocked" ? "Crawl blocked" : "No report"}
                </VuiTypography>
              </VuiBox>
            </VuiBox>
          </VuiBox>
        </VuiBox>
        {score && (
          <VuiTypography className="public-seo-status" variant="caption" color="text" display="block" mt={1}>
            {freshness}
          </VuiTypography>
        )}
        {snapshot && (
          <VuiTypography variant="caption" color="text" display="block" mt={2}>
            {snapshot.coverage.measured_pages} pages in the assessed sample. Content snapshot {snapshot.snapshot_date}.
          </VuiTypography>
        )}
        {state.status === "error" && (
          <VuiTypography role="status" className="public-seo-status" variant="caption" color="warning" display="block" mt={1}>
            Could not refresh. The last valid snapshot stays visible.
          </VuiTypography>
        )}
        <details className="public-seo-details">
          <summary>View public report</summary>
          <VuiBox mt={2}>
            {snapshot ? (
              <>
                <VuiTypography variant="caption" color="text" display="block">
                  Static HTML audit, not Google ranking. Only the assessed sample is covered. Proxies are not field Core Web Vitals.
                </VuiTypography>
                {snapshot.categories.map((category) => (
                  <VuiBox key={category.id} className="public-seo-category" data-public-category={category.id} display="flex" justifyContent="space-between" py={1}>
                    <VuiTypography variant="caption" color="white">{publicLabels[category.id]}{category.proxy ? " · Proxy" : ""}</VuiTypography>
                    <VuiTypography variant="caption" color="text">{category.score}/100</VuiTypography>
                  </VuiBox>
                ))}
                <VuiTypography variant="caption" color="text" display="block" mt={1}>
                  {snapshot.findings.slice(0, 3).map((finding) => `${publicCopy(finding)} · ${finding.count} finding${finding.count === 1 ? "" : "s"}`).join(" · ") || "No public findings recorded."}
                </VuiTypography>
                <VuiTypography variant="caption" color="text" display="block" mt={1}>
                  {snapshot.history.length < 2 ? "History needs at least two recorded measurements." : `${snapshot.history.length} historical measurements.`}
                </VuiTypography>
              </>
            ) : (
              <VuiTypography role="status" variant="caption" color="text" display="block">
                No public measurement is available.
              </VuiTypography>
            )}
            <VuiButton
              data-public-refresh
              aria-disabled={loading}
              aria-busy={loading}
              onClick={() => { if (!loading) window.Etalon.seoPublicFeed.refresh(); }}
              variant="outlined"
              color="white"
              sx={{ mt: 2, minHeight: 44 }}
            >
              {loading ? "Refreshing public report" : "Refresh public report"}
            </VuiButton>
          </VuiBox>
        </details>
      </VuiBox>
    </Card>
  );
}
