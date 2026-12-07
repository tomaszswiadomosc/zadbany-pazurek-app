// Zadbany Pazurek — aplikacja uczestnika (Program 90 dni)
(() => {
const C = window.P90_CONFIG, W = window;
const sb = W.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
const DAY = 864e5;
const S = { user: null, profile: null, ev: [], tasks: new Set(), photos: [], drills: [], surveys: [], plans: [], notes: [], checkins: [] };
W.ZP_icons(); const IC = W.ZP_ICON;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ls = { get(k) { try { return localStorage.getItem("zp_" + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem("zp_" + k, v); } catch (e) {} } };

document.querySelectorAll(".trainer").forEach(e => e.textContent = C.TRAINER);
document.querySelectorAll(".appname").forEach(e => e.textContent = C.APP_NAME);
$("termsLink").href = C.TERMS_URL; $("privLink").href = C.PRIVACY_URL;
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
let installPrompt = null;
W.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installPrompt = e; });

function toast(m) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => t.hidden = true, 2800); }
const SCREENS = ["s-loading", "s-deleted", "s-noaccess", "s-login", "s-onboard", "s-safety", "s-q", "s-survey", "s-install", "s-photo1", "v-dzis", "v-higiena", "v-plan", "v-zapisz", "v-poslizg", "v-sos", "v-postep", "v-dziennik", "v-program", "v-profil", "v-cwiczenia"];
const NO_FAB = ["v-sos", "v-zapisz", "v-plan", "v-poslizg"];
function show(id) { SCREENS.forEach(s => $(s).hidden = s !== id); $("nav").hidden = !id.startsWith("v-") || id === "v-sos"; document.body.dataset.v = id; updUrgeFab(); scrollTo(0, 0); }
let urgeInView = false;
function updUrgeFab() { const id = document.body.dataset.v || ""; $("urgeFab").hidden = !id.startsWith("v-") || NO_FAB.includes(id) || (id === "v-dzis" && urgeInView); }
function fail(e) { console.error(e); toast("Coś poszło nie tak. Sprawdź internet i spróbuj ponownie."); }
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const dayRaw = () => W.P90_dayRaw(S.profile.start_date);
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const drillsToday = () => S.drills.filter(d => sameDay(d.t, Date.now()));
const activePlans = () => S.plans.filter(p => p.active);
function weekInfo() {
  const d = dayRaw();
  if (d > 90) { const mw = Math.ceil((d - 90) / 7); return { d, maint: true, week: 12 + mw, mw, task: W.P90_MAINT[(mw - 1) % W.P90_MAINT.length] }; }
  const week = Math.min(12, Math.ceil(d / 7)); return { d, maint: false, week, task: W.P90_PLAN[week - 1] };
}

// ---------- Wybór „chipów” ----------
const sel = {};
function fillChips(id, arr, values) { if (!$(id)) return; $(id).innerHTML = arr.map((x, i) => `<button class="chip" type="button" data-v="${esc(values ? values[i] : x)}">${esc(x)}</button>`).join(""); }
function bindChips(root) {
  root.querySelectorAll(".chips[data-group]").forEach(g => {
    const k = g.dataset.group, single = g.hasAttribute("data-single");
    sel[k] = single ? null : [];
    g.querySelectorAll(".chip").forEach(c => {
      c.setAttribute("aria-pressed", "false");
      c.onclick = () => {
        const v = c.dataset.v;
        if (single) { g.querySelectorAll(".chip").forEach(x => x.setAttribute("aria-pressed", "false")); c.setAttribute("aria-pressed", "true"); sel[k] = v; }
        else { const on = c.getAttribute("aria-pressed") !== "true"; c.setAttribute("aria-pressed", on); sel[k] = on ? [...sel[k], v] : sel[k].filter(x => x !== v); }
      };
    });
  });
}
function resetChips(root) { root.querySelectorAll(".chips[data-group]").forEach(g => { g.querySelectorAll(".chip").forEach(x => x.setAttribute("aria-pressed", "false")); sel[g.dataset.group] = g.hasAttribute("data-single") ? null : []; }); }
fillChips("chipsFingers", W.P90_FINGERS); fillChips("chipsEmo", W.P90_EMO); fillChips("chipsPlace", W.P90_PLACES); fillChips("chipsHelp", W.P90_HELPS);
fillChips("chipsNext", W.P90_NEXT); fillChips("eveHelp", W.P90_HELPS.filter(h => h !== "Nic"));
fillChips("svFreq", W.P90_FREQ, W.P90_FREQ.map((_, i) => i)); $("svFreq").dataset.group = "svFreq"; $("svFreq").setAttribute("data-single", "");
bindChips(document);

// ---------- Logowanie ----------
// Lista dostępu: do aplikacji wchodzą tylko osoby z listy (opłacone albo dodane przez trenera). Pilnuje tego też baza (bezpieczenstwo.sql).
// Gdy w bazie nie ma jeszcze funkcji (przed uruchomieniem dostep.sql), aplikacja działa jak dotąd.
async function accessCheck(rpc, args) {
  let r = await sb.rpc(rpc, args);
  if (r.error) { await new Promise(ok => setTimeout(ok, 800)); r = await sb.rpc(rpc, args); }
  // Przy awarii serwera nie wyrzucamy płacących (zapis i tak blokuje baza). Odpowiedź „nie” zawsze blokuje.
  return r.error ? true : r.data === true;
}
// Dostęp sprawdzany także w trakcie używania: po powrocie do aplikacji i co 10 minut
let lastAccess = 0;
async function recheckAccess(force) {
  if (!S.user || S.blocked || (!force && Date.now() - lastAccess < 120e3)) return;
  lastAccess = Date.now();
  const { data, error } = await sb.rpc("my_access");
  if (!error && data === false) { S.blocked = true; await sb.auth.signOut(); showNoAccess(); }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) recheckAccess(); });
setInterval(() => recheckAccess(true), 600e3);
function showNoAccess() {
  const u = C.LANDING_URL; const j = $("noaccessJoin");
  if (u) j.href = u; else j.hidden = true;
  show("s-noaccess");
}
$("noaccessBack").onclick = () => { S.blocked = false; $("loginForm").hidden = false; $("codeForm").hidden = true; show("s-login"); $("email").focus(); };
$("loginForm").onsubmit = async e => {
  e.preventDefault(); $("loginBtn").disabled = true;
  // Dostęp sprawdzamy dopiero po zalogowaniu (boot → my_access), żeby nikt z zewnątrz nie sprawdził, czy dany e-mail jest na liście.
  const { error } = await sb.auth.signInWithOtp({ email: $("email").value.trim(), options: { emailRedirectTo: location.origin + location.pathname } });
  $("loginBtn").disabled = false;
  if (error) return toast("Nie udało się wysłać e-maila: " + error.message);
  $("loginForm").hidden = true; $("codeForm").hidden = false; $("code").focus();
};
// Kod z e-maila: potrzebny na iPhonie, gdzie aplikacja z ekranu głównego nie widzi logowania z przeglądarki
$("codeForm").onsubmit = async e => {
  e.preventDefault(); $("codeBtn").disabled = true;
  const { error } = await sb.auth.verifyOtp({ email: $("email").value.trim(), token: $("code").value.replace(/\D/g, ""), type: "email" });
  $("codeBtn").disabled = false;
  if (error) return toast("Kod jest błędny albo wygasł. Sprawdź najnowszy e-mail lub wyślij nowy.");
};
$("codeBack").onclick = () => { $("codeForm").hidden = true; $("loginForm").hidden = false; $("code").value = ""; };

async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return !isStandalone() && !ls.get("install_seen") ? openInstall(true) : show("s-login");
  if (!(await accessCheck("my_access"))) { S.blocked = true; await sb.auth.signOut(); return showNoAccess(); }
  S.user = session.user;
  const { data: prof, error } = await sb.from("profiles").select("*").eq("id", S.user.id).maybeSingle();
  if (error) return fail(error);
  if (!prof || !prof.consent_health) return show("s-onboard");
  S.profile = prof;
  touchSeen();
  await loadData();
  nextStep();
}
// Ostatnia aktywność (do wiadomości po 3 dniach ciszy), najwyżej raz na godzinę
let lastTouch = 0;
function touchSeen() {
  if (!S.user || Date.now() - lastTouch < 3600e3) return;
  lastTouch = Date.now();
  sb.from("profiles").update({ last_seen: new Date().toISOString() }).eq("id", S.user.id).then(() => {}, () => {});
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.profile) touchSeen(); });
sb.auth.onAuthStateChange((ev, session) => {
  if (ev === "SIGNED_OUT") { S.user = null; S.profile = null; if (!S.deleted && !S.blocked) show("s-login"); }
  if (ev === "SIGNED_IN" && (!S.user || S.user.id !== session.user.id)) boot().catch(fail);
});

// Kolejne kroki dołączenia, potem aplikacja
function nextStep() {
  if (!S.profile.safety_ack_at) return openSafety(true);
  if (!S.profile.profil2_at && !ls.get("skip_q_" + S.user.id)) return openQ("onb");
  if (!S.surveys.some(s => s.checkpoint === 1)) return openSurvey(1, true);
  if (!isStandalone() && !ls.get("install_seen")) return openInstall();
  if (!S.photos.length && !ls.get("skip_photo1")) return show("s-photo1");
  go("dzis");
}

// ---------- Krok 1: dane i zgody ----------
$("onbForm").onsubmit = async e => {
  e.preventDefault();
  const by = +$("by").value, age = new Date().getFullYear() - by;
  if (age < 16) { $("ageMsg").textContent = "Program jest dla osób, które mają co najmniej 16 lat. Poproś rodzica o kontakt z trenerem."; $("ageMsg").style.color = "var(--warn)"; return; }
  const row = { id: S.user.id, email: S.user.email, first_name: $("fn").value.trim(), last_name: $("ln").value.trim(), birth_year: by, cuticles: $("cCut").checked,
    consent_health: $("cHealth").checked, consent_case_study: $("cCase").checked, consent_at: new Date().toISOString() };
  const { data, error } = await sb.from("profiles").upsert(row).select().single();
  if (error) return fail(error);
  S.profile = data; await loadData(); nextStep();
};

// ---------- Krok 2: bezpieczeństwo ----------
let safetyOnboarding = true;
function openSafety(onb) {
  safetyOnboarding = onb;
  $("safetyStep").textContent = onb ? "Krok 2 z 5" : "Informacja";
  $("safetyOk").textContent = onb ? "Rozumiem, chcę kontynuować" : "Wróć";
  show("s-safety");
}
$("safetyOk").onclick = async () => {
  if (!safetyOnboarding) return go("profil");
  const at = new Date().toISOString();
  const { error } = await sb.from("profiles").update({ safety_ack_at: at }).eq("id", S.user.id);
  if (error) return fail(error);
  S.profile.safety_ack_at = at; nextStep();
};
$("safetyInfo").onclick = e => { e.preventDefault(); openSafety(false); };

// ---------- Ankieta postępu ----------
let surveyCp = 1, surveyOnb = true;
function openSurvey(cp, onb) {
  surveyCp = cp; surveyOnb = onb;
  resetChips($("s-survey")); $("svUrge").value = 5; $("svUrgeV").textContent = 5; $("svShame").value = 5; $("svShameV").textContent = 5;
  $("surveyStep").textContent = onb ? "Krok 4 z 5" : `Ankieta · dzień ${cp}`;
  $("surveyH").textContent = cp === 1 ? "Gdzie jesteś na starcie" : `Jak jest po ${cp} dniach`;
  $("svLater").hidden = onb;
  show("s-survey");
}
$("svUrge").oninput = e => $("svUrgeV").textContent = e.target.value;
$("svShame").oninput = e => $("svShameV").textContent = e.target.value;
$("svSave").onclick = async () => {
  if (sel.svFreq === null) return toast("Zaznacz, ile razy dziennie obgryzasz");
  const row = { user_id: S.user.id, checkpoint: surveyCp, freq: +sel.svFreq, urge: +$("svUrge").value, shame: +$("svShame").value };
  const { data, error } = await sb.from("surveys").upsert(row).select().single();
  if (error) return fail(error);
  S.surveys = S.surveys.filter(s => s.checkpoint !== surveyCp).concat(data).sort((a, b) => a.checkpoint - b.checkpoint);
  toast("Dziękuję, zapisane");
  surveyOnb ? nextStep() : go("dzis");
};
$("svLater").onclick = () => go("dzis");
$("surveyGo").onclick = e => { e.preventDefault(); const cp = dueCheckpoint(); if (cp) openSurvey(cp, false); };
function dueCheckpoint() {
  const reached = W.P90_CHECKPOINTS.filter(c => c <= dayRaw()), cp = reached.at(-1);
  return cp && !S.surveys.some(s => s.checkpoint === cp) ? cp : null;
}

