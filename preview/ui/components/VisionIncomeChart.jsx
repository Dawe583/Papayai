/*!
 * Vision UI Dashboard React chart composition: src/examples/Charts/LineCharts/LineChart.js
 * Copyright 2021 Creative Tim. Licensed under the MIT License.
 */
import { useMemo } from "react";
import ReactApexChart from "react-apexcharts";

const currency = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export default function VisionIncomeChart({ rows }) {
  const months = Array.isArray(rows) ? rows : [];
  const series = useMemo(() => [{
    name: "Paid income",
    data: months.map(row => Number.isFinite(row.amount) ? row.amount : null),
  }], [months]);
  const options = useMemo(() => ({
    chart: { toolbar: { show: false } },
    tooltip: {
      theme: "dark",
      y: { formatter: value => `${currency.format(value)} CZK` },
    },
    dataLabels: { enabled: false },
    stroke: { curve: "smooth" },
    xaxis: {
      type: "category",
      categories: months.map(row => row.shortLabel || row.label),
      labels: { style: { colors: "#c8cfca", fontSize: "10px" } },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      labels: {
        style: { colors: "#c8cfca", fontSize: "10px" },
        formatter: value => currency.format(value),
      },
    },
    legend: { show: false },
    grid: { strokeDashArray: 5, borderColor: "#56577A" },
    fill: {
      type: "gradient",
      gradient: {
        shade: "dark",
        type: "vertical",
        shadeIntensity: 0,
        inverseColors: true,
        opacityFrom: 0.8,
        opacityTo: 0,
        stops: [],
      },
      colors: ["#0075FF", "#2CD9FF"],
    },
    colors: ["#0075FF", "#2CD9FF"],
  }), [months]);
  return (
    <div role="img" aria-label="Paid income by month chart" data-income-chart>
      <ReactApexChart type="area" series={series} options={options} width="100%" height={280} />
    </div>
  );
}
