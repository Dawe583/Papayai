/*!
 * Vision UI Dashboard React source: src/examples/Cards/StatisticsCards/MiniStatisticsCard/index.js
 * Copyright 2021 Creative Tim. Licensed under the MIT License.
 */
import PropTypes from "prop-types";
import Grid from "@mui/material/Grid";
import Icon from "@mui/material/Icon";
import VuiBox from "../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../vendor/vision-ui/src/components/VuiTypography";
import VisionCard from "./VisionCard.jsx";

export default function MiniStatisticsCard({ bgColor, title, count, percentage, icon, direction, stat }) {
  return (
    <VisionCard data-home-stat={stat} borderRadius="xl" shadow="xxl" sx={{ padding: "17px" }}>
      <VuiBox>
        <Grid container alignItems="center">
          {direction === "left" && (
            <Grid item>
              <VuiBox
                bgColor="info"
                color="#fff"
                width="3rem"
                height="3rem"
                borderRadius="lg"
                display="flex"
                justifyContent="center"
                alignItems="center"
                shadow="md"
              >
                {icon.component}
              </VuiBox>
            </Grid>
          )}
          <Grid item xs={8}>
            <VuiBox ml={direction === "left" ? 2 : 0} lineHeight={1}>
              <VuiTypography
                variant="caption"
                color={bgColor === "white" ? "text" : "white"}
                opacity={bgColor === "white" ? 1 : 0.7}
                textTransform="capitalize"
                fontWeight={title.fontWeight}
              >
                {title.text}
              </VuiTypography>
              <VuiTypography variant="subtitle1" fontWeight="bold" color="white">
                {count}{" "}
                <VuiTypography variant="button" color={percentage.color} fontWeight="bold">
                  {percentage.text}
                </VuiTypography>
              </VuiTypography>
            </VuiBox>
          </Grid>
          {direction === "right" && (
            <Grid item xs={4}>
              <VuiBox
                bgColor="#0075FF"
                color="white"
                width="3rem"
                height="3rem"
                marginLeft="auto"
                borderRadius="lg"
                display="flex"
                justifyContent="center"
                alignItems="center"
                shadow="md"
              >
                <Icon fontSize="small" color="inherit">{icon.component}</Icon>
              </VuiBox>
            </Grid>
          )}
        </Grid>
      </VuiBox>
    </VisionCard>
  );
}

MiniStatisticsCard.defaultProps = {
  bgColor: "white",
  title: { fontWeight: "medium", text: "" },
  percentage: { color: "success", text: "" },
  direction: "right",
  stat: "",
};

MiniStatisticsCard.propTypes = {
  bgColor: PropTypes.oneOf(["white", "primary", "secondary", "info", "success", "warning", "error", "dark"]),
  title: PropTypes.shape({
    fontWeight: PropTypes.oneOf(["light", "regular", "medium", "bold"]),
    text: PropTypes.string,
  }),
  count: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  percentage: PropTypes.shape({
    color: PropTypes.oneOf(["primary", "secondary", "info", "success", "warning", "error", "dark", "white"]),
    text: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  }),
  icon: PropTypes.shape({ component: PropTypes.node.isRequired }).isRequired,
  direction: PropTypes.oneOf(["right", "left"]),
  stat: PropTypes.string,
};
