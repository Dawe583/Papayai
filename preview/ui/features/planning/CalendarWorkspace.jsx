import React from "react";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const screenReaderOnly = {
  border: 0,
  clip: "rect(0, 0, 0, 0)",
  height: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
  width: "1px"
};

export default function CalendarWorkspace({ agenda, onNavigate }) {
  const days = Array.isArray(agenda?.days) ? agenda.days : [];
  const events = Array.isArray(agenda?.events) ? agenda.events : [];

  return (
    <VuiBox component="section" aria-label="Calendar schedule" minWidth={0} display="grid" gap={2}>
      {!agenda ? (
        <VuiTypography role="status" variant="body2" color="text">
          Calendar data is unavailable.
        </VuiTypography>
      ) : (
        <>
          <VuiTypography component="h2" variant="button" color="white" fontWeight="bold">
            This week
          </VuiTypography>
          <VuiBox
            component="ul"
            aria-label="Days this week"
            tabIndex={0}
            display="grid"
            gap={1}
            sx={{
              listStyle: "none",
              p: 0,
              m: 0,
              gridTemplateColumns: { xs: "repeat(7, minmax(4.5rem, 1fr))", md: "repeat(7, minmax(0, 1fr))" },
              overflowX: { xs: "auto", md: "visible" },
              overscrollBehaviorX: "contain"
            }}
          >
            {days.map(day => (
              <VuiBox
                component="li"
                key={day.date}
                aria-label={day.label}
                aria-current={day.today ? "date" : undefined}
                data-calendar-day={day.date}
                minWidth={0}
                sx={theme => ({
                  position: "relative",
                  p: 1,
                  textAlign: "center",
                  border: "1px solid",
                  borderColor: day.today ? theme.palette.primary.main : "rgba(255, 255, 255, 0.12)",
                  borderRadius: 2,
                  backgroundColor: day.today ? "rgba(255, 255, 255, 0.08)" : "rgba(255, 255, 255, 0.03)"
                })}
              >
                <VuiTypography component="span" variant="caption" color="text" display="block">
                  {day.weekday}
                </VuiTypography>
                <VuiTypography component="span" variant="h6" color="white" fontWeight="bold" display="block">
                  {day.dayOfMonth}
                </VuiTypography>
                <VuiTypography component="span" variant="caption" color="text" display="block">
                  {day.count === 0 ? "No events" : `${day.count} ${day.count === 1 ? "event" : "events"}`}
                </VuiTypography>
                <VuiTypography component="span" sx={screenReaderOnly}>
                  {day.label}
                </VuiTypography>
              </VuiBox>
            ))}
          </VuiBox>
          <VuiTypography component="h3" variant="button" color="white" fontWeight="bold" mt={1}>
            Scheduled events
          </VuiTypography>
          {agenda.empty || events.length === 0 ? (
            <VuiTypography role="status" variant="body2" color="text">
              Nothing scheduled this week.
            </VuiTypography>
          ) : (
            <VuiBox component="ul" aria-label="Scheduled events" sx={{ listStyle: "none", p: 0, m: 0 }}>
              {events.map((event, index) => (
                <VuiBox
                  component="li"
                  key={`${event.route}-${event.date}-${index}`}
                  display="flex"
                  alignItems="center"
                  gap={1}
                  sx={{ borderBottom: "1px solid rgba(255, 255, 255, 0.12)" }}
                >
                  <VuiButton
                    type="button"
                    variant="text"
                    color="info"
                    aria-label={event.title}
                    onClick={() => onNavigate?.(event.route)}
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      minHeight: 48,
                      justifyContent: "flex-start",
                      px: 1,
                      textAlign: "left",
                      textTransform: "none",
                      overflowWrap: "anywhere"
                    }}
                  >
                    {event.title}
                  </VuiButton>
                  <VuiTypography variant="caption" color="text" sx={{ flexShrink: 0, textAlign: "right" }}>
                    {event.date}
                  </VuiTypography>
                </VuiBox>
              ))}
            </VuiBox>
          )}
        </>
      )}
    </VuiBox>
  );
}
