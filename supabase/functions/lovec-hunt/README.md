# Lovec-hunt: Supabase Edge Function

Alternativa k GitHub Actions pro hledani zakazek. Actions jsou vychozi
cestou a bezi po kazdych ctyrech hodinach (`lovec.yml`); tahle funkce
je pro beh na pozkani nebo casteji, nez dovoli fronta Actions.

## Co dela

Sest portalu pres Serper (Jobs.cz, Freelance.cz, Welcome to the Jungle,
We Work Remotely, Remote OK, Upwork), dedupe otisku URL a titulky v
ramci behu, hodnoceni prvnich peti nalezu OpenRouterem modelem
`stealth/ox-alpha`. Vraci JSON s kandidaty. Nalezy NEZAPISUJE do
`nalezy.json` — ten zustava na Actions (zapisuje jedine `lovec`
workflow svym tajnym klicem, RLS to tak ma zamcene).

## Nasazeni, jednorazove

```
supabase functions deploy lovec-hunt
supabase secrets set SERPER_API_KEY=... OPENROUTER_API_KEY=...
```

## Volani

```
curl -s 'https://<projekt>.supabase.co/functions/v1/lovec-hunt' \
  -H 'Authorization: Bearer <anon key>'
```

## Casty beh

Supabase Dashboard, Database, Cron (pg_cron plus pg_net), napriklad
kazde 3 hodiny volat adresu vys. Nebo nech bezet Actions a tahle
funkce at je rucni spoustec.

## Pravidla Lovce plati i tady

Prazdno je uspech, surova data se neukladaji, do appky jdou jen
overene nalezy, jeden klic na beh. Model vraci verdikt, ne pravdu:
posudek je podklad pro cloveka, ne zapis do dat.