// ---------- Dodanie do ekranu (przed logowaniem albo jako dodatkowy krok) ----------
const SV = {
  dots: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  vdots: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
  inst: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 7v7M9 11l3 3 3-3"/></svg>'
};
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Messenger|musical_ly|Bytedance|TikTok/i.test(navigator.userAgent);
let installPre = false, installOs = isIOS ? "ios" : "and";
const instStep = (t, mock, extra) => `<li><div class="inst-t">${t}${extra ? `<small>${extra}</small>` : ""}</div>${mock ? `<div class="inst-mock">${mock}</div>` : ""}</li>`;
const pill = (ic, txt, cls) => `<span class="ipill ${cls || ""}">${ic ? `<i>${ic}</i>` : ""}${txt ? `<span>${txt}</span>` : ""}</span>`;
const iconMock = '<span class="iapp"><img src="icons/icon-192.png" alt=""><small>Zadbany Pazurek</small></span>';
function renderInstall() {
  $("installOs").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.os === installOs));
  const ios = installOs === "ios";
  $("installSteps").innerHTML = ios ? [
    instStep("Na dole ekranu, obok paska adresu, dotknij <b>···</b>", pill(SV.dots, "", "round"), "W starszym iPhonie od razu widzisz ikonę „Udostępnij”. Wtedy przejdź do kroku 2."),
    instStep("Dotknij <b>Udostępnij</b>", pill(SV.share, "Udostępnij")),
    instStep("Przewiń w dół i wybierz <b>Do ekranu głównego</b>", pill(SV.plus, "Do ekranu głównego", "wide"), "Nie widzisz? Dotknij „Pokaż więcej”."),
    instStep("W prawym górnym rogu dotknij <b>Dodaj</b>", pill("", "Dodaj", "txt")),
    instStep("Na ekranie telefonu pojawi się ikona. <b>Od teraz otwieraj aplikację z niej.</b>", iconMock)
  ].join("") : [
    instStep("W prawym górnym rogu Chrome dotknij <b>⋮</b>", pill(SV.vdots, "", "round")),
    instStep("Wybierz <b>Zainstaluj aplikację</b> albo <b>Dodaj do ekranu głównego</b>", pill(SV.inst, "Zainstaluj aplikację", "wide")),
    instStep("Potwierdź: <b>Zainstaluj</b>", pill("", "Zainstaluj", "txt")),
    instStep("Na ekranie telefonu pojawi się ikona. <b>Od teraz otwieraj aplikację z niej.</b>", iconMock)
  ].join("");
  $("installNow").hidden = ios || !installPrompt;
  $("installAfterTxt").textContent = ios
    ? "Zamknij teraz Safari i dotknij ikony Zadbany Pazurek na ekranie. Tam zalogujesz się kodem z e-maila."
    : "Dotknij ikony Zadbany Pazurek na ekranie telefonu. Jeśli aplikacja otworzy się tutaj, po prostu kontynuuj.";
}
function openInstall(pre) {
  installPre = !!pre;
  $("installStep").textContent = installPre ? "Zanim zaczniesz" : "Jeszcze jedno";
  const n = $("installInApp");
  if (IN_APP) { n.hidden = false; n.innerHTML = "<b>Otworzyłeś/aś link w aplikacji (Instagram, Facebook lub TikTok).</b> Stąd nie da się dodać ikony. Dotknij <b>···</b> w prawym górnym rogu i wybierz <b>„Otwórz w przeglądarce”</b> (na iPhonie: <b>„Otwórz w Safari”</b>). Potem wróć do tej instrukcji."; }
  else if (isIOS && /CriOS|FxiOS|EdgiOS/.test(navigator.userAgent)) { n.hidden = false; n.innerHTML = "Na iPhonie najprościej zrobić to w <b>Safari</b>. Skopiuj adres tej strony i wklej go w Safari."; }
  else n.hidden = true;
  $("installAfter").hidden = true; $("installDone").classList.remove("ghost"); $("installDone").textContent = "Dodałem/am, dalej"; $("installLater").textContent = "Zrobię to później";
  renderInstall(); show("s-install"); scrollTo(0, 0);
}
$("installOs").onclick = e => { const b = e.target.closest("[data-os]"); if (b) { installOs = b.dataset.os; renderInstall(); } };
$("installNow").onclick = async () => {
  if (!installPrompt) return;
  installPrompt.prompt(); try { await installPrompt.userChoice; } catch (e) {} installPrompt = null; renderInstall();
};
function installNext() { ls.set("install_seen", "1"); installPre ? show("s-login") : nextStep(); }
$("installDone").onclick = () => {
  if (installPre && $("installAfter").hidden) {
    $("installAfter").hidden = false; $("installDone").textContent = "Zaloguj się tutaj, w przeglądarce"; $("installDone").classList.add("ghost"); $("installLater").hidden = true;
    $("installAfter").scrollIntoView({ behavior: "smooth", block: "center" }); return;
  }
  $("installLater").hidden = false; installNext();
};
$("installLater").onclick = installNext;

// ---------- Krok 5: zdjęcia na start (lewa i prawa dłoń osobno) ----------
const HAND = { L: "lewa", P: "prawa" };
// Strona dłoni jest zapisana w nazwie pliku (…-lewa.jpg / …-prawa.jpg); starsze zdjęcia nie mają jej wcale.
function handOf(p) { const m = /-(lewa|prawa)\.jpg$/.exec(p.path || ""); return m ? m[1] : ""; }
const photo1 = { L: null, P: null };
function pickPhoto1(input, box, key, alt) {
  $(input).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    photo1[key] = await compress(f);
    $(box).querySelectorAll("img").forEach(i => i.remove());
    $(box).insertAdjacentHTML("beforeend", `<img alt="${alt}" src="${URL.createObjectURL(photo1[key])}">`);
    $("photo1Next").disabled = !(photo1.L && photo1.P);
  };
}
pickPhoto1("file1L", "ph1L", "L", "Lewa dłoń na start");
pickPhoto1("file1P", "ph1P", "P", "Prawa dłoń na start");
$("photo1Next").onclick = async () => {
  $("photo1Next").disabled = true;
  for (const k of ["L", "P"]) {
    if (!photo1[k]) continue;
    if (!(await uploadPhoto(photo1[k], HAND[k]))) { $("photo1Next").disabled = false; return; }
    photo1[k] = null;
  }
  go("dzis");
};
$("photo1Skip").onclick = () => { ls.set("skip_photo1", "1"); go("dzis"); };

// ---------- Dane ----------
async function loadData() {
  const since = new Date(Date.now() - 100 * DAY).toISOString(), uid = S.user.id;
  const r = await Promise.all([
    sb.from("episodes").select("*").eq("user_id", uid).gte("created_at", since).order("created_at"),
    sb.from("task_done").select("day").eq("user_id", uid),
    sb.from("photos").select("*").eq("user_id", uid).order("created_at"),
    sb.from("drills").select("*").eq("user_id", uid).gte("created_at", since).order("created_at"),
    sb.from("surveys").select("*").eq("user_id", uid).order("checkpoint"),
    sb.from("if_then_plans").select("*").eq("user_id", uid).order("created_at"),
    sb.from("day_notes").select("*").eq("user_id", uid).order("day"),
    sb.from("spotkania").select("*").eq("id", 1).maybeSingle(),
    sb.from("hygiene_done").select("day,item").eq("user_id", uid),
    sb.from("checkins").select("day,status").eq("user_id", uid)
  ]);
  S.checkins = r[9].error ? [] : r[9].data;
  S.hyg = new Set(r[8].error ? [] : r[8].data.map(x => x.day + ":" + x.item));
  S.meet = r[7].error ? null : r[7].data;
  const err = r.slice(0, 7).find(x => x.error); if (err) return fail(err.error);
  const withT = a => a.map(e => ({ ...e, t: new Date(e.created_at).getTime() }));
  S.ev = withT(r[0].data); S.tasks = new Set(r[1].data.map(x => x.day)); S.photos = r[2].data;
  S.drills = withT(r[3].data); S.surveys = r[4].data; S.plans = r[5].data; S.notes = r[6].data;
}
function compress(file) {
  return new Promise((res, rej) => {
    const img = new Image(); img.onerror = rej;
    img.onload = () => {
      const s = Math.min(1, 1000 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => b ? res(b) : rej(new Error("compress")), "image/jpeg", 0.8);
    };
    img.src = URL.createObjectURL(file);
  });
}
async function uploadPhoto(blob, hand) {
  const path = `${S.user.id}/${Date.now()}${hand ? "-" + hand : ""}.jpg`;
  const up = await sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) { fail(up.error); return false; }
  const { data, error } = await sb.from("photos").insert({ user_id: S.user.id, day: dayRaw(), path }).select().single();
  if (error) { fail(error); return false; }
  S.photos.push(data); toast("Zdjęcie zapisane"); return true;
}
async function signed(path) { const { data } = await sb.storage.from("photos").createSignedUrl(path, 3600); return data && data.signedUrl; }
async function logDrill(kind) {
  const { data, error } = await sb.from("drills").insert({ user_id: S.user.id, day: dayRaw(), kind }).select().single();
  if (error) { fail(error); return false; }
  S.drills.push({ ...data, t: new Date(data.created_at).getTime() }); return true;
}
async function addEpisode(row) {
  const { data, error } = await sb.from("episodes").insert({ user_id: S.user.id, ...row }).select().single();
  if (error) { fail(error); return null; }
  const e = { ...data, t: new Date(data.created_at).getTime() }; S.ev.push(e); return e;
}

// ---------- Higiena paznokci ----------
const HYG = [
  { id: "olejek", t: "Olejek na skórki", d: "Kropla na każdą skórkę, wmasuj. Rano i wieczorem." },
  { id: "krem", t: "Krem do rąk", d: "Po myciu rąk. Wmasuj też w paznokcie i skórki." },
  { id: "pilnik", t: "Pilnik zamiast zębów", d: "Sprawdź palcem brzegi. Co odstaje, wygładź pilnikiem." }
];
function renderHyg(d) {
  const n = HYG.filter(h => S.hyg.has(d + ":" + h.id)).length;
  $("hygCount").textContent = `${n} z 3`;
  $("hygList").innerHTML = HYG.map(h => `<label class="task hyg"><input type="checkbox" data-hyg="${h.id}"${S.hyg.has(d + ":" + h.id) ? " checked" : ""}><img src="grafiki/higiena/mini-${h.id}.jpg" alt=""><span><b>${h.t}</b><br><span class="small muted">${h.d}</span></span></label>`).join("");
  $("hygList").querySelectorAll("[data-hyg]").forEach(cb => cb.onchange = async () => {
    const on = cb.checked, item = cb.dataset.hyg, k = d + ":" + item;
    const r = on ? await sb.from("hygiene_done").upsert({ user_id: S.user.id, day: d, item })
                 : await sb.from("hygiene_done").delete().eq("user_id", S.user.id).eq("day", d).eq("item", item);
    if (r.error) { cb.checked = !on; return fail(r.error); }
    on ? S.hyg.add(k) : S.hyg.delete(k);
    const m = HYG.filter(h => S.hyg.has(d + ":" + h.id)).length;
    $("hygCount").textContent = `${m} z 3`;
    if (on && m === 3) toast("Higiena na dziś zrobiona");
  });
}

// ---------- Nawigacja ----------
let curV = "dzis", backV = "dzis";
const BACK_TXT = { dzis: "Wróć do Dziś", program: "Wróć do Programu", dziennik: "Wróć do Dziennika", postep: "Wróć do Postępu", profil: "Wróć do Profilu", cwiczenia: "Wróć do Ćwiczeń", higiena: "Wróć do Higieny" };
function setBack(v) { backV = BACK_TXT[v] ? v : "dzis"; $("impHome").textContent = BACK_TXT[backV]; }
function startPractice(k) { setBack(curV); sosPractice = true; show("v-sos"); openSos(k, true); }
const TAB_NAME = { dzis: "Dziś", program: "Programu", dziennik: "Dziennika", postep: "Postępu", profil: "Profilu", cwiczenia: "Ćwiczeń" };
function go(v) {
  if (v !== "sos") stopSos();
  const from = curV; curV = v;
  if (v === "sos" && from !== "sos") setBack(from);
  if (v === "higiena" && from !== "higiena") { const t = TAB_NAME[from] ? from : "dzis"; $("higBack").dataset.go = t; $("higBack").textContent = "‹ Wróć do " + TAB_NAME[t]; }
  if (v === "cwiczenia") $("cwBack").hidden = !(viaTool && from === "program");
  show("v-" + v);
  const tabV = v === "profil" ? "postep" : v;
  document.querySelectorAll(".tab").forEach(b => b.setAttribute("aria-current", b.dataset.go === tabV ? "page" : "false"));
  if (v === "dzis") renderDzis();
  if (v === "postep") renderPostep();
  if (v === "dziennik") renderDziennik();
  if (v === "program") renderProgram();
  if (v === "profil") renderProfil();
  if (v === "cwiczenia") renderEx();
  if (v === "sos" && !sosPractice) openImpuls();
}
let viaTool = false;
document.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g) { e.preventDefault(); sosPractice = false; viaTool = g.classList.contains("tool"); go(g.dataset.go); } });

// ---------- Mam impuls zawsze pod ręką ----------
$("urgeFab").onclick = () => { sosPractice = false; go("sos"); };
if ("IntersectionObserver" in W) new IntersectionObserver(es => { urgeInView = es[0].isIntersecting; updUrgeFab(); }).observe($("urgeBtn"));

