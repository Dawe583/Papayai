/* Vlna 16 - idle detection pro focus timer. Timer bezi na pozadi i kdyz
   freelancer odejde od pocitace, takze potrebujeme poznat, ze uzivatel
   nic nedela, a nabidnout signal. Ciste funkce bez zavislosti. */

/* Zhodnoti neaktivitu uzivatele.
   Vstup: lastActivityTs a nowTs v ms (Date.now() svet), thresholdMinutes
   v minutach (vychozi 10).
   Vystup: { idle, idleMinutes, thresholdExceeded }.
   Hranice je inkluzivni - presne threshold minut bez aktivity uz je idle. */
export function idleStatus(lastActivityTs, nowTs, thresholdMinutes = 10) {
  const last = Number(lastActivityTs);
  const now = Number(nowTs);
  const threshold = Number(thresholdMinutes) > 0 ? Number(thresholdMinutes) : 10;
  if (!Number.isFinite(last) || !Number.isFinite(now) || now <= last) {
    return { idle: false, idleMinutes: 0, thresholdExceeded: false };
  }
  const idleMinutes = Math.floor((now - last) / 60000);
  const exceeded = idleMinutes >= threshold;
  return { idle: exceeded, idleMinutes, thresholdExceeded: exceeded };
}
