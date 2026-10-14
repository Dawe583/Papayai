import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import BarChart from "examples/Charts/BarCharts/BarChart";
import LineChart from "examples/Charts/LineCharts/LineChart";
import { barChartOptionsDashboard } from "../../third_party/vision-ui-dashboard-react/src/layouts/dashboard/data/barChartOptions.js";
import { lineChartOptionsDashboard } from "../../third_party/vision-ui-dashboard-react/src/layouts/dashboard/data/lineChartOptions.js";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiProgress from "components/VuiProgress";
import VuiTypography from "components/VuiTypography";
import colors from "assets/theme/base/colors";
import linearGradient from "assets/theme/functions/linearGradient";
import { IoCall, IoDocumentText, IoGlobe, IoMail } from "react-icons/io5";

const quickIcons = { inbox: IoMail, calls: IoCall, radar: IoGlobe, pending: IoDocumentText };

function money(value) {
  return `${window.Etalon.data.cislo(value || 0)} Kč`;
}

export function RevenueChart({ model }) {
  const series = [{ name: "Paid income", data: model.revenue.map((item) => item.castka) }];
  const options = {
    ...lineChartOptionsDashboard,
    xaxis: {
      ...lineChartOptionsDashboard.xaxis,
      show: true,
      categories: model.revenue.map((item) => item.mesic),
      labels: { show: true, style: { colors: "#a0aec0", fontSize: "11px" } },
    },
    yaxis: {
      ...lineChartOptionsDashboard.yaxis,
      labels: { ...lineChartOptionsDashboard.yaxis.labels, style: { ...lineChartOptionsDashboard.yaxis.labels.style, fontSize: "11px" } },
    },
  };
  const total = model.revenue.reduce((sum, item) => sum + item.castka, 0);
  const hasRevenue = model.revenue.some((item) => item.castka !== 0);

  return (
    <Card data-overview-revenue>
      <VuiBox sx={{ height: "100%" }}>
        <VuiTypography variant="lg" color="white" fontWeight="bold" mb="5px">
          Sales Overview
        </VuiTypography>
        <VuiBox display="flex" alignItems="center" mb="40px">
          <VuiTypography variant="button" color="success" fontWeight="bold">
            {money(total)}{" "}
            <VuiTypography variant="button" color="text" fontWeight="regular">
              paid in the last six months
            </VuiTypography>
          </VuiTypography>
        </VuiBox>
        <VuiBox sx={{ height: "310px" }}>
          <LineChart key={series[0].data.join("|")} lineChartData={series} lineChartOptions={options} />
        </VuiBox>
        {!hasRevenue && (
          <VuiTypography variant="caption" color="text" display="block" mt={1}>
            No paid invoices in these months.
          </VuiTypography>
        )}
        <VuiButton component="a" href="#kasa" data-go="kasa" variant="text" color="white" sx={{ mt: 1 }}>
          Open cash
        </VuiButton>
      </VuiBox>
    </Card>
  );
}

export function WorkloadCard({ model }) {
  const days = model.agenda.days;
  const series = [{ name: "Events", data: days.map((day) => day.count) }];
  const options = {
    ...barChartOptionsDashboard,
    xaxis: {
      ...barChartOptionsDashboard.xaxis,
      show: true,
      categories: days.map((day) => day.day),
      labels: { show: true, style: { colors: "#a0aec0", fontSize: "11px" } },
    },
    yaxis: {
      ...barChartOptionsDashboard.yaxis,
      labels: { ...barChartOptionsDashboard.yaxis.labels, style: { ...barChartOptionsDashboard.yaxis.labels.style, fontSize: "11px" } },
    },
  };
  const { gradients } = colors;
  const { cardContent } = gradients;

  return (
    <Card data-overview-activity>
      <VuiBox>
        <VuiBox
          mb="24px"
          height="220px"
          sx={{
            background: linearGradient(cardContent.main, cardContent.state, cardContent.deg),
            borderRadius: "20px",
          }}
        >
          <BarChart key={series[0].data.join("|")} barChartData={series} barChartOptions={options} />
        </VuiBox>
        <VuiTypography variant="lg" color="white" fontWeight="bold" mb="5px">
          Upcoming work
        </VuiTypography>
        <VuiBox display="flex" alignItems="center" mb="32px">
          <VuiTypography variant="button" color="text" fontWeight="regular">
            {days.some((day) => day.count) ? "Events in the next seven days" : "Nothing scheduled in the next seven days"}
          </VuiTypography>
        </VuiBox>
        <Grid container spacing="24px">
          {model.quickLinks.map((item) => {
            const IconGlyph = quickIcons[item.key];
            return (
              <Grid item xs={6} md={3} key={item.key}>
                <VuiBox
                  component="a"
                  href={`#${item.route}`}
                  data-go={item.route}
                  data-overview-quick-link={item.key}
                  sx={{ display: "block", color: "inherit", textDecoration: "none" }}
                >
                  <Stack direction="row" spacing={{ sm: "10px", xl: "4px", xxl: "10px" }} mb="6px">
                    <VuiBox
                      bgColor="info"
                      display="flex"
                      justifyContent="center"
                      alignItems="center"
                      sx={{ borderRadius: "6px", width: "25px", height: "25px" }}
                    >
                      <IconGlyph color="#fff" size="12px" />
                    </VuiBox>
                    <VuiTypography color="text" variant="button" fontWeight="medium">
                      {item.label}
                    </VuiTypography>
                  </Stack>
                  <VuiTypography color="white" variant="lg" fontWeight="bold" mb="8px">
                    {window.Etalon.data.cislo(item.count)}
                  </VuiTypography>
                  <VuiProgress value={item.share} color="info" label={false} sx={{ background: "#2D2E5F" }} />
                </VuiBox>
              </Grid>
            );
          })}
        </Grid>
      </VuiBox>
    </Card>
  );
}
