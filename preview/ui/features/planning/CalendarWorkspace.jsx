import React, { useEffect, useState } from "react";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

export default function CalendarWorkspace({ agenda, onNavigate }) {
  const days = Array.isArray(agenda?.days) ? agenda.days : [];
  const events = Array.isArray(agenda?.events) ? agenda.events : [];
  const eventsByDate = new Map();

  for (const event of events) {
    const dateKey = typeof event?.dateKey === "string" && event.dateKey
      ? event.dateKey
      : typeof event?.date === "string" ? event.date : "";
    if (!dateKey) continue;
    const dayEvents = eventsByDate.get(dateKey) || [];
    dayEvents.push(event);
    eventsByDate.set(dateKey, dayEvents);
  }

  const dayGroups = days.map(day => ({
    day,
    events: eventsByDate.get(day.date) || []
  }));
  for (const [dateKey, dateEvents] of [...eventsByDate.entries()].sort(([left], [right]) => left.localeCompare(right))) {
    if (dayGroups.some(({ day }) => day.date === dateKey)) continue;
    dayGroups.push({
      day: { date: dateKey, label: dateEvents[0]?.date || dateKey, today: false },
      events: dateEvents
    });
  }

  const today = days.find(day => day.today)?.date || days[0]?.date || "";
  const dayRange = days.map(day => day.date).join("|");
  const [selectedDate, setSelectedDate] = useState(today);
  useEffect(() => setSelectedDate(today), [dayRange, today]);
  const selectedGroup = dayGroups.find(({ day }) => day.date === selectedDate) || dayGroups[0];

  return (
    <VuiBox component="section" role="region" aria-label="Calendar schedule" minWidth={0} display="grid" gap={2}>
      {!agenda ? (
        <VuiTypography role="status" variant="body2" color="text">
          Calendar data is unavailable.
        </VuiTypography>
      ) : (
        <>
          <VuiBox variant="gradient" bgColor="dark" borderRadius="xl" p={{ xs: 2, sm: 3 }} minWidth={0} display="grid" gap={2}>
            <VuiBox minWidth={0}>
              <VuiTypography component="h2" variant="button" color="white" fontWeight="bold">
                This week
              </VuiTypography>
              {agenda.rangeLabel && (
                <VuiTypography variant="caption" color="text" display="block" sx={{ overflowWrap: "anywhere" }}>
                  {agenda.rangeLabel}
                </VuiTypography>
              )}
            </VuiBox>
            <VuiBox
              component="div"
              role="group"
              aria-label="Days this week"
              display="grid"
              gap={1}
              minWidth={0}
              sx={{ gridTemplateColumns: { xs: "repeat(4, minmax(0, 1fr))", sm: "repeat(7, minmax(0, 1fr))" } }}
            >
              {days.map(day => {
                const dayEvents = eventsByDate.get(day.date) || [];
                const count = Number.isFinite(day.count) ? day.count : dayEvents.length;
                const selected = day.date === selectedDate;
                return (
                  <VuiButton
                    key={day.date || day.label}
                    type="button"
                    variant={selected ? "gradient" : "outlined"}
                    color="info"
                    aria-label={`${day.label}, ${count} ${count === 1 ? "event" : "events"}`}
                    aria-pressed={selected}
                    onClick={() => setSelectedDate(day.date)}
                    sx={{ minWidth: 0, minHeight: 64, px: 0.5, display: "flex", flexDirection: "column", lineHeight: 1.25 }}
                  >
                    <VuiTypography component="span" variant="caption" color={selected ? "white" : "text"}>
                      {day.weekday}
                    </VuiTypography>
                    <VuiTypography component="span" variant="h6" color="white" fontWeight="bold">
                      {day.dayOfMonth}
                    </VuiTypography>
                    <VuiTypography component="span" variant="caption" color={selected ? "white" : "text"}>
                      {count}
                    </VuiTypography>
                  </VuiButton>
                );
              })}
            </VuiBox>
          </VuiBox>
          {events.length === 0 && (
            <VuiTypography role="status" variant="body2" color="text">
              Nothing scheduled in this range.
            </VuiTypography>
          )}
          {selectedGroup && (
            <VuiBox
              component="section"
              role="region"
              aria-label="Selected day schedule"
              data-calendar-day={selectedGroup.day.date}
              variant="gradient"
              bgColor="dark"
              borderRadius="xl"
              p={{ xs: 2, sm: 3 }}
              minWidth={0}
              display="grid"
              gap={1}
            >
              <VuiBox display="flex" justifyContent="space-between" alignItems="baseline" gap={2} minWidth={0}>
                <VuiTypography component="h3" variant="button" color="white" fontWeight="bold" sx={{ overflowWrap: "anywhere" }}>
                  {selectedGroup.day.label}{selectedGroup.day.today ? " (Today)" : ""}
                </VuiTypography>
                <VuiTypography variant="caption" color="info" flexShrink={0}>
                  {selectedGroup.events.length} {selectedGroup.events.length === 1 ? "event" : "events"}
                </VuiTypography>
              </VuiBox>
              {selectedGroup.events.length ? (
                <VuiBox
                  component="ul"
                  role="list"
                  aria-label="Week agenda"
                  sx={{ listStyle: "none", p: 0, m: 0, minWidth: 0, width: "100%" }}
                >
                  {selectedGroup.events.map((event, index) => (
                    <VuiBox
                      component="li"
                      key={event.key || event.id || `${event.route || "event"}-${index}`}
                      data-calendar-event={event.key || event.id || `${event.route || "event"}-${index}`}
                      display="flex"
                      minWidth={0}
                      sx={{ borderTop: "1px solid rgba(255, 255, 255, 0.08)", py: 0.5 }}
                    >
                      <VuiButton
                        type="button"
                        variant="text"
                        color="info"
                        aria-label={event.title}
                        onClick={() => onNavigate?.(event.route, event.routeId)}
                        disabled={!event.route}
                        sx={{
                          width: "100%",
                          minWidth: 0,
                          minHeight: 48,
                          justifyContent: "flex-start",
                          alignItems: "flex-start",
                          px: 1,
                          py: 1,
                          textAlign: "left",
                          textTransform: "none",
                          whiteSpace: "normal",
                          overflowWrap: "anywhere"
                        }}
                      >
                        <VuiBox component="span" display="block" width="100%" minWidth={0} sx={{ textAlign: "left", overflowWrap: "anywhere" }}>
                          <VuiTypography component="span" variant="body2" color="white" display="block" sx={{ overflowWrap: "anywhere" }}>
                            {event.title}
                          </VuiTypography>
                          {event.detail && (
                            <VuiTypography component="span" variant="caption" color="text" display="block" sx={{ overflowWrap: "anywhere" }}>
                              {event.detail}
                            </VuiTypography>
                          )}
                        </VuiBox>
                      </VuiButton>
                    </VuiBox>
                  ))}
                </VuiBox>
              ) : (
                <VuiTypography role="status" variant="body2" color="text" display="block" mt={0.5}>
                  No events scheduled for this day.
                </VuiTypography>
              )}
            </VuiBox>
          )}
        </>
      )}
    </VuiBox>
  );
}
