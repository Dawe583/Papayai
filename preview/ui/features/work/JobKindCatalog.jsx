import React from "react";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

export default function JobKindCatalog({ items, onChooseKind }) {
  return (
    <VuiBox component="section" aria-label="What we do" display="grid" gap={2} minWidth={0}>
      <VuiTypography component="h2" variant="h5" color="white" fontWeight="bold">
        What we do
      </VuiTypography>
      <VuiBox
        component="ul"
        display="grid"
        gridTemplateColumns={{ xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }}
        gap={2}
        sx={{ listStyle: "none", m: 0, p: 0 }}
      >
        {items.map(item => (
          <VuiBox
            component="li"
            key={item.value}
            display="grid"
            alignContent="start"
            gap={1.5}
            variant="gradient"
            bgColor="dark"
            borderRadius="lg"
            boxShadow="md"
            p={{ xs: 2, sm: 3 }}
            minWidth={0}
          >
            <VuiTypography component="h3" variant="h6" color="white" fontWeight="bold" sx={{ overflowWrap: "anywhere" }}>
              {item.label}
            </VuiTypography>
            <VuiTypography variant="body2" color="text" sx={{ overflowWrap: "anywhere" }}>
              {item.description}
            </VuiTypography>
            <VuiButton
              type="button"
              variant="outlined"
              color="info"
              aria-label={`Create ${item.label} job`}
              onClick={() => onChooseKind(item.value)}
              sx={{ minHeight: 44, width: "100%", justifyContent: "flex-start", textAlign: "left", textTransform: "none" }}
            >
              Create job
            </VuiButton>
          </VuiBox>
        ))}
      </VuiBox>
    </VuiBox>
  );
}
