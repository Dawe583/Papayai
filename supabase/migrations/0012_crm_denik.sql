-- ============================================================
-- Papayai, migrace 12: denik kontaktu (CRM, vlna 18).
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vlozit cely tenhle soubor a spustit.
-- Skript je IDEMPOTENTNI jako 0001 az 0011: tabulka je "create table
-- if not exists", sloupce "add column if not exists", indexy "create
-- index if not exists", zadny DROP nad stavajici tabulkou a zadny
-- zapis, ktery by neco prepsal. Jediny "drop" v souboru je drop
-- trigger a drop policy NA NOVE TABULCE aktivity tesne pred jejich
-- zalozenim, presne jako v 0007; nad stavajicimi tabulkami se
-- nedropuje nic. Druhy pruchod skonci ve stejnem stavu jako prvni.
--
-- PORADI JE TVRDE (docs/41-vlna18.md, oddil 6, bod 8): nejdriv nasadit
-- appku s VERZE 16 (preview/data.js), pak spustit tenhle soubor, pak
-- samostatny commit, ktery prida 'aktivity' do KOLEKCE_NAHORU a web
-- do PREVOD.klienti v preview/sklad.js. Kdyby se 'aktivity' pridaly
-- driv, rostla by fronta bez odeslani (vlna 15); kdyby web sel do
-- PREVOD driv, PostgREST odmitne cely radek klienta.
--
-- PROC VZNIKA
-- Do vlny 18 nemela appka kam zapsat hovor, schuzku ani mail: posledni
-- kontakt se skladal z posunu faze, faktury, nabidky a zapisu z Inboxu
-- (40-obchod.js, posledniKontakt), takze klient, se kterym se mluvilo
-- telefonem kazdy tyden, vypadal jako klient, ktery mlci pul roku.
-- Jedna tabulka aktivity nese vsech pet druhu (hovor, schuzka, mail,
-- poznamka, stav) a jeden radek na udalost. Rozhodnuto pro jednu
-- tabulku proti ctyrem (denik, leady, pripominky, web): lead je stav
-- na klientovi a pripominka je ukol s odkazem, viz dole.
--
-- Tvar radku drzi SLOUPCE_NAHORU.aktivity v preview/data.js. Sloupec,
-- ktery v ni chybi, se tise neodesle, a sloupec, ktery je v ni navic,
-- radek shodi; seznam tady a tam se porovnava skriptem ve scratchpadu
-- polozku po polozce, 4. 9. 2026: 12 sloupcu, 0 rozdilu.
--
-- CO SE TIM NEMENI
-- Zadny stavajici sloupec nemeni typ ani vychozi hodnotu, zadny radek
-- se neprepisuje. Oba pridane sloupce (klienti.web, ukoly.odkaz) jsou
-- nullable, takze radky, ktere uz v databazi lezi, zustavaji platne
-- a dostanou NULL; appka je cte jako prazdny retezec.
-- ============================================================

-- ============================================================
-- AKTIVITY: denik kontaktu
--
-- klient je jediny cizi klic a je "on delete set null": smazana karta
-- nema brat denik s sebou, hovor se stal, i kdyz karta uz neni. Tataz
-- uvaha jako u kontakty.klient z migrace 0007. zakazka, kontakt a zapis
-- jsou jen id bez omezeni: zakazka a zapis maji svou tabulku, ale
-- aktivita ma prezit i jejich smazani beze zmeny, a kontakt je osoba,
-- ktera se v appce maze bezne. NULL u vsech tri znamena "k zadne",
-- ne "nevi se" (odkaz typu odkaz v SLOUPCE_NAHORU posila prazdno
-- jako NULL, ne jako '').
--
-- druh je jeden z: hovor, schuzka, mail, poznamka, stav. Vycet drzi
-- appka (DRUHY_AKTIVITY v data.js), ne check constraint: sesty druh
-- za pul roku ma pribyt jednim radkem v appce, ne dalsi migraci.
-- smer je dovnitr, ven, nebo prazdno (poznamka a stav smer nemaji).
-- kdy a cas jsou zvlast: kdy je date, aby se dalo radit a indexovat,
-- cas je text HH:MM, protoze hovor v 9:05 a hovor v 16:40 tehoz dne
-- jsou dva radky a bez casu by na ose staly v nahodnem poradi.
-- dalsikrok a dalsikdy plni frontu "dnes obvolat" (D.dnesObvolat()).
-- ============================================================