// ---------- Dziś ----------
function renderDzis() {
  const wi = weekInfo(), d = wi.d, p = wi.task;
  if (wi.maint) {
    $("weekLbl").textContent = `Tryb utrzymania · tydzień ${wi.mw} · Cześć, ${S.profile.first_name}`;
    $("dayH").textContent = `Dzień ${d}`; $("phaseLbl").textContent = "Program 90 dni ukończony"; $("pct").textContent = "100%"; $("progBar").style.width = "100%";
  } else {
    $("weekLbl").textContent = `Tydzień ${wi.week} z 12 · Cześć, ${S.profile.first_name}`;
    $("dayH").textContent = d === 90 ? "Dzień 90. Meta!" : `Dzień ${d} z 90`;
    $("phaseLbl").textContent = p.phase; $("pct").textContent = Math.round(d / 90 * 100) + "%"; $("progBar").style.width = (d / 90 * 100) + "%";
  }
  $("taskLbl").textContent = wi.maint ? "Zadanie tygodnia · utrzymanie" : `Zadanie na tydzień ${wi.week}`;
  const w0 = d - ((d - 1) % 7), wdays = Array.from({ length: 7 }, (_, i) => w0 + i);
  const paintWk = () => { const n = wdays.filter(x => S.tasks.has(x)).length;
    $("taskWeek").innerHTML = wdays.map((x, i) => `<i class="${S.tasks.has(x) ? "on" : ""}${x === d ? " today" : ""}${x > d ? " fut" : ""}" title="Dzień ${x}">${i + 1}</i>`).join("") + `<span>${n} z 7 dni</span>`; };
  paintWk();
  $("taskT").textContent = p.title; $("taskD").textContent = p.text;
  $("taskDone").checked = S.tasks.has(d);
  $("taskDone").onchange = async e => {
    const on = e.target.checked;
    const r = on ? await sb.from("task_done").upsert({ user_id: S.user.id, day: d }) : await sb.from("task_done").delete().eq("user_id", S.user.id).eq("day", d);
    if (r.error) { e.target.checked = !on; return fail(r.error); }
    on ? S.tasks.add(d) : S.tasks.delete(d); if (on) toast("Zaliczone na dziś"); paintWk();
  };

  renderHyg(d);

  // Komunikaty
  const wb = $("weekBanner");
  if (d === 1) { wb.hidden = false; wb.textContent = "Dzień 1. Dziś obserwujesz i zapisujesz, bez oceniania. Zrób też pierwsze ćwiczenie dotyku."; }
  else if (d === 91) { wb.hidden = false; wb.textContent = "Ukończyłeś/aś Program 90 dni. Od dziś jedno zadanie na tydzień i zdjęcie raz w miesiącu."; }
  else if (!wi.maint && d % 7 === 1) { wb.hidden = false; wb.textContent = `Zaczynasz tydzień ${wi.week}: ${p.title}. ${p.phase}.`; }
  else wb.hidden = true;
  $("surveyBanner").hidden = !dueCheckpoint();
  const lastPhoto = S.photos.at(-1), every = wi.maint ? 30 : 7;
  $("photoBanner").hidden = !(d >= 7 && (!lastPhoto || d - lastPhoto.day >= every));

  renderDrills(wi); renderSupport(wi); renderMeet(); initPush();
  renderStreak(); renderCheckin(d); renderJa(); renderQd(d); renderDef();
  renderMilestone(d); renderSkin(d); renderExPick();
  const tips = W.P90_TIPS.slice(); if (S.profile.cuticles) tips.push("Skórki: wieczorem wmasuj krem lub olejek. Gładka skórka mniej kusi do skubania.");
  $("tip").textContent = tips[d % tips.length];
  $("installHint").hidden = isStandalone();
  $("installText").textContent = isIOS ? "W Safari dotknij ··· obok paska adresu, potem „Udostępnij”, „Do ekranu głównego” i „Dodaj”." : "W Chrome dotknij menu ⋮, potem „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”.";
}

function renderExPick() {
  const on = !S.profile.cwiczenie; $("exPick").hidden = !on; if (!on) return;
  const rec = Object.entries(W.P90_EX).filter(([, e]) => S.profile.typ && e.typy.includes(S.profile.typ)).map(([, e]) => e.name).slice(0, 2);
  $("exPickRec").hidden = !rec.length; $("exPickRec").innerHTML = rec.length ? `Na podstawie Twoich odpowiedzi polecam: <b>${rec.map(esc).join("</b> lub <b>")}</b>.` : "";
}

// ---------- Spotkanie na żywo (czas polski) ----------
function warsawNow() {
  const o = {}; new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date()).forEach(x => o[x.type] = x.value);
  return Date.UTC(+o.year, o.month - 1, +o.day, +o.hour, +o.minute); // „zegar ścienny” Warszawy zapisany jako UTC
}
function nextMeet(m) {
  if (!m || !m.dzien || !m.godzina || !m.link) return null;
  const now = warsawNow(), [h, mi] = m.godzina.split(":").map(Number), dur = (m.czas_min || 60) * 6e4;
  const today = Math.floor(now / DAY) * DAY;
  let cancelled = null;
  for (let k = 0; k < 21; k++) {
    const day = today + k * DAY, dow = (new Date(day).getUTCDay() + 6) % 7 + 1;
    if (dow !== m.dzien) continue;
    const start = day + (h * 60 + mi) * 6e4;
    if (start + dur < now) continue;
    if (m.odwolane && new Date(day).toISOString().slice(0, 10) === m.odwolane) { cancelled = day; continue; }
    return { start, k, live: now >= start - 10 * 6e4 && now <= start + dur, cancelled };
  }
  return null;
}
function renderMeet() {
  const n = nextMeet(S.meet); $("meetCard").hidden = !n; if (!n) return;
  const f = (t, o) => new Date(t).toLocaleDateString("pl-PL", { timeZone: "UTC", ...o });
  const dayTxt = n.k === 0 ? "Dziś" : n.k === 1 ? "Jutro" : f(n.start, { weekday: "long" }).replace(/^./, c => c.toUpperCase());
  const hm = new Date(n.start).toISOString().slice(11, 16);
  $("meetWhen").innerHTML = n.live ? `<b>Trwa teraz</b> · start ${hm}` : `<b>${dayTxt}, ${f(n.start, { day: "numeric", month: "long" })}</b> · godz. ${hm}`;
  if (n.cancelled) $("meetWhen").insertAdjacentHTML("beforeend", `<br><span class="small muted">Spotkanie ${f(n.cancelled, { day: "numeric", month: "long" })} jest odwołane.</span>`);
  $("meetTopic").hidden = !S.meet.temat; $("meetTopic").textContent = S.meet.temat ? "Temat: " + S.meet.temat : "";
  $("meetBtn").href = S.meet.link;
  $("meetCard").classList.toggle("live", n.live);
}

// ---------- Przypomnienia push (8:00, 13:00, 19:00) ----------
let pushChecked = false;
function b64u(s) { const p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, c => c.charCodeAt(0)); }
async function savePushSub(sub) {
  const j = sub.toJSON();
  const { error } = await sb.from("push_subs").upsert({ user_id: S.user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: "endpoint" });
  if (error) { console.error(error); pushErr = error.message || String(error); }
  return !error;
}
let pushErr = "";
// Subskrypcja z aktualnym kluczem VAPID. Gdy telefon ma starą (inny klucz), przepisuje ją na nowy.
function sameKey(sub) {
  try { const a = new Uint8Array(sub.options.applicationServerKey), b = b64u(C.VAPID_PUBLIC_KEY); return a.length === b.length && a.every((x, i) => x === b[i]); }
  catch (e) { return true; }
}
async function freshSub(reg, create) {
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub)) {
    const old = sub.endpoint;
    try { await sub.unsubscribe(); } catch (e) {}
    try { await sb.from("push_subs").delete().eq("endpoint", old); } catch (e) {}
    sub = null; create = true;
  }
  if (!sub && create) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(C.VAPID_PUBLIC_KEY) });
  return sub;
}
async function initPush() {
  if (pushChecked) return; pushChecked = true;
  const card = $("pushCard"), key = C.VAPID_PUBLIC_KEY;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (!key) return;
  const supported = "PushManager" in window && "Notification" in window && "serviceWorker" in navigator;
  // Przypomnienia już włączone na tym telefonie: przy każdym otwarciu dopisz telefon do bazy (gdyby wcześniej się nie zapisał)
  if (supported && Notification.permission === "granted") {
    try { const sub = await freshSub(await navigator.serviceWorker.ready, false); if (sub) { savePushSub(sub); return; } } catch (e) {}
  }
  if (ls.get("push_later") === "1") return;
  if (!supported) {
    if (ios && !standalone) { card.hidden = false; $("pushOn").hidden = true; $("pushIos").hidden = false; }
    return;
  }
  if (Notification.permission === "denied") return;
  card.hidden = false;
}
async function enablePush(btn) {
  btn.disabled = true;
  try {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") { toast("Bez zgody telefonu przypomnienia nie przyjdą. Możesz to zmienić w ustawieniach telefonu."); $("pushCard").hidden = true; return; }
    const reg = await navigator.serviceWorker.ready;
    const sub = await freshSub(reg, true);
    if (await savePushSub(sub)) { ls.set("push_later", "0"); toast(`Przypomnienia włączone: 8:00, 13:00 i ${S.profile.przyp_godz || 19}:00`); $("pushCard").hidden = true; renderPushState(); }
    else toast("Nie udało się zapisać przypomnień: " + pushErr);
  } catch (e) { console.error(e); toast("Ten telefon nie obsługuje przypomnień w tej przeglądarce."); }
  finally { btn.disabled = false; }
}
$("pushOn").onclick = () => enablePush($("pushOn"));
$("pushOn2").onclick = () => enablePush($("pushOn2"));
async function renderPushState() {
  const ok = "PushManager" in window && "Notification" in window && "serviceWorker" in navigator;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent);
  let on = false;
  if (ok && Notification.permission === "granted") { try { on = !!(await (await navigator.serviceWorker.ready).pushManager.getSubscription()); } catch (e) {} }
  $("pushState").textContent = on ? "Włączone" : "Wyłączone";
  $("pushOn2").hidden = on || !ok || Notification.permission === "denied";
  $("pushHint").textContent = on ? "Wyłączysz je w ustawieniach telefonu (Powiadomienia)."
    : !ok ? (ios ? "Na iPhonie otwórz aplikację z ikony na ekranie początkowym, żeby włączyć przypomnienia." : "Ta przeglądarka nie obsługuje przypomnień.")
    : Notification.permission === "denied" ? "Powiadomienia są zablokowane. Włącz je w ustawieniach telefonu dla tej aplikacji." : "";
}
$("pushLater").onclick = () => { ls.set("push_later", "1"); $("pushCard").hidden = true; };