create table if not exists public.aktivity (
  id        text primary key,
  klient    text references public.klienti(id) on delete set null,
  zakazka   text,
  kontakt   text,
  druh      text not null default 'poznamka',
  smer      text,
  kdy       date,
  cas       text,
  text      text,
  dalsikrok text,
  dalsikdy  date,
  zapis     text,
  kdo       text not null default '',
  data      jsonb not null default '{}'::jsonb,
  smazano   boolean not null default false,
  zmeneno   timestamptz not null default now()
);

comment on table public.aktivity is
  'Denik kontaktu u klienta: hovor, schuzka, mail, poznamka, zmena stavu. Jeden radek na udalost.';

comment on column public.aktivity.druh is
  'hovor, schuzka, mail, poznamka, stav. Vycet drzi appka, ne databaze.';

comment on column public.aktivity.smer is
  'dovnitr (klient se ozval), ven (ozval jsem se ja), NULL u poznamky a stavu.';

comment on column public.aktivity.zapis is
  'Id zapisu z Inboxu, ze ktereho aktivita vznikla. Osa ho pak nekresli podruhe.';

comment on column public.aktivity.dalsikdy is
  'Termin dalsiho kroku. Do dneska vcetne = radek ve fronte dnes obvolat.';

-- ============================================================
-- KLIENTI: web. UKOLY: odkaz.
--
-- klienti.web je https hostname bez cesty, NULL nebo prazdno je
-- "neznam". Tvar hlida webKlienta() v data.js. Tote pole cte SEO modul
-- (docs/42-seo.md), proto je to sloupec a ne klic v data jsonb.
--
-- ukoly.odkaz je 'kolekce:id' (sliby:s12, nabidky:n3): pripominka ke
-- slibu nebo k nabidce je ukol, ktery na ne ukazuje. Ctvrta tabulka
-- pripominek by nesla totez co ukoly a mela by vlastni obrazovku.
-- Lead NENI tabulka: je to klienti.stav (lead, klient, ztraceny),
-- sloupec klienti.stav stoji od migrace 0001 (0001_zaklad.sql:134).
-- ============================================================

alter table public.klienti add column if not exists web text;
alter table public.ukoly   add column if not exists odkaz text;

comment on column public.klienti.web is
  'Web klienta, https hostname bez cesty. NULL nebo prazdno znamena neznam.';

comment on column public.ukoly.odkaz is
  'Odkaz tvaru kolekce:id na slib nebo nabidku, ke ktere je ukol pripominkou. Prazdno = bez odkazu.';

-- ============================================================
-- SPOUSTEC NA CAS ZMENY
-- Funkce dotkni_se() stoji od 0001, tady se jen pripoji nova tabulka,
-- stejne jako v 0007.
-- ============================================================

do $$
begin
  execute 'drop trigger if exists dotkni_aktivity on public.aktivity';
  execute
    'create trigger dotkni_aktivity before insert or update on public.aktivity
     for each row execute function public.dotkni_se()';
end $$;

-- ============================================================
-- RYCHLOST
-- Osa klienta se pta na aktivity jednoho klienta pri kazdem rozbaleni
-- karty (klient), denik se radi podle dne (kdy) a fronta dnes obvolat
-- hleda vsechny radky s dalsikdy do dneska (dalsikdy). zmeneno je pro
-- stahovani rozdilu jako u kazde tabulky od 0001.
-- ============================================================

create index if not exists aktivity_klient   on public.aktivity (klient);
create index if not exists aktivity_kdy      on public.aktivity (kdy);
create index if not exists aktivity_dalsikdy on public.aktivity (dalsikdy);
create index if not exists aktivity_zmeneno  on public.aktivity (zmeneno);

-- ============================================================
-- ZAMKY
-- Provozni data: prihlaseny clen tymu smi vsechno, neprihlaseny nic.
-- Taz politika jako v 0001 a 0007, funkce je_nas() plati dal. Drop
-- policy je jen nad novou tabulkou aktivity, stavajicich tabulek se
-- nedotyka.
-- ============================================================

do $$
begin
  execute 'alter table public.aktivity enable row level security';
  execute 'drop policy if exists cte_aktivity on public.aktivity';
  execute 'drop policy if exists pis_aktivity on public.aktivity';
  execute
    'create policy cte_aktivity on public.aktivity for select
     using (public.je_nas())';
  execute
    'create policy pis_aktivity on public.aktivity for all
     using (public.je_nas()) with check (public.je_nas())';
end $$;