// ---------- Filmy i instrukcje ----------
const FILMS = { dotyk: { t: "Dotyk zamiast zębów", d: "1:19" }, decoupling: { t: "Trik z uchem", d: "0:25" }, piesc: { t: "Pięść 60 sekund", d: "0:38" } };
let mediaBack = null;
function openMedia(title, html) {
  mediaBack = document.activeElement;
  $("mediaH").textContent = title; $("mediaBody").innerHTML = html; $("media").hidden = false;
  document.body.classList.add("noscroll"); $("mediaClose").focus();
}
function closeMedia() {
  $("mediaBody").querySelectorAll("video").forEach(v => v.pause());
  $("media").hidden = true; $("media").classList.remove("film"); $("mediaBody").innerHTML = ""; document.body.classList.remove("noscroll");
  if (mediaBack) try { mediaBack.focus(); } catch (e) {}
}
function openFilm(k) {
  const f = FILMS[k]; if (!f) return;
  openMedia(f.t, `<video src="filmy/${k}.mp4?v=2" poster="filmy/${k}.jpg?v=2" controls playsinline preload="auto"></video>`);
  $("media").classList.add("film");
  const v = $("mediaBody").querySelector("video");
  v.addEventListener("ended", closeMedia);
  // start od razu, w tym samym kliknięciu (iPhone pozwala wtedy grać z dźwiękiem)
  const pr = v.play(); if (pr && pr.catch) pr.catch(() => {});
}
function openPhotoHowto() {
  openMedia("Zdjęcie dłoni", `<img src="grafiki/jak-zrobic-zdjecie.jpg" alt="Jak zrobić zdjęcie dłoni: 1. telefon poziomo nad dłońmi, ok. 30 cm wyżej; 2. obie dłonie wierzchem do góry, palce lekko rozłożone, 10 paznokci widać; 3. dzienne światło z boku, bez lampy błyskowej; 4. to samo miejsce lub podobny kąt co tydzień."><img src="grafiki/jak-ustawic-telefon.jpg" alt="Jak ustawić telefon: A. poproś bliską osobę; B. sam: telefon na stosie książek ok. 30 cm, aparat wystaje poza krawędź, samowyzwalacz 10 s; C. sam, po jednej dłoni, 2 zdjęcia.">`);
}
const GUIDE_PDF = "pdf/suplementacja-i-odzywianie.pdf";
function openGuide() {
  openMedia("Suplementacja i odżywianie", `<div class="guide-wrap"><img class="guide-img" src="pdf/suplementacja-i-odzywianie.jpg" alt="Przewodnik: suplementacja i odżywianie, jedna strona"></div><p class="small muted">Dotknij strony, żeby ją powiększyć, i przesuwaj palcem. Zamykasz przyciskiem „✕ Zamknij” u góry.</p><button class="btn ghost" type="button" id="guideSave">Zapisz albo wydrukuj PDF</button>`);
  const gi = $("mediaBody").querySelector(".guide-img"); gi.onclick = () => gi.classList.toggle("zoom");
  $("guideSave").onclick = async () => {
    try {
      const blob = await (await fetch(GUIDE_PDF)).blob();
      const file = new File([blob], "Suplementacja-i-odzywianie.pdf", { type: "application/pdf" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Suplementacja i odżywianie" }); return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { if (e && e.name !== "AbortError") toast("Nie udało się zapisać pliku. Spróbuj jeszcze raz."); }
  };
}
$("mediaClose").onclick = closeMedia;
$("media").addEventListener("click", e => { if (e.target === $("media")) closeMedia(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("media").hidden) closeMedia(); });
document.addEventListener("click", e => {
  const f = e.target.closest("[data-film]"); if (f) { e.preventDefault(); openFilm(f.dataset.film); return; }
  const h = e.target.closest("[data-howto-photo]"); if (h) { e.preventDefault(); openPhotoHowto(); }
  const g = e.target.closest("[data-guide]"); if (g) { e.preventDefault(); openGuide(); }
});

// ---------- Pory dnia: rano 6–12, południe 12–18, wieczór 18–6 ----------
const SLOTS = [{ name: "Rano", hours: "6:00–12:00" }, { name: "Południe", hours: "12:00–18:00" }, { name: "Wieczór", hours: "18:00–24:00" }];
const SHIFT = 6 * 3600e3; // dzień „pór” zaczyna się o 6:00; noc do 6:00 należy do wieczoru
const slotDay = t => new Date(t - SHIFT).toDateString();
const slotOf = t => { const h = new Date(t - SHIFT).getHours(); return h < 6 ? 0 : h < 12 ? 1 : 2; };
function renderDrills(wi) {
  const now = Date.now(), cur = slotOf(now), today = slotDay(now), max = W.P90_DRILLS_PER_DAY;
  const mine = arr => arr.filter(x => slotDay(x.t) === today);
  const dr = mine(S.drills).filter(x => x.kind === "dotyk" || x.kind === "decoupling"), ev = mine(S.ev);
  const kinds = W.P90_drillKinds(wi.week);
  $("drillCount").textContent = `${Math.min(dr.length, max)} z ${max}`;
  const drillBtns = () => kinds.map(k => {
    const d = W.P90_DRILLS[k];
    const btns = k === "dotyk"
      ? `<button class="btn" type="button" data-drill-guide="dotyk">Prowadź mnie<span class="btn-sub">90 s</span></button><button class="btn ghost" type="button" data-drill="dotyk">Zrobiłem/am sam(a)</button>`
      : `<button class="btn" type="button" data-drill="decoupling">Zrobiłem/am serię 15 razy</button>`;
    return `<div class="stack" style="gap:8px"><b>${esc(d.name)}: ${esc(d.short)}</b><button class="btn ghost slim film-btn" type="button" data-film="${k}">▶ Zobacz film (${FILMS[k].d})</button><details><summary class="small">Jak to zrobić (tekst)</summary><p class="small">${esc(d.how)}</p></details><div class="row">${btns}</div></div>`;
  }).join("");
  const drillName = kinds.map(k => W.P90_DRILLS[k].name).join(" lub ");
  const SL_IC = ["sunrise", "sun", "moon"];
  $("slots").innerHTML = SLOTS.map((sl, i) => {
    const st = i < cur ? "past" : i === cur ? "now" : "future";
    const nEv = ev.filter(x => slotOf(x.t) === i).length, done = dr.some(x => slotOf(x.t) === i);
    const badge = done ? `<span class="slot-badge ok">✓ Zrobione</span>` : st === "now" ? `<span class="slot-badge now">Teraz</span>` : st === "past" ? `<span class="slot-badge">Za Tobą</span>` : `<span class="slot-badge">Przed Tobą</span>`;
    const obs = st === "future" ? `<p class="small muted">Obserwuj i zapisuj każdy moment.</p>`
      : `<div class="slot-row"><span class="small">Obserwacja: <b>${nEv}</b> ${nEv === 1 ? "zapis" : nEv > 1 && nEv < 5 ? "zapisy" : "zapisów"}</span>${st === "now" ? `<button class="btn ghost slim" type="button" data-go="zapisz">+ Zapisz</button>` : ""}</div>`;
    const ex = done ? `<p class="small">Ćwiczenie zrobione. Dobra robota.</p>`
      : st === "now" ? drillBtns()
      : st === "past" ? `<p class="small muted">Ćwiczenie pominięte. Nic się nie stało, zrób je w tej porze.</p>`
      : `<p class="small muted">Ćwiczenie: ${esc(drillName)}.</p>`;
    return `<div class="slot s${i} ${st}${done ? " done" : ""}"><div class="slot-h"><span class="slot-ic">${IC(SL_IC[i])}</span><b>${sl.name}</b><span class="small muted">${sl.hours}</span>${badge}</div>${obs}${ex}</div>`;
  }).join("");
  $("slots").querySelectorAll("[data-drill]").forEach(b => b.onclick = async () => {
    b.disabled = true;
    if (await logDrill(b.dataset.drill)) { toast(`Ćwiczenie zaliczone: ${SLOTS[slotOf(Date.now())].name.toLowerCase()}`); renderDzis(); }
    b.disabled = false;
  });
  $("slots").querySelectorAll("[data-drill-guide]").forEach(b => b.onclick = () => startPractice(b.dataset.drillGuide));
}

function canAddPlan() {
  const act = activePlans(); if (!act.length) return true;
  if (act.length >= 3) return false;
  return Date.now() - new Date(act.at(-1).created_at).getTime() >= 14 * DAY;
}
function renderPlans(wi) {
  const act = activePlans(), card = $("planCard");
  card.hidden = !act.length && wi.week < 2;
  $("planList").innerHTML = act.length
    ? act.map(p => `<div class="plan">Gdy ${esc(p.situation)}, wtedy ${esc(p.action)}. <a href="#" class="small" data-plan-edit="${p.id}">Zmień</a></div>`).join("")
    : `<p class="small">Ułóż pierwszy plan: w jakiej sytuacji co zrobisz zamiast obgryzania. To jedna z najlepiej zbadanych metod zmiany nawyku.</p>`;
  $("planAdd").hidden = !canAddPlan();
  $("planAdd").textContent = act.length ? "Dodaj kolejny" : "Ułóż plan";
  $("planList").querySelectorAll("[data-plan-edit]").forEach(a => a.onclick = e => { e.preventDefault(); openPlan(S.plans.find(p => p.id == a.dataset.planEdit)); });
}
$("planAdd").onclick = e => { e.preventDefault(); openPlan(null); };

function renderSupport(wi) {
  $("supportCard").hidden = !!S.profile.support_sent_at || wi.week > 2 || wi.maint;
  const upd = () => $("supMsg").textContent = W.P90_SUPPORT_MSG.replace("{imie}", $("supName").value.trim() || "…");
  $("supName").oninput = upd; upd();
}
$("supCopy").onclick = async () => {
  const txt = $("supMsg").textContent;
  try { await navigator.clipboard.writeText(txt); toast("Skopiowano. Wklej w SMS lub komunikatorze"); }
  catch (e) { const r = document.createRange(); r.selectNodeContents($("supMsg")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast("Zaznaczono tekst. Skopiuj go ręcznie"); }
};
$("supDone").onclick = async () => {
  const row = { support_name: $("supName").value.trim() || null, support_sent_at: new Date().toISOString() };
  const { error } = await sb.from("profiles").update(row).eq("id", S.user.id);
  if (error) return fail(error);
  Object.assign(S.profile, row); toast("Super. Wsparcie bliskiej osoby naprawdę pomaga"); renderDzis();
};

// ---------- Plan „jeśli… to…” ----------
let planEditing = null;
const PLACE_PHRASE = { "Kanapa / serial": "siedzę na kanapie przy serialu", "Telefon": "przeglądam telefon", "Praca / komputer": "pracuję przy komputerze", "Auto": "jadę autem", "Czekanie": "na coś czekam", "Nauka": "uczę się", "Łóżko": "leżę w łóżku" };
const EMO_ACC = { "Nuda": "nudę", "Frustracja": "frustrację", "Stres": "stres", "Lęk": "lęk", "Zmęczenie": "zmęczenie", "Niecierpliwość": "niecierpliwość", "Skupienie": "pełne skupienie" };
function topOf(arr) { const o = {}; arr.forEach(k => k && (o[k] = (o[k] || 0) + 1)); return Object.entries(o).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
function openPlan(edit) {
  planEditing = edit;
  const bit = S.ev.filter(e => e.kind === "bit"), places = topOf(bit.map(e => e.place)).filter(p => PLACE_PHRASE[p]), emos = topOf(bit.flatMap(e => e.emotions || []));
  const sugg = [];
  places.slice(0, 2).forEach((p, i) => sugg.push(PLACE_PHRASE[p] + (emos[i] || emos[0] ? ` i czuję ${EMO_ACC[emos[i] || emos[0]] || ""}` : "")));
  if (topOf(bit.flatMap(e => e.fingers || [])).some(f => f !== "Nic szczególnego")) sugg.push("wyczuwam palcem nierówny brzeg paznokcia");
  ["siedzę wieczorem na kanapie", "czuję stres w pracy", "czekam w kolejce lub na przystanku"].forEach(s => sugg.length < 4 && sugg.push(s));
  $("planHint").hidden = !places.length;
  $("planHint").textContent = places.length ? `Z Twoich zapisów: najczęściej obgryzasz w miejscu „${places[0]}”${emos[0] ? `, gdy czujesz: ${emos[0].toLowerCase()}` : ""}.` : "";
  $("pSitChips").innerHTML = [...new Set(sugg)].map(s => `<button class="chip" type="button">${esc(s)}</button>`).join("");
  $("pActChips").innerHTML = W.P90_IF_ACTIONS.map(s => `<button class="chip" type="button">${esc(s)}</button>`).join("");
  $("pSitChips").querySelectorAll(".chip").forEach(c => c.onclick = () => { $("pSit").value = c.textContent; prev(); });
  $("pActChips").querySelectorAll(".chip").forEach(c => c.onclick = () => { $("pAct").value = c.textContent; prev(); });
  $("pSit").value = edit ? edit.situation : ""; $("pAct").value = edit ? edit.action : ""; prev();
  show("v-plan");
}
const clean = s => s.trim().replace(/^(gdy|jeśli|jeżeli|kiedy)\s+/i, "").replace(/^(wtedy|to)\s+/i, "").replace(/[.,\s]+$/, "");
function prev() { $("pPreview").textContent = `Gdy ${clean($("pSit").value) || "…"}, wtedy ${clean($("pAct").value) || "…"}.`; }
$("pSit").oninput = prev; $("pAct").oninput = prev;
$("pSave").onclick = async () => {
  const situation = clean($("pSit").value), action = clean($("pAct").value);
  if (situation.length < 4 || action.length < 4) return toast("Uzupełnij obie części planu");
  if (/(^|\s)nie\s/i.test(action)) return toast("Napisz, co ZROBISZ, a nie czego nie zrobisz");
  if (planEditing) {
    const r = await sb.from("if_then_plans").update({ active: false }).eq("id", planEditing.id);
    if (r.error) return fail(r.error);
    planEditing.active = false;
  }
  const { data, error } = await sb.from("if_then_plans").insert({ user_id: S.user.id, situation, action }).select().single();
  if (error) return fail(error);
  S.plans.push(data); toast("Plan zapisany. Zobaczysz go też przy „Mam impuls”"); go("program");
};

// ---------- Zapisz ----------
$("urge").oninput = e => $("urgeV").textContent = e.target.value;
let lastSlip = null;
$("save").onclick = async () => {
  if (!sel.kind) return toast("Wybierz, co się stało");
  $("save").disabled = true;
  const kind = sel.kind;
  const e = await addEpisode({ kind, aware: sel.aware, emotions: sel.emo, fingers: sel.fingers, place: sel.place, urge: +$("urge").value, helps: sel.help });
  $("save").disabled = false; if (!e) return;
  resetChips($("v-zapisz")); $("urge").value = 5; $("urgeV").textContent = 5;
  if (kind === "bit") { lastSlip = e; resetChips($("v-poslizg")); $("nextOwn").value = ""; show("v-poslizg"); }
  else { toast("Zapisano. Brawo za powstrzymanie"); go("dzis"); }
};
$("slipSave").onclick = async () => {
  const txt = $("nextOwn").value.trim() || sel.next;
  if (txt && lastSlip) {
    const { error } = await sb.from("episodes").update({ next_time: txt }).eq("id", lastSlip.id);
    if (error) return fail(error);
    lastSlip.next_time = txt;
  }
  toast("Zapisane. Wracasz do gry"); go("dzis");
};
$("slipSkip").onclick = () => go("dzis");

// ---------- SOS ----------
let timer = null, wake = null, sosMethod = "oddech", sosPractice = false;
const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
function openSos(method, practice) {
  stopSos(); sosMethod = method; sosPractice = practice;
  const M = W.P90_SOS[method];
  $("sosH").textContent = M.label;
  impShow("impEx"); $("impStep").textContent = practice ? "Ćwiczenie na sucho" : "Krok 2 z 3 · ćwiczenie";
  $("sosOther").hidden = practice; $("sosOther").open = false;
  $("sosSeg").innerHTML = Object.entries(W.P90_SOS).filter(([k]) => k !== method).map(([k, m]) => `<button type="button" class="chip" data-m="${k}">${IC((W.P90_EX[k] || {}).icon || "hand")} ${esc(m.label)}</button>`).join("");
  $("sosSeg").querySelectorAll("button").forEach(b => b.onclick = () => openSos(b.dataset.m, false));
  $("sosIntro").textContent = M.intro;
  $("sosFilm").hidden = !FILMS[method]; $("sosFilm").dataset.film = method;
  const act = activePlans();
  $("sosPlan").hidden = practice || !act.length;
  $("sosPlan").innerHTML = act.map(p => `<b>Twój plan:</b> gdy ${esc(p.situation)}, wtedy ${esc(p.action)}.`).join("<br>");
  const breath = method === "oddech";
  $("box").hidden = !breath; $("timerBox").hidden = breath;
  $("cnt").textContent = 4; $("phase").textContent = "Gotowy/a?"; $("round").textContent = "";
  $("dot").style.transition = "none"; $("dot").style.left = "-12px"; $("dot").style.top = "-12px";
  if (!breath) { $("tCnt").textContent = M.steps[0].s; $("tText").textContent = M.steps[0].t; $("tBar").style.width = "0%"; }
  $("sosEnd").hidden = true; $("sosBtn").hidden = false; $("sosBtn").textContent = "Zacznij";
}
async function runSos() {
  stopSos(); $("sosEnd").hidden = true; $("sosBtn").textContent = "Zatrzymaj";
  try { wake = await navigator.wakeLock.request("screen"); } catch (e) {}
  let tick = 0;
  if (sosMethod === "oddech") {
    const PH = ["Wdech", "Zatrzymaj", "Wydech", "Zatrzymaj"], total = 64, box = $("box"), dot = $("dot");
    const step = () => {
      if (tick >= total) return finishSos();
      const ph = Math.floor(tick / 4) % 4, sec = tick % 4, Wd = box.clientWidth - 6, f = (sec + 1) / 4;
      const pos = [[f * Wd, 0], [Wd, f * Wd], [Wd - f * Wd, Wd], [0, Wd - f * Wd]][ph];
      dot.style.transition = "all 1s linear"; dot.style.left = (pos[0] - 12) + "px"; dot.style.top = (pos[1] - 12) + "px";
      $("phase").textContent = PH[ph]; $("cnt").textContent = 4 - sec; $("round").textContent = `Runda ${Math.floor(tick / 16) + 1} z 4`;
      vib(sec === 0 ? 150 : 40); tick++;
    };
    step(); timer = setInterval(step, 1000);
  } else {
    const steps = W.P90_SOS[sosMethod].steps, total = steps.reduce((a, s) => a + s.s, 0);
    const step = () => {
      if (tick >= total) return finishSos();
      let acc = 0, i = 0; while (tick >= acc + steps[i].s) { acc += steps[i].s; i++; }
      const left = steps[i].s - (tick - acc);
      $("tText").textContent = steps[i].t; $("tCnt").textContent = left; $("tBar").style.width = ((tick + 1) / total * 100) + "%";
      $("round").textContent = `Etap ${i + 1} z ${steps.length}`;
      if (tick === acc) vib(200);
      tick++;
    };
    step(); timer = setInterval(step, 1000);
  }
}
function stopSos() { clearInterval(timer); timer = null; $("sosBtn").textContent = "Zacznij"; try { wake && wake.release(); } catch (e) {} wake = null; }
async function finishSos() {
  stopSos(); vib([200, 100, 200]);
  if (sosMethod === "oddech") { $("phase").textContent = "Gotowe"; $("cnt").textContent = "✓"; } else { $("tCnt").textContent = "✓"; $("tText").textContent = "Gotowe"; }
  $("sosEnd").hidden = false; $("sosBtn").hidden = true;
  if (sosPractice) {
    const dk = { dotyk: "dotyk", ucho: "decoupling", piesc: "piesc", oddech: "oddech" }[sosMethod];
    if (dk) await logDrill(dk);
    const c = drillsToday().length;
    $("sosEndH").textContent = dk ? `Ćwiczenie zaliczone (${Math.min(c, W.P90_DRILLS_PER_DAY)} z ${W.P90_DRILLS_PER_DAY} dziś)` : "Ćwiczenie zrobione. Dobra robota";
    $("sosEndBtns").innerHTML = `<button class="btn" type="button" id="sosBack">${BACK_TXT[backV]}</button>`;
    $("sosBack").onclick = () => { sosPractice = false; go(backV); };
  } else {
    $("sosEndH").textContent = "Jak teraz impuls?";
    $("sosEndBtns").innerHTML = `<button class="btn" type="button" id="sosOk">Dalej</button><button class="btn ghost" type="button" id="sosAgain">Jeszcze raz</button>`;
    $("sosAgain").onclick = () => { $("sosBtn").hidden = false; runSos(); };
    $("sosOk").onclick = async () => {
      impShow("impHow");
    };
  }
}
$("sosBtn").onclick = () => {
  if (timer) { stopSos(); if (sosMethod === "oddech") $("phase").textContent = "Przerwano"; else $("tText").textContent = "Przerwano"; }
  else runSos();
};

// ---------- Postęp ----------
function hbars(el, obj) {
  const ent = Object.entries(obj).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5), max = Math.max(1, ...ent.map(x => x[1]));
  el.innerHTML = ent.map(([k, v]) => `<div class="hbar"><span>${esc(k)}</span><div class="t"><span style="width:${v / max * 100}%"></span></div><b>${v}</b></div>`).join("") || '<span class="small muted">Brak danych</span>';
}
// ---------- Kalendarz 90 dni ----------
function dayOfTs(t) { const s = new Date(S.profile.start_date + "T00:00:00"), d = new Date(t); d.setHours(0, 0, 0, 0); return Math.round((d - s) / DAY) + 1; }
// ---------- Skórki ----------
function renderSkin(d) {
  const on = !!S.profile.cuticles; $("skinCard").hidden = !on;
  if (on) $("skinTip").textContent = W.P90_SKORKI[(Math.max(1, Math.ceil(d / 7)) - 1) % W.P90_SKORKI.length];
}
$("cutToggle").onchange = async e => {
  const v = e.target.checked;
  const { error } = await sb.from("profiles").update({ cuticles: v }).eq("id", S.user.id);
  if (error) { e.target.checked = !v; return fail(error); }
  S.profile.cuticles = v; toast(v ? "Gotowe. Na ekranie Dziś masz wskazówki dla skórek." : "Wyłączone.");
};

// ---------- Kamienie milowe ----------
function progStats() {
  const today = Math.min(dayRaw(), 90), byDay = {};
  const mark = (d, k) => { if (d >= 1 && d <= 90) (byDay[d] = byDay[d] || {})[k] = 1; };
  S.ev.forEach(e => mark(dayOfTs(e.t), e.kind === "bit" ? "bit" : "act"));
  S.drills.forEach(e => mark(dayOfTs(e.t), "act")); S.tasks.forEach(d => mark(d, "act")); S.notes.forEach(n => mark(n.day, "act"));
  let ok = 0, best = 0, run = 0;
  for (let d = 1; d <= today; d++) { const x = byDay[d]; if (x && !x.bit) { ok++; run++; best = Math.max(best, run); } else run = 0; }
  return { ok, best, res: S.ev.filter(e => e.kind === "res").length, drills: S.drills.length };
}
const msKey = m => "ms_seen_" + S.user.id + "_" + m;
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function renderMilestone(d) {
  const m = [...W.P90_MILESTONES].reverse().find(x => d >= x.d && d <= x.d + (x.d === 90 ? 14 : 3));
  if (!m || lsGet(msKey(m.d))) return $("msCard").hidden = true;
  const st = progStats();
  $("msBadge").innerHTML = `${m.d}<small>DNI</small>`; $("msT").textContent = m.t; $("msB").textContent = m.b;
  $("msStats").textContent = `Dni bez obgryzania: ${st.ok} · najdłuższa seria: ${st.best} · powstrzymania: ${st.res} · ćwiczenia: ${st.drills}`;
  $("msBtns").innerHTML = (m.d >= 30 ? `<button class="btn ghost slim" type="button" id="msBa">Zobacz dłonie przed i po</button>` : "") +
    (m.d === 90 ? `<button class="btn slim" type="button" id="msDip">Pobierz dyplom</button>` : "");
  $("msCard").hidden = false;
  if ($("msBa")) $("msBa").onclick = openBeforeAfter;
  if ($("msDip")) $("msDip").onclick = diploma;
  $("msClose").onclick = () => { lsSet(msKey(m.d), "1"); $("msCard").hidden = true; };
}
// Pierwsze i ostatnie zdjęcie tej samej dłoni (gdy zdjęcia mają stronę dłoni)
function beforeAfterPair() {
  const all = S.photos.slice().sort((a, b) => a.day - b.day);
  for (const h of ["lewa", "prawa", ""]) {
    const list = all.filter(p => handOf(p) === h);
    if (list.length > 1 && list.at(-1).day > list[0].day) return [list[0], list.at(-1)];
  }
  const f = all[0], l = all.at(-1);
  return f && l && l.day > f.day ? [f, l] : [f, null];
}
async function openBeforeAfter() {
  const [first, last] = beforeAfterPair();
  if (!first || !last) { toast("Potrzebujesz co najmniej dwóch zdjęć. Dodaj dzisiejsze w zakładce Postęp."); return go("postep"); }
  const [a, b] = await Promise.all([signed(first.path), signed(last.path)]);
  openMedia("Twoje dłonie: przed i po", `<div class="ba"><figure><img src="${a}" alt="Dzień ${first.day}"><figcaption>Dzień ${first.day}</figcaption></figure><figure><img src="${b}" alt="Dzień ${last.day}"><figcaption>Dzień ${last.day}</figcaption></figure></div>`);
}
async function diploma() {
  const st = progStats(), name = [S.profile.first_name, S.profile.last_name].filter(Boolean).join(" ");
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 1350); grd.addColorStop(0, "#EAF5FC"); grd.addColorStop(1, "#FFFFFF"); g.fillStyle = grd; g.fillRect(0, 0, 1080, 1350);
  g.strokeStyle = "#0E92D6"; g.lineWidth = 10; g.strokeRect(40, 40, 1000, 1270);
  g.textAlign = "center"; g.fillStyle = "#0E92D6"; g.font = "600 34px Arial"; g.fillText("ZADBANY PAZUREK · PROGRAM 90 DNI", 540, 170);
  g.fillStyle = "#0E2A44"; g.font = "800 96px Arial"; g.fillText("DYPLOM", 540, 330);
  g.font = "400 38px Arial"; g.fillStyle = "#4B6178"; g.fillText("dla", 540, 420);
  g.fillStyle = "#0E2A44"; g.font = "700 70px Arial"; g.fillText(name || "Uczestnika programu", 540, 520);
  g.fillStyle = "#4B6178"; g.font = "400 38px Arial";
  ["za ukończenie 90 dni pracy", "z nawykiem obgryzania"].forEach((t, i) => g.fillText(t, 540, 620 + i * 52));
  g.fillStyle = "#0E92D6"; g.font = "800 120px Arial"; g.fillText(String(st.ok), 540, 860);
  g.fillStyle = "#0E2A44"; g.font = "600 38px Arial"; g.fillText("dni bez obgryzania", 540, 920);
  g.fillStyle = "#4B6178"; g.font = "400 32px Arial"; g.fillText(`najdłuższa seria: ${st.best} · powstrzymania: ${st.res}`, 540, 990);
  g.fillText(new Date().toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" }), 540, 1120);
  g.fillStyle = "#0E2A44"; g.font = "700 36px Arial"; g.fillText("Tomasz Świadomość", 540, 1210);
  const blob = await new Promise(r => c.toBlob(r, "image/png")), file = new File([blob], "dyplom-zadbany-pazurek.png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: "Mój dyplom Zadbany Pazurek" }); return; } catch (e) { if (e.name === "AbortError") return; } }
  const url = URL.createObjectURL(blob);
  openMedia("Twój dyplom", `<img src="${url}" alt="Dyplom" style="width:100%;border-radius:12px"><p class="small muted">Przytrzymaj obrazek, żeby go zapisać.</p><a class="btn" href="${url}" download="dyplom-zadbany-pazurek.png">Zapisz dyplom</a>`);
}

function renderCal() {
  const today = dayRaw(), info = {};
  const add = (d, k) => { if (d < 1 || d > 90) return; (info[d] = info[d] || { bit: 0, res: 0, drill: 0, task: 0, note: 0, act: 0 }); info[d][k]++; info[d].act++; };
  S.ev.forEach(e => add(dayOfTs(e.t), e.kind === "bit" ? "bit" : "res"));
  S.drills.forEach(e => add(dayOfTs(e.t), "drill"));
  S.tasks.forEach(d => add(d, "task"));
  S.notes.forEach(n => add(n.day, "note"));
  const state = d => d > today ? "fut" : !info[d] ? "none" : info[d].bit ? "bad" : "ok";
  const fmt = d => new Date(new Date(S.profile.start_date + "T00:00:00").getTime() + (d - 1) * DAY + 3e6).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
  const phases = [["Faza 1 · Świadomość", 1, 4], ["Faza 2 · Zastępowanie", 5, 8], ["Faza 3 · Utrwalenie", 9, 13]];
  let html = "";
  for (const [name, w1, w2] of phases) {
    html += `<div class="cal-phase">${name}</div>`;
    for (let w = w1; w <= w2; w++) {
      html += `<div class="cal-row"><span class="cal-w">T${w}</span>`;
      for (let i = 1; i <= 7; i++) {
        const d = (w - 1) * 7 + i;
        if (d > 90) { html += `<span class="cal-x"></span>`; continue; }
        const st = state(d);
        html += `<button type="button" class="cal-d c-${st}${d === today ? " is-today" : ""}" data-d="${d}" aria-label="Dzień ${d}">${d === 90 ? "🏁" : d}</button>`;
      }
      html += `</div>`;
    }
  }
  $("cal").innerHTML = html;
  const wi = weekInfo(), cur = Math.min(today, 90);
  $("calDay").textContent = today > 90 ? "Program ukończony" : `Dzień ${today} z 90`;
  $("calStage").textContent = today > 90 ? "Jesteś w trybie utrzymania. Brawo za 90 dni." : `${W.P90_PLAN[wi.week - 1].phase} · tydzień ${wi.week}: ${W.P90_PLAN[wi.week - 1].title}`;
  const show1 = d => {
    const x = info[d], st = state(d);
    $("cal").querySelectorAll(".cal-d").forEach(b => b.classList.toggle("sel", +b.dataset.d === d));
    $("calInfo").textContent = st === "fut" ? `Dzień ${d} (${fmt(d)}) jeszcze przed Tobą.` :
      !x ? `Dzień ${d} (${fmt(d)}): brak zapisów.` :
      `Dzień ${d} (${fmt(d)}): obgryzienia ${x.bit}, powstrzymania ${x.res}, ćwiczenia ${x.drill}${x.task ? ", zadanie odhaczone" : ""}.`;
  };
  $("cal").querySelectorAll(".cal-d").forEach(b => b.onclick = () => show1(+b.dataset.d));
  show1(cur);
  let ok = 0, best = 0, run = 0;
  for (let d = 1; d <= cur; d++) { if (state(d) === "ok") { ok++; run++; best = Math.max(best, run); } else run = 0; }
  $("calSum").textContent = `Dni bez obgryzania: ${ok} · najdłuższa seria: ${best} ${best === 1 ? "dzień" : "dni"} · obecna seria: ${run} ${run === 1 ? "dzień" : "dni"}`;
}

async function renderPostep() {
  renderCal(); renderStreakPostep();
  const bit = S.ev.filter(e => e.kind === "bit"), now = new Date(); now.setHours(0, 0, 0, 0);
  let mx = 1; const days = [];
  for (let i = 13; i >= 0; i--) { const d = now.getTime() - i * DAY, b = bit.filter(e => sameDay(e.t, d)).length, r = S.ev.filter(e => e.kind === "res" && sameDay(e.t, d)).length; days.push([b, r]); mx = Math.max(mx, b + r); }
  $("bars").innerHTML = days.map(([b, r]) => `<div title="${b} obgryzione, ${r} powstrzymane"><i class="b" style="height:${b / mx * 100}%"></i><i class="r" style="height:${r / mx * 100}%"></i></div>`).join("");

  const emo = {}, place = {}, fing = {}, time = { "Rano 5–11": 0, "Dzień 11–17": 0, "Wieczór 17–22": 0, "Noc 22–5": 0 };
  bit.forEach(e => { (e.emotions || []).forEach(x => emo[x] = (emo[x] || 0) + 1); (e.fingers || []).forEach(x => fing[x] = (fing[x] || 0) + 1); if (e.place) place[e.place] = (place[e.place] || 0) + 1; time[W.P90_partOfDay(e.t)]++; });
  hbars($("emoBars"), emo); hbars($("timeBars"), time); hbars($("fingerBars"), fing);
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
  const te = top(emo), tp = top(place), tt = top(time), tf = top(fing);
  let ins = bit.length >= 5
    ? `Najczęściej obgryzasz ${W.P90_WHEN[tt[0]]}${tp ? `, w miejscu „${tp[0]}”` : ""}${te ? `, gdy czujesz: ${te[0].toLowerCase()}` : ""}. Właśnie tam przygotuj swój zestaw ratunkowy i plan „jeśli… to…”.`
    : "Zapisz co najmniej 5 momentów, a pokażę Ci Twój wzorzec.";
  if (bit.length >= 5 && tf && tf[0] !== "Nic szczególnego") ins += ` Często zaczyna się od palców („${tf[0].toLowerCase()}”), więc trzymaj pilnik zawsze pod ręką i paznokcie krótko.`;
  $("insight").textContent = ins;

  const aw = S.ev.filter(e => e.aware), pre = aw.filter(e => e.aware !== "po").length;
  $("aware").textContent = aw.length ? `W ${Math.round(pre / aw.length * 100)}% zapisów zauważyłeś/aś nawyk przed lub w trakcie. Cel fazy 1: 70%.` : "Brak danych. Zaznaczaj przy zapisie, kiedy zauważyłeś/aś nawyk.";
  const wk = S.drills.filter(x => x.t >= Date.now() - 7 * DAY).length;
  $("drillSum").textContent = `Ćwiczenia na sucho: ${S.drills.length} od startu, ${wk} w ostatnich 7 dniach (cel: 21 w tygodniu).`;

  const sv = S.surveys;
  if (!sv.length) $("svTable").innerHTML = '<span class="small muted">Brak odpowiedzi.</span>';
  else {
    const rows = sv.map(s => `<tr><td>Dzień ${s.checkpoint}</td><td>${esc(W.P90_FREQ[s.freq])}</td><td>${s.urge}/10</td><td>${s.shame}/10</td></tr>`).join("");
    let change = "";
    if (sv.length >= 2) {
      const a = sv[0], b = sv.at(-1), du = a.urge - b.urge, ds = a.shame - b.shame;
      change = `<p class="small">Od startu: siła chęci ${du > 0 ? "spadła o " + du : du < 0 ? "wzrosła o " + (-du) : "bez zmian"}, wstyd ${ds > 0 ? "spadł o " + ds : ds < 0 ? "wzrósł o " + (-ds) : "bez zmian"} (w skali 0–10).</p>`;
    }
    $("svTable").innerHTML = `<div class="tablewrap"><table><thead><tr><th>Kiedy</th><th>Dziennie</th><th>Chęć</th><th>Wstyd</th></tr></thead><tbody>${rows}</tbody></table></div>${change}`;
  }

  const capt = p => `Dzień ${p.day}${handOf(p) ? " · " + handOf(p) : ""}`;
  $("phAllWrap").hidden = S.photos.length < 2;
  if (S.photos.length >= 2) {
    const { data } = await sb.storage.from("photos").createSignedUrls(S.photos.map(p => p.path), 3600);
    $("phAll").innerHTML = S.photos.map((p, i) => `<figure><img alt="Dłonie, ${capt(p)}" src="${(data && data[i] && data[i].signedUrl) || ""}"><figcaption>${capt(p)}</figcaption></figure>`).join("");
  }
  // Kafelki: dzisiejsze zdjęcie danej dłoni, jeśli już jest
  const today = dayRaw();
  for (const [k, h] of [["L", "lewa"], ["P", "prawa"]]) {
    const box = $("ph" + k); box.querySelectorAll("img,.ph-cap").forEach(i => i.remove());
    const p = S.photos.filter(x => handOf(x) === h && x.day === today).at(-1);
    if (p) { const u = await signed(p.path); if (u) box.insertAdjacentHTML("beforeend", `<img alt="${h} dłoń, dzień ${p.day}" src="${u}"><span class="ph-cap">${h[0].toUpperCase() + h.slice(1)} dłoń · dziś ✓</span>`); }
  }
  const [a, b] = beforeAfterPair(); $("phCompare").hidden = !(a && b);
}
for (const [k, h] of [["L", "lewa"], ["P", "prawa"]]) {
  $("file" + k).onchange = async e => { const f = e.target.files[0]; if (!f) return; if (await uploadPhoto(await compress(f), h)) renderPostep(); e.target.value = ""; };
}
$("phCompare").onclick = openBeforeAfter;
$("logout").onclick = () => sb.auth.signOut();

// ---------- Usuń konto (RODO) ----------
const delWord = () => $("delConfirm").value.trim().toUpperCase();
$("delConfirm").oninput = () => { $("delBtn").disabled = !["USUŃ", "USUN"].includes(delWord()); };
$("delBtn").onclick = async () => {
  if (!["USUŃ", "USUN"].includes(delWord())) return;
  const b = $("delBtn"); b.disabled = true; b.textContent = "Usuwam…";
  try {
    const uid = S.user.id;
    // 1. Pliki zdjęć (baza nie skasuje ich sama)
    for (let i = 0; i < 20; i++) {
      const { data, error } = await sb.storage.from("photos").list(uid, { limit: 100 });
      if (error) throw error;
      if (!data || !data.length) break;
      const { error: e2 } = await sb.storage.from("photos").remove(data.map(f => `${uid}/${f.name}`));
      if (e2) throw e2;
    }
    // 2. Konto i wszystkie dane w bazie
    const { error } = await sb.rpc("delete_my_account");
    if (error) throw error;
    // 3. Telefon: wyłącz przypomnienia i wyczyść pamięć
    try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
    try { Object.keys(localStorage).filter(k => k.startsWith("zp_") || k.startsWith("sb-")).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    S.deleted = true;
    await sb.auth.signOut({ scope: "local" }).catch(() => {});
    S.user = null; S.profile = null; show("s-deleted");
  } catch (e) {
    console.error(e); b.disabled = false; b.textContent = "Usuń konto na zawsze";
    toast("Nie udało się usunąć konta. Spróbuj ponownie albo napisz do trenera.");
  }
};

// =====================================================================
// ZADBANY PAZUREK 2.0
// =====================================================================

// ---------- Seria dni ----------
// Dzień „zły”: check-in „ugryzłem” albo zapis „obgryzłem”. Dzień „dobry”: check-in czysty/impuls albo jakakolwiek aktywność bez gryzienia.
function dayStates() {
  const st = {};
  const set = (d, v) => { if (d < 1) return; if (st[d] === "bad") return; st[d] = v; };
  S.ev.forEach(e => set(dayOfTs(e.t), e.kind === "bit" ? "bad" : "ok"));
  S.drills.forEach(e => set(dayOfTs(e.t), "ok")); S.tasks.forEach(d => set(d, "ok")); S.notes.forEach(n => set(n.day, "ok"));
  S.checkins.forEach(c => set(c.day, c.status === "ugryzlem" ? "bad" : "ok"));
  return st;
}
function streakInfo() {
  const st = dayStates(), today = dayRaw();
  let best = 0, run = 0, clean = 0;
  for (let d = 1; d <= today; d++) { if (st[d] === "ok") { clean++; run++; best = Math.max(best, run); } else if (d < today || st[d] === "bad") run = 0; }
  // dziś bez zapisu nie przerywa serii
  const cur = run;
  const res = S.ev.filter(e => e.kind === "res").length;
  const next = W.P90_PROGI.find(p => p > cur) || null;
  return { cur, best, clean, res, next, st };
}
const dni = n => n === 1 ? "dzień" : "dni";
function renderStreak() {
  const s = streakInfo();
  $("strN").textContent = s.cur; $("strUnit").textContent = s.cur === 1 ? "dzień bez gryzienia" : "dni bez gryzienia";
  const prev = [...W.P90_PROGI].reverse().find(p => p <= s.cur) || 0, target = s.next || s.cur || 1;
  const frac = s.next ? (s.cur - prev) / (s.next - prev) : 1;
  const C2 = 2 * Math.PI * 52; $("strRing").style.strokeDasharray = C2; $("strRing").style.strokeDashoffset = C2 * (1 - Math.max(.02, frac));
  $("strNext").innerHTML = s.next ? `${IC("flame", "sm")} Jeszcze <b>${s.next - s.cur}</b> ${dni(s.next - s.cur)} do odznaki <b>${s.next} ${dni(s.next)}</b>` : `${IC("trophy", "sm")} Masz za sobą wszystkie progi. Brawo!`;
  const n = s.next ? s.next - prev : 1;
  $("strBars").innerHTML = s.next && n <= 14 ? Array.from({ length: n }, (_, i) => `<i class="${i < s.cur - prev ? "on" : ""}"></i>`).join("") : "";
  $("tBest").textContent = s.best; $("tClean").textContent = s.clean; $("tRes").textContent = s.res;
}

// ---------- Check-in jednym kliknięciem ----------
const CI = [["czysty", "Czysty dzień", "sparkle"], ["impuls", "Był impuls, wytrzymałem", "bolt"], ["ugryzlem", "Ugryzłem", "undo"]];
function renderCheckin(d) {
  const cur = (S.checkins.find(c => c.day === d) || {}).status;
  $("ciBtns").innerHTML = CI.map(([v, t, ic]) => `<button type="button" class="ci-b${cur === v ? " on" : ""}" data-ci="${v}" aria-pressed="${cur === v}">${IC(ic)}<span>${t}</span></button>`).join("");
  $("ciMsg").textContent = cur === "czysty" ? "Zapisane. Dobra robota, tak trzymaj." : cur === "impuls" ? "Zapisane. Każdy przeczekany impuls osłabia nawyk." : cur === "ugryzlem" ? "Zapisane. To dane, nie porażka. Jutro nowy dzień." : "Jedno kliknięcie wieczorem wystarczy. Możesz zmienić do końca dnia.";
  $("ciBtns").querySelectorAll("[data-ci]").forEach(b => b.onclick = async () => {
    const status = b.dataset.ci;
    const { error } = await sb.from("checkins").upsert({ user_id: S.user.id, day: d, status });
    if (error) return fail(error);
    S.checkins = S.checkins.filter(c => c.day !== d).concat({ day: d, status });
    renderCheckin(d); renderStreak();
    if (status === "ugryzlem") { lastSlip = null; resetChips($("v-poslizg")); $("nextOwn").value = ""; show("v-poslizg"); }
  });
}

// ---------- Twoje zdanie ----------
function renderJa() { const t = (S.profile.ja || "").trim(); $("jaCard").hidden = !t; $("jaTxt").textContent = t; }

// ---------- Pytanie dnia (odpowiedź własnymi słowami) ----------
function renderQd(d) {
  const q = W.P90_PYTANIA[(d - 1) % W.P90_PYTANIA.length], n = S.notes.find(x => x.day === d);
  $("qdQ").textContent = q; $("qdA").value = (n && n.tekst) || ""; $("qdSaved").hidden = !(n && n.tekst);
  $("qdSave").textContent = n && n.tekst ? "Zmień odpowiedź" : "Zapisz odpowiedź";
  $("qdSave").onclick = async () => {
    const tekst = $("qdA").value.trim(); if (tekst.length < 2) return toast("Napisz choć kilka słów");
    const { data, error } = await sb.from("day_notes").upsert({ user_id: S.user.id, day: d, pytanie: q, tekst }).select().single();
    if (error) return fail(error);
    S.notes = S.notes.filter(x => x.day !== d).concat(data); toast("Zapisane w Dzienniku"); renderQd(d); renderStreak();
  };
}

// ---------- Twoja ochrona ----------
function defItems() {
  const p = S.profile, keys = new Set([...(p.wyzwalacze || []), p.kiedy, p.typ, p.cuticles ? "skorki" : null].filter(Boolean));
  return W.P90_OCHRONA.filter(o => o.dla === "zawsze" || o.dla.some(k => keys.has(k))).slice(0, 4);
}
function renderDef() {
  const items = defItems(), done = S.profile.ochrona || {};
  $("defCard").hidden = !S.profile.profil2_at || !items.length;
  const n = items.filter(o => done[o.id]).length; $("defCount").textContent = `${n} z ${items.length}`;
  const all = n === items.length;
  $("defCard").classList.toggle("all", all);
  $("defHook").textContent = all ? "Twoje otoczenie jest gotowe" : "Przygotuj otoczenie raz, a ono pomoże Ci codziennie";
  $("defInfo").textContent = all ? "Wszystko zrobione. Nic tu nie musisz odznaczać codziennie. Wróć tu, jeśli coś się zmieni, na przykład zgubisz pilnik." : "Zrób każdą rzecz jeden raz i odhacz ją. Odhaczenie zostaje na stałe, więc nie powtarzasz tego codziennie.";
  $("defList").innerHTML = items.map(o => `<div class="def${done[o.id] ? " ok" : ""}">${IC("shield")}<span><b>${esc(o.t)}</b><br><span class="small muted">${esc(o.d)}</span></span><button type="button" class="btn slim${done[o.id] ? " ghost" : ""}" data-def="${o.id}">${done[o.id] ? "Gotowe ✓" : "Zrobione"}</button></div>`).join("");
  $("defList").querySelectorAll("[data-def]").forEach(b => b.onclick = async () => {
    const och = { ...(S.profile.ochrona || {}) }; och[b.dataset.def] = !och[b.dataset.def];
    const { error } = await sb.from("profiles").update({ ochrona: och }).eq("id", S.user.id);
    if (error) return fail(error);
    S.profile.ochrona = och; renderDef();
  });
}

// ---------- Pytania na start (też edycja z Profilu) ----------
const Q_STEPS = ["ja", "powod", "wyzwalacze", "kiedy", "typ", "cwiczenie"];
const qLen = () => qMode === "onb" ? 5 : Q_STEPS.length; // ćwiczenie wybiera się później, w aplikacji
const QA = {};
let qMode = "onb", qi = 0;
function openQ(mode, only) {
  qMode = mode; qi = only ? Q_STEPS.indexOf(only) : 0;
  const p = S.profile || {};
  Object.assign(QA, { ja: p.ja || "", powod: p.powod || "", wyzwalacze: [...(p.wyzwalacze || [])], kiedy: p.kiedy || "", typ: p.typ || "", cwiczenie: p.cwiczenie || "" });
  $("qSkip").hidden = mode !== "onb"; $("qStep").textContent = mode === "onb" ? "Krok 3 z 5" : "Profil";
  renderQ(); show("s-q");
}
const recEx = () => Object.entries(W.P90_EX).filter(([, e]) => QA.typ && e.typy.includes(QA.typ)).map(([k]) => k);
function renderQ() {
  const k = Q_STEPS[qi], single = qMode !== "onb";
  $("qDots").innerHTML = single ? "" : Q_STEPS.slice(0, qLen()).map((_, i) => `<i class="${i < qi ? "done" : i === qi ? "on" : ""}"></i>`).join("");
  $("qBack").style.visibility = !single && qi > 0 ? "visible" : "hidden";
  const tile = (v, t, ic, on, sub) => `<button type="button" class="qt${on ? " on" : ""}" data-v="${v}" aria-pressed="${!!on}">${IC(ic)}<span><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span></button>`;
  let h = "";
  if (k === "ja") h = `<div class="q-ic">${IC("sparkle")}</div><h1>Kim się stajesz?</h1><p class="muted">Napisz jedno zdanie o osobie, którą wybierasz być. Będziesz je widzieć codziennie na ekranie Dziś.</p>
    <textarea id="qText" rows="3" maxlength="300" placeholder="np. Jestem osobą, która dba o swoje dłonie.">${esc(QA.ja)}</textarea>
    <div class="label">Potrzebujesz inspiracji?</div><div class="stack" style="gap:8px">${W.P90_JA.map(t => `<button type="button" class="insp" data-insp="${esc(t)}">${esc(t)} ${IC("undo", "sm")}</button>`).join("")}</div>`;
  if (k === "powod") h = `<div class="q-ic">${IC("heart")}</div><h1>Dlaczego chcesz przestać?</h1><p class="muted">Napisz własnymi słowami. Co zmieni się w Twoim życiu, gdy przestaniesz obgryzać? Wrócisz do tego w trudnych chwilach.</p>
    <textarea id="qText" rows="5" maxlength="1000" placeholder="np. Chcę bez wstydu podawać rękę na spotkaniach i zrobić sobie manicure na ślub siostry.">${esc(QA.powod)}</textarea>`;
  if (k === "wyzwalacze") h = `<div class="q-ic">${IC("bolt")}</div><h1>Co Cię wyzwala?</h1><p class="muted">Zaznacz wszystko, co pasuje. Świadomość wyzwalaczy to pierwszy krok do zmiany.</p>
    <div class="label">Emocje</div><div class="qgrid">${W.P90_TRIG.emocje.map(([v, t, ic]) => tile(v, t, ic, QA.wyzwalacze.includes(v))).join("")}</div>
    <div class="label">Miejsca</div><div class="qgrid">${W.P90_TRIG.miejsca.map(([v, t, ic]) => tile(v, t, ic, QA.wyzwalacze.includes(v))).join("")}</div>`;
  if (k === "kiedy") h = `<div class="q-ic">${IC("calendar")}</div><h1>Kiedy zdarza się najczęściej?</h1><p class="muted">Wybierz jedno. Od tego zależą Twoje przypomnienia i lista ochrony.</p>
    <div class="qlist">${W.P90_KIEDY.map(([v, t, sub, ic]) => tile(v, t, ic, QA.kiedy === v, sub)).join("")}</div>`;
  if (k === "typ") h = `<div class="q-ic">${IC("target")}</div><h1>Jak to u Ciebie wygląda?</h1><p class="muted">Wybierz to, co pasuje najbardziej. Dobiorę do tego ćwiczenia i wskazówki.</p>
    <div class="qlist">${W.P90_TYP.map(([v, t, sub, ic]) => tile(v, t, ic, QA.typ === v, sub)).join("")}</div>`;
  if (k === "cwiczenie") { const rec = recEx(); h = `<div class="q-ic">${IC("hand")}</div><h1>Wybierz swoje ćwiczenie</h1><p class="muted">Gdy przyjdzie impuls, zrobisz to zamiast gryzienia. Wybierz to, co jest dla Ciebie naturalne. Zmienisz je w każdej chwili.</p>
    <div class="qlist">${Object.entries(W.P90_EX).map(([v, e]) => tile(v, e.name + (rec.includes(v) ? " · polecam" : ""), e.icon, QA.cwiczenie === v, e.short)).join("")}</div>`; }
  $("qBody").innerHTML = h;
  const multi = k === "wyzwalacze";
  $("qBody").querySelectorAll(".qt").forEach(b => b.onclick = () => {
    const v = b.dataset.v;
    if (multi) { QA.wyzwalacze = QA.wyzwalacze.includes(v) ? QA.wyzwalacze.filter(x => x !== v) : [...QA.wyzwalacze, v]; }
    else QA[k] = v;
    renderQ();
  });
  const ta = $("qText");
  if (ta) { ta.oninput = () => { QA[k] = ta.value; qValid(); }; $("qBody").querySelectorAll("[data-insp]").forEach(b => b.onclick = () => { ta.value = QA.ja = b.dataset.insp; qValid(); }); }
  $("qNext").textContent = single ? "Zapisz" : qi === qLen() - 1 ? "Gotowe" : "Dalej";
  qValid();
}
function qValid() {
  const k = Q_STEPS[qi], v = QA[k];
  $("qNext").disabled = k === "wyzwalacze" ? !v.length : !String(v || "").trim() || (k === "ja" || k === "powod") && String(v).trim().length < 3;
}
$("qBack").onclick = () => { if (qi > 0) { qi--; renderQ(); } };
$("qNext").onclick = async () => {
  if (qMode === "onb" && qi < qLen() - 1) { qi++; renderQ(); scrollTo(0, 0); return; }
  const row = { ja: QA.ja.trim(), powod: QA.powod.trim() || null, wyzwalacze: QA.wyzwalacze, kiedy: QA.kiedy || null, typ: QA.typ || null, cwiczenie: QA.cwiczenie || null };
  if (qMode === "onb" && !row.cwiczenie) delete row.cwiczenie;
  if (qMode === "onb" || !S.profile.profil2_at) row.profil2_at = new Date().toISOString();
  if (qMode !== "onb") { const k = Q_STEPS[qi]; Object.keys(row).forEach(x => { if (x !== k && x !== "profil2_at") delete row[x]; }); }
  $("qNext").disabled = true;
  const { error } = await sb.from("profiles").update(row).eq("id", S.user.id);
  $("qNext").disabled = false;
  if (error) return fail(error);
  Object.assign(S.profile, row);
  if (row.cwiczenie) ls.set("sos_method", row.cwiczenie);
  if (qMode === "onb") { toast("Dziękuję. Aplikacja jest ustawiona pod Ciebie"); nextStep(); } else { toast("Zapisane"); go("profil"); }
};
$("qSkip").onclick = () => { ls.set("skip_q_" + S.user.id, "1"); nextStep(); };

// ---------- Mam impuls ----------
function impShow(id) { ["impWave", "impEx", "impHow", "impDone"].forEach(x => $(x).hidden = x !== id); $("impStep").textContent = { impWave: "Krok 1 z 3 · fala", impEx: "Krok 2 z 3 · ćwiczenie", impHow: "Krok 3 z 3 · jak poszło", impDone: "" }[id]; scrollTo(0, 0); }
const myEx = () => (S.profile.cwiczenie && W.P90_SOS[S.profile.cwiczenie] ? S.profile.cwiczenie : ls.get("sos_method") || "piesc");
function openImpuls() {
  stopSos(); sosPractice = false; impShow("impWave");
  $("impUrge").value = 6; $("impUrgeV").textContent = 6;
  fillChips("impEmo", W.P90_EMO); fillChips("impPlace", W.P90_PLACES); bindChips($("impHow"));
}
$("urgeBtn").onclick = () => go("sos");
$("impUrge").oninput = e => $("impUrgeV").textContent = e.target.value;
$("impReady").onclick = () => openSos(myEx(), false);
$("impClose").onclick = () => { stopSos(); sosPractice = false; go(backV); };
async function impSave(kind) {
  const ex = W.P90_SOS[sosMethod] || {};
  const e = await addEpisode({ kind, emotions: sel.impEmo ? [sel.impEmo] : [], place: sel.impPlace, urge: +$("impUrge").value, helps: ex.name ? [ex.name] : [], source: "sos" });
  return e;
}
$("impRes").onclick = async () => {
  const e = await impSave("res"); if (!e) return;
  const s = streakInfo();
  $("impDoneTxt").textContent = `Przeczekałeś/aś falę. To ${s.res}. powstrzymany impuls od startu. Każdy taki moment osłabia stary nawyk.`;
  const place = sel.impPlace && PLACE_PHRASE[sel.impPlace], emo = sel.impEmo && EMO_ACC[sel.impEmo], ex = W.P90_EX[sosMethod];
  const sit = place ? place + (emo ? ` i czuję ${emo}` : "") : emo ? `czuję ${emo}` : "";
  $("impPlanCard").hidden = !sit || !ex;
  if (sit && ex) {
    const act = `od razu robię ćwiczenie „${ex.name.toLowerCase()}”`;
    $("impPlanTxt").textContent = `Gdy ${sit}, wtedy ${act}.`;
    $("impPlanSave").disabled = !canAddPlan();
    $("impPlanSave").textContent = canAddPlan() ? "Zapisz jako mój plan" : "Masz już aktywny plan (nowy co 2 tygodnie)";
    $("impPlanSave").onclick = async () => {
      const { data, error } = await sb.from("if_then_plans").insert({ user_id: S.user.id, situation: sit, action: act }).select().single();
      if (error) return fail(error);
      S.plans.push(data); $("impPlanSave").disabled = true; $("impPlanSave").textContent = "Zapisane ✓";
    };
  }
  impShow("impDone");
};
$("impBit").onclick = async () => { const e = await impSave("bit"); if (!e) return; lastSlip = e; resetChips($("v-poslizg")); $("nextOwn").value = ""; show("v-poslizg"); };
$("impHome").onclick = () => go(backV);

// ---------- Dziennik ----------
let dzF = "all";
const DZF = [["all", "Wszystko"], ["ci", "Podsumowania dnia"], ["imp", "Impulsy i zapisy"], ["txt", "Pytania dnia"]];
const DZH = {
  all: "Wszystkie Twoje wpisy, od najnowszego.",
  ci: "Jedno kliknięcie wieczorem na ekranie Dziś: czysty dzień, był impuls albo ugryzłem.",
  imp: "Impulsy przeczekane przyciskiem „Mam impuls” i momenty zapisane przyciskiem na dole.",
  txt: "Twoje odpowiedzi na Pytanie dnia z ekranu Dziś. Po kilku tygodniach zobaczysz, jak zmienia się Twoje myślenie."
};
function dayDate(d) { return new Date(new Date(S.profile.start_date + "T00:00:00").getTime() + (d - 1) * DAY + 3e6); }
const dayKey = t => { const x = new Date(t); return x.getFullYear() + "-" + x.getMonth() + "-" + x.getDate(); };
function dayHead(t) {
  const lbl = new Date(t).toLocaleDateString("pl-PL", { day: "numeric", month: "long" }), now = Date.now();
  return dayKey(t) === dayKey(now) ? "Dziś · " + lbl : dayKey(t) === dayKey(now - 864e5) ? "Wczoraj · " + lbl : new Date(t).toLocaleDateString("pl-PL", { weekday: "long" }) + " · " + lbl;
}
function renderDziennik() {
  $("dzFilter").innerHTML = DZF.map(([v, t]) => `<button type="button" class="chip" aria-pressed="${dzF === v}" data-f="${v}">${t}</button>`).join("");
  $("dzFilter").querySelectorAll("[data-f]").forEach(b => b.onclick = () => { dzF = b.dataset.f; renderDziennik(); });
  $("dzHint").textContent = DZH[dzF];
  $("fabDay").textContent = new Date().toLocaleDateString("pl-PL", { day: "numeric", month: "long" });
  const items = [];
  if (dzF === "all" || dzF === "ci") S.checkins.forEach(c => { const x = CI.find(q => q[0] === c.status); items.push({ t: dayDate(c.day).getTime() + 20 * 3600e3, ic: x[2], h: x[1], s: "Podsumowanie dnia", cls: c.status === "ugryzlem" ? "bad" : c.status === "impuls" ? "imp" : "ok", noTime: true }); });
  if (dzF === "all" || dzF === "imp") S.ev.forEach(e => items.push({ t: e.t, ic: e.kind === "bit" ? "undo" : "bolt", h: e.kind === "bit" ? "Obgryzione" : "Impuls powstrzymany", s: [(e.emotions || []).join(", "), e.place, e.urge != null ? `siła ${e.urge}/10` : ""].filter(Boolean).join(" · "), cls: e.kind === "bit" ? "bad" : "imp" }));
  if (dzF === "all" || dzF === "txt") S.notes.filter(n => n.tekst).forEach(n => items.push({ t: dayDate(n.day).getTime() + 21 * 3600e3, ic: "quote", h: n.pytanie || "Pytanie dnia", s: n.tekst, cls: "txt", noTime: true }));
  items.sort((a, b) => b.t - a.t);
  let last = "", html = "";
  items.slice(0, 200).forEach(i => {
    const k = dayKey(i.t);
    if (k !== last) { html += `<h3 class="dz-day">${esc(dayHead(i.t))}</h3>`; last = k; }
    const tm = i.noTime ? "" : `<span class="dz-t">${new Date(i.t).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}</span>`;
    html += `<div class="dz ${i.cls}"><span class="dz-ic">${IC(i.ic)}</span><div>${i.cls === "txt" ? `<span class="dz-k">Pytanie dnia</span>` : ""}<b>${esc(i.h)}</b>${i.s ? `<p class="${i.cls === "txt" ? "dz-ans" : "small muted"}">${esc(i.s)}</p>` : ""}</div>${tm}</div>`;
  });
  $("dzList").innerHTML = html || `<div class="card empty"><p class="small muted">Jeszcze nic tu nie ma. Zrób podsumowanie dnia na ekranie Dziś albo zapisz moment przyciskiem poniżej.</p></div>`;
}

// ---------- Program ----------
const HRT_GDZIE = ["W aplikacji: przycisk „Zapisz moment” i Dziennik", "W aplikacji: zakładka Ćwiczenia i „Mam impuls”", "W aplikacji: Twoje zdanie na ekranie Dziś i rozmowa 1:1", "W aplikacji: oddech kwadratowy i pięść 60 sekund", "W aplikacji: plan „jeśli… to…” i Twoja ochrona"];
let hrtTimer = null, wkSel = null;
function renderProgram() {
  const wi = weekInfo();
  $("hrtList").innerHTML = W.P90_HRT.map(([t, d, ic], i) => `<div class="hrt-f h${i + 1}"><div class="hrt-n">${i + 1}<span> z 5</span></div>${IC(ic)}<b>${t}</b><p>${d}</p><small>${HRT_GDZIE[i]}</small></div>`).join("");
  $("hrtDots").innerHTML = W.P90_HRT.map((_, i) => `<button type="button" aria-label="Element ${i + 1}" data-h="${i}"></button>`).join("");
  const car = $("hrtList"), dots = [...$("hrtDots").children];
  const cur = () => Math.round(car.scrollLeft / car.clientWidth);
  const mark = () => dots.forEach((d, i) => d.setAttribute("aria-current", i === cur()));
  car.onscroll = () => mark(); mark();
  dots.forEach(d => d.onclick = () => { stopHrt(); car.scrollTo({ left: +d.dataset.h * car.clientWidth, behavior: "smooth" }); });
  const stopHrt = () => { clearInterval(hrtTimer); hrtTimer = null; };
  car.ontouchstart = car.onpointerdown = stopHrt;
  stopHrt();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) hrtTimer = setInterval(() => { if ($("v-program").hidden) return stopHrt(); car.scrollTo({ left: ((cur() + 1) % 5) * car.clientWidth, behavior: "smooth" }); }, 5000);
  const curW = wi.maint ? 12 : wi.week;
  if (wkSel == null) wkSel = curW;
  const showWk = w => { wkSel = w; const p = W.P90_PLAN[w - 1], st = wi.maint || w < curW ? "Za Tobą" : w === curW ? "Ten tydzień" : "Przed Tobą";
    $("wkNow").innerHTML = `<div class="top"><span class="label">Tydzień ${w} · ${esc(p.phase)}</span><span class="badge${w === curW ? "" : " soft"}">${st}</span></div><h3 class="hook">${esc(p.title)}</h3><p class="small">${esc(p.text)}</p>`;
    $("weeksList").querySelectorAll("[data-w]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.w === w)); };
  $("weeksList").innerHTML = W.P90_PLAN.map((p, i) => { const w = i + 1, st = wi.maint || w < curW ? "past" : w === curW ? "now" : "fut";
    return `<button type="button" class="wkt ${st}" data-w="${w}" aria-label="Tydzień ${w}: ${esc(p.title)}"><b>${w}</b>${st === "past" ? IC("check", "sm") : st === "now" ? "<span>teraz</span>" : ""}</button>`; }).join("");
  $("weeksList").querySelectorAll("[data-w]").forEach(b => b.onclick = () => showWk(+b.dataset.w));
  showWk(wkSel);
  renderPlans(wi);
}

// ---------- Ćwiczenia ----------
function renderEx() {
  const mine = myEx();
  $("exList").innerHTML = Object.entries(W.P90_EX).map(([k, e], i) => `<button type="button" class="ex-t c${i % 5 + 1}${k === mine ? " mine" : ""}" data-ex="${k}">${k === mine ? '<span class="badge">Twoje</span>' : ""}${IC(e.icon)}<b>${esc(e.name)}</b><span>${esc(e.short)}</span>${e.film ? `<em>${IC("camera", "sm")} film</em>` : ""}</button>`).join("");
  $("exList").querySelectorAll("[data-ex]").forEach(b => b.onclick = () => openExSheet(b.dataset.ex));
}
function openExSheet(k) {
  const e = W.P90_EX[k], m = W.P90_SOS[k], mine = myEx() === k;
  $("exSheetBody").innerHTML = `<div class="ex-sh-ic">${IC(e.icon)}</div><h2 id="exSheetH">${esc(e.name)}</h2><p class="pg-lead">${esc(e.short)}</p><p class="small">${esc(m ? m.intro : "")}</p>
    ${e.film ? `<button class="btn ghost slim film-btn" type="button" data-film="${e.film}">▶ Zobacz film</button>` : ""}
    <div class="stack" style="gap:8px"><button class="btn" type="button" data-try="${k}">Wypróbuj teraz</button>${mine ? '<p class="small muted center">To jest Twoje ćwiczenie na impuls.</p>' : `<button class="btn ghost" type="button" data-mine="${k}">Ustaw jako moje</button>`}</div>`;
  $("exSheet").hidden = false;
  const mb = $("exSheetBody").querySelector("[data-mine]");
  if (mb) mb.onclick = async () => {
    const { error } = await sb.from("profiles").update({ cwiczenie: k }).eq("id", S.user.id);
    if (error) return fail(error);
    S.profile.cwiczenie = k; ls.set("sos_method", k); toast("Ustawione. Tego użyjesz przy „Mam impuls”"); closeExSheet(); renderEx();
  };
  $("exSheetBody").querySelector("[data-try]").onclick = () => { closeExSheet(); startPractice(k); };
}
function closeExSheet() { $("exSheet").hidden = true; }
$("exSheetX").onclick = closeExSheet;
$("exSheet").onclick = e => { if (e.target === $("exSheet")) closeExSheet(); };

// ---------- Profil ----------
function renderAccount() {
  const p = S.profile, name = [p.first_name, p.last_name].filter(Boolean).join(" ") || "Bez imienia";
  $("accAv").textContent = ((p.first_name || "")[0] || "") + ((p.last_name || "")[0] || "") || "?";
  $("accName").innerHTML = esc(name) + (p.is_admin ? ' <span class="acc-badge">Trener</span>' : "");
  $("accMail").textContent = S.user.email || p.email || "";
  const sd = p.start_date ? new Date(p.start_date + "T12:00:00").toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" }) : "";
  const d = dayRaw();
  $("accStart").textContent = sd ? `Start programu: ${sd} · dzień ${d > 90 ? d + " (po programie)" : d + " z 90"}` : "";
}
$("logoutTop").onclick = e => { e.preventDefault(); sb.auth.signOut(); };
function renderProfil() {
  renderAccount();
  const p = S.profile, lab = (arr, v) => (arr.find(x => x[0] === v) || [])[1];
  const trig = (p.wyzwalacze || []).map(v => lab([...W.P90_TRIG.emocje, ...W.P90_TRIG.miejsca], v)).filter(Boolean).join(", ");
  const rows = [["ja", "quote", "Kim się stajesz", p.ja], ["powod", "heart", "Dlaczego chcesz przestać", p.powod], ["cwiczenie", "hand", "Twoje ćwiczenie", (W.P90_EX[p.cwiczenie] || {}).name],
    ["typ", "target", "Jak to u Ciebie wygląda", lab(W.P90_TYP, p.typ)], ["kiedy", "calendar", "Kiedy najczęściej", lab(W.P90_KIEDY, p.kiedy)], ["wyzwalacze", "bolt", "Wyzwalacze", trig]];
  $("profRows").innerHTML = rows.map(([k, ic, t, v]) => `<button type="button" class="prow" data-edit="${k}">${IC(ic)}<span><span class="small muted">${t}</span><br><b>${esc(v || "Uzupełnij")}</b></span>${IC("chevron", "sm")}</button>`).join("");
  $("przypGodz").innerHTML = Array.from({ length: 6 }, (_, i) => 18 + i).map(h => `<option value="${h}"${(p.przyp_godz || 19) === h ? " selected" : ""}>${h}:00</option>`).join("");
  $("cutToggle").checked = !!p.cuticles;
  if (C.CALENDLY_URL) $("calLinkApp").href = C.CALENDLY_URL;
  renderPushState();
}
document.addEventListener("click", e => { const b = e.target.closest("[data-edit]"); if (b && S.profile) { e.preventDefault(); openQ("edit", b.dataset.edit); } });
$("przypGodz").onchange = async e => {
  const h = +e.target.value, { error } = await sb.from("profiles").update({ przyp_godz: h }).eq("id", S.user.id);
  if (error) return fail(error);
  S.profile.przyp_godz = h; toast(`Podsumowanie dnia o ${h}:00`);
};

// ---------- Postęp: seria i kamienie milowe ----------
function renderStreakPostep() {
  const s = streakInfo();
  $("pCur").textContent = s.cur; $("pBest").textContent = s.best; $("pClean").textContent = s.clean;
  const names = { 3: "Seria 3 dni", 7: "Tydzień", 14: "Dwa tygodnie", 30: "Miesiąc", 60: "Dwa miesiące", 90: "Trzy miesiące" };
  const reached = W.P90_PROGI.filter(p => s.best >= p).length;
  $("msCount").textContent = `${reached} z ${W.P90_PROGI.length}`;
  $("msList").innerHTML = W.P90_PROGI.map(p => { const ok = s.best >= p, nx = p === s.next;
    return `<div class="ms${ok ? " ok" : ""}">${IC(ok ? "trophy" : p <= 7 ? "flame" : "sparkle")}<span><b>${names[p]}</b><br><span class="small muted">${ok ? "Zdobyte" : `jeszcze ${p - s.cur} ${dni(p - s.cur)}`}</span></span>${nx ? '<span class="badge">Następny</span>' : ""}<b class="d">${p} d</b></div>`; }).join("");
}

boot().catch(fail);
})();
