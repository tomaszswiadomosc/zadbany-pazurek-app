// Zadbany Pazurek — treść Programu 90 dni. Teksty możesz swobodnie poprawiać.
// Oparte na: HRT (Twohig, Woods 2003), habit replacement i decoupling (Moritz 2011, 2022, 2023),
// planach „jeśli… to…” (Gollwitzer) i modelu ComB.

// 12 tygodni w 3 fazach. "card" włącza na Dziś dodatkową kartę w danym tygodniu.
window.P90_PLAN = [
  { phase: "Faza 1 · Świadomość", title: "Obserwuj bez oceniania", text: "Zapisuj każdy moment w aplikacji, także te zauważone po fakcie. Nie próbuj jeszcze nic zmieniać, tylko zauważaj. W tym tygodniu wybierz też osobę wspierającą.", card: "support" },
  { phase: "Faza 1 · Świadomość", title: "Twój pierwszy plan „jeśli… to…”", text: "Na podstawie zapisów z tygodnia 1 ułóż jeden plan: w jakiej sytuacji co zrobisz zamiast obgryzania. Kreator znajdziesz w zakładce Program.", card: "plan" },
  { phase: "Faza 1 · Świadomość", title: "Opaska przypominajka", text: "Załóż gumkę lub bransoletkę i noś ją cały czas. Za każdym razem, gdy ją zauważysz, sprawdź, gdzie są Twoje dłonie." },
  { phase: "Faza 1 · Świadomość", title: "Pilnik zamiast zębów", text: "Pilnik zawsze pod ręką: w kieszeni, przy kanapie, w aucie. Każdą nierówność i odstającą skórkę od razu wyrównaj. Gorzki lakier nakładaj rano jako przypomnienie." },
  { phase: "Faza 2 · Zastępowanie", title: "Decoupling: trik z uchem", text: "Od dziś ćwiczenie dnia to decoupling. Ruch ręki do ust kończysz dotknięciem ucha. Ćwiczysz 3 serie dziennie, także bez ochoty na obgryzanie." },
  { phase: "Faza 2 · Zastępowanie", title: "Zestaw ratunkowy", text: "Połóż gniotek, kamyk lub pilnik w 3 miejscach, gdzie obgryzasz najczęściej. Sprawdź je w zakładce Postęp." },
  { phase: "Faza 2 · Zastępowanie", title: "Drugi plan „jeśli… to…”", text: "Dodaj plan na drugi najczęstszy wyzwalacz. Pamiętaj: zawsze piszesz, co zrobisz, nigdy „nie będę obgryzać”.", card: "plan" },
  { phase: "Faza 2 · Zastępowanie", title: "Surfowanie na impulsie", text: "Gdy poczujesz impuls, nazwij go („zauważam chęć gryzienia”) i oceń od 0 do 10. Oddychaj i oceniaj co 30 sekund. Impuls rośnie, osiąga szczyt i opada jak fala." },
  { phase: "Faza 3 · Utrwalenie", title: "Nuda i frustracja", text: "To dwa najsilniejsze wyzwalacze. Przy nudzie daj rękom zajęcie. Przy frustracji zrób 2 minuty przerwy od zadania i ćwiczenie dotyku." },
  { phase: "Faza 3 · Utrwalenie", title: "Mniej pomocy", text: "Zrezygnuj z plastrów. Gorzki lakier tylko w trudne dni. Ćwiczenia dnia zostają, bo to one utrwalają nowy ruch." },
  { phase: "Faza 3 · Utrwalenie", title: "Plan na trudne dni", text: "Ułóż plan „jeśli… to…” na stres, chorobę albo zmianę rutyny, np. urlop. Nawroty zdarzają się prawie każdemu. Liczy się szybki powrót.", card: "plan" },
  { phase: "Faza 3 · Utrwalenie", title: "Podsumowanie i co dalej", text: "Porównaj zdjęcie z dnia 1 i dzisiejsze. Wypełnij ankietę. Zapisz, co działało najlepiej, i opowiedz o tym na spotkaniu na żywo. Od dnia 91 przechodzisz w tryb utrzymania." }
];

// Tryb utrzymania od dnia 91: jedno zadanie na tydzień, po kolei w kółko.
window.P90_MAINT = [
  { title: "Tygodniowy przegląd", text: "Przejrzyj zakładkę Postęp. Jeśli liczba epizodów rośnie, wróć na tydzień do zadań z fazy 2." },
  { title: "Odśwież plan „jeśli… to…”", text: "Czy Twoje plany pasują do obecnego życia? Zmień ten, który przestał działać." },
  { title: "Zdjęcie miesięczne", text: "Raz w miesiącu zrób zdjęcie dłoni w tym samym świetle. To najlepszy dowód, że warto." },
  { title: "Opowiedz, co działa", text: "Na najbliższym spotkaniu na żywo powiedz, co pomogło Ci najbardziej. Dzielenie się utrwala Twój nawyk i pomaga innym." }
];

// Ćwiczenie dnia „na sucho”: 3 razy dziennie, także bez impulsu.
window.P90_DRILLS = {
  dotyk: { name: "Dotyk", short: "1 minuta delikatnego dotyku dłoni", how: "Przez minutę delikatnie krąż opuszkami palców po wierzchu drugiej dłoni, potem stukaj lekko opuszkami w kciuk, palec po palcu, na koniec pogładź przedramię. Dotyk ma być lekki, bez nacisku. Ćwiczysz bez impulsu, żeby w chwili impulsu zrobić to automatycznie." },
  decoupling: { name: "Decoupling", short: "15 razy ręka do ust, a w ostatniej chwili do ucha", how: "Wykonaj szybki ruch ręki w stronę ust. Tuż przed ustami gwałtownie odbij dłoń w bok i dotknij płatka ucha. Powtórz 15 razy. Ruch ma być szybki i zdecydowany. Celem jest przeprogramowanie zakończenia ruchu." }
};
window.P90_drillKinds = function (week) { return week <= 4 ? ["dotyk"] : week <= 8 ? ["decoupling"] : ["dotyk", "decoupling"]; };
window.P90_DRILLS_PER_DAY = 3;

// Metody SOS. "steps" to kolejne etapy z czasem w sekundach.
window.P90_SOS = {
  oddech: { name: "Oddech", label: "Oddech kwadratowy", intro: "Połóż dłonie na udach. Oddychaj za kropką: 4 s wdech, 4 s zatrzymanie, 4 s wydech, 4 s zatrzymanie. 4 rundy, około minuty." },
  dotyk: { name: "Dotyk", label: "Dotyk zamiast zębów", intro: "Daj dłoniom zajęcie, które jest przyjemne i bezpieczne. Dotyk lekki, bez nacisku. 90 sekund.",
    steps: [{ t: "Krąż opuszkami palców po wierzchu drugiej dłoni", s: 30 }, { t: "Stukaj lekko opuszkami w kciuk, palec po palcu", s: 30 }, { t: "Gładź delikatnie przedramię", s: 30 }] },
  piesc: { name: "Pięść", label: "Pięść 60 sekund", intro: "Zaciśnij obie pięści i połóż je na udach. Oddychaj spokojnie. Ręce nie mogą teraz powędrować do ust.",
    steps: [{ t: "Zaciśnij pięści, dłonie na udach", s: 30 }, { t: "Trzymaj. Oddychaj spokojnie", s: 30 }] }
};

// Ankieta postępu
window.P90_CHECKPOINTS = [1, 14, 30, 60, 90];
window.P90_FREQ = ["Wcale", "1–2 razy", "3–5 razy", "6–10 razy", "Ponad 10 razy"];

// Plany „jeśli… to…”: podpowiedzi zachowań zastępczych
window.P90_IF_ACTIONS = ["krążę palcami po wierzchu dłoni", "zaciskam pięści na 60 sekund", "biorę gniotek do ręki", "piję łyk wody", "robię oddech kwadratowy", "piłuję nierówność pilnikiem"];

window.P90_SUPPORT_MSG = "Hej {imie}, zaczynam 90-dniowy program, żeby przestać obgryzać paznokcie. Mam prośbę: gdy zobaczysz, że obgryzam, zwróć mi delikatnie uwagę, np. jednym słowem „dłonie”. I pochwal mnie, gdy zobaczysz, że się powstrzymuję albo że paznokcie rosną. Bez krytykowania. Dzięki, że jesteś!";

window.P90_TIPS = [
  "Jeden obgryziony paznokieć to informacja, nie porażka. Spiłuj go i wracaj do planu.",
  "Impuls rośnie, osiąga szczyt i opada jak fala. Zwykle mija w 1–3 minuty.",
  "Najwięcej epizodów zdarza się przy nudzie i frustracji. Sprawdź, czy to też Twój wzorzec.",
  "Szczerość w zapisach jest ważniejsza niż wynik. Bez danych nie zobaczysz wzorca.",
  "Dłonie zajęte to dłonie bezpieczne. Miej coś pod ręką tam, gdzie obgryzasz najczęściej.",
  "Ćwiczenia na sucho robisz właśnie wtedy, gdy nie masz ochoty gryźć. Wtedy uczysz się najszybciej."
];
window.P90_EMO = ["Nuda", "Frustracja", "Stres", "Lęk", "Zmęczenie", "Niecierpliwość", "Skupienie"];
window.P90_FINGERS = ["Nierówny brzeg", "Odstająca skórka", "Ostry róg, zadra", "Mrowienie, swędzenie", "Nic szczególnego"];
window.P90_PLACES = ["Kanapa / serial", "Telefon", "Praca / komputer", "Auto", "Czekanie", "Nauka", "Łóżko", "Inne"];
window.P90_HELPS = ["Oddech", "Dotyk", "Pięść", "Dotyk ucha", "Gniotek", "Woda", "Pilnik", "Nic"];
window.P90_NEXT = ["Wezmę pilnik zamiast zębów", "Zrobię dotyk dłoni", "Zacisnę pięści", "Otworzę SOS", "Zajmę czymś ręce", "Odłożę telefon i zrobię przerwę"];

window.P90_partOfDay = function (d) {
  const h = new Date(d).getHours();
  if (h >= 5 && h < 11) return "Rano 5–11";
  if (h >= 11 && h < 17) return "Dzień 11–17";
  if (h >= 17 && h < 22) return "Wieczór 17–22";
  return "Noc 22–5";
};
// Pora dnia jako okolicznik: „najczęściej obgryzasz wieczorem”
window.P90_WHEN = { "Rano 5–11": "rano", "Dzień 11–17": "w ciągu dnia", "Wieczór 17–22": "wieczorem", "Noc 22–5": "w nocy" };
// Dzień programu bez górnej granicy (91+ to tryb utrzymania)
window.P90_dayRaw = function (startDate) {
  const s = new Date(startDate + "T00:00:00"), t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.max(1, Math.round((t - s) / 864e5) + 1);
};
window.P90_dayNo = function (startDate) { return Math.min(90, window.P90_dayRaw(startDate)); };

// Skórki: wskazówka na każdy tydzień (pokazywana, gdy ktoś zaznaczył „obgryzam też skórki”)
window.P90_SKORKI = [
  "Zauważ, którą skórkę ruszasz najczęściej. Gdy obgryzanie zaczyna się od skórki, zaznacz w zapisie „Odstająca skórka”.",
  "Olejek na skórki rano i wieczorem. Miękka skórka nie odstaje, więc palce nie mają czego szukać.",
  "Zadzior przytnij od razu małymi cążkami do skórek. Noś je przy sobie tak samo jak pilnik.",
  "Gdy palec szuka skórki, daj mu inną fakturę: gładki kamyk, pierścionek albo piłeczkę w kieszeni.",
  "Wieczorem przy serialu grubsza warstwa kremu i bawełniane rękawiczki na 10 minut. Dłonie są zajęte i pielęgnowane.",
  "Krwawiącą skórkę umyj i zaklej plastrem na noc. Plaster to też fizyczna przerwa dla nawyku.",
  "Raz w tygodniu po kąpieli delikatnie odsuń skórki drewnianym patyczkiem. Wycinanie sprawia, że odrastają twardsze.",
  "Sprawdź w zapisach, kiedy skubiesz skórki, a kiedy obgryzasz paznokcie. Często stoją za tym różne sytuacje.",
  "Ćwiczenie dotyku rób na opuszkach: powolne kółka kciukiem po każdym palcu, tam gdzie zwykle szukasz skórek.",
  "Skóra goi się od środka. Pij wodę i zajrzyj do PDF „Suplementacja i odżywianie”.",
  "Przy impulsie przy skórce: pięść na 60 sekund, potem kropla olejku. Ręce dostają zajęcie i pielęgnację.",
  "Porównaj skórki ze zdjęciem z pierwszego tygodnia. Gojąca się skóra to często pierwszy widoczny efekt."
];

// Kamienie milowe programu
window.P90_MILESTONES = [
  { d: 7, t: "Pierwszy tydzień za Tobą", b: "Najtrudniejszy jest start, a Ty go masz. Przez 7 dni uczyłeś/aś się zauważać nawyk. To fundament całej zmiany." },
  { d: 30, t: "30 dni programu", b: "Miesiąc pracy z nawykiem. Mózg zaczyna łączyć impuls z nowym ruchem rąk. Zrób dziś zdjęcie dłoni i porównaj je z pierwszym." },
  { d: 60, t: "60 dni programu", b: "Dwie trzecie drogi. Nowe ruchy coraz częściej przychodzą same. Spójrz w kalendarz i zobacz, ile dni bez obgryzania już masz." },
  { d: 90, t: "90 dni. Program ukończony", b: "Przeszedłeś/aś cały program. Zobacz swoje dłonie przed i po, pobierz dyplom i pochwal się nim, komu chcesz." }
];

// ================= Zadbany Pazurek 2.0 =================
// Ćwiczenia zastępcze (wybór na starcie i w Profilu). "sos" = jak prowadzi licznik w „Mam impuls”.
window.P90_EX = {
  dotyk:    { name: "Dotyk zamiast zębów", short: "Delikatny dotyk dłoni przez 90 sekund", icon: "hand", film: "dotyk", typy: ["nuda", "skupienie"] },
  piesc:    { name: "Pięść 60 sekund", short: "Zaciśnij pięści na udach i oddychaj", icon: "fist", film: "piesc", typy: ["stres"] },
  ucho:     { name: "Trik z uchem", short: "Ręka idzie do ust, a w ostatniej chwili do ucha", icon: "ear", film: "decoupling", typy: ["skupienie", "nuda"] },
  oddech:   { name: "Oddech kwadratowy", short: "4 s wdech, 4 s pauza, 4 s wydech, 4 s pauza", icon: "wind", typy: ["stres"] },
  pileczka: { name: "Piłeczka do ściskania", short: "Ściskaj gniotek rytmicznie przez minutę", icon: "ball", typy: ["stres", "nuda"] },
  udo:      { name: "Dłonie na udach", short: "Przyciśnij dłonie płasko do ud i trzymaj", icon: "palm", typy: ["skupienie", "stres"] },
  guma:     { name: "Guma bez cukru", short: "Żuj spokojnie przez minutę, usta są zajęte", icon: "mouth", typy: ["nuda", "skupienie"] },
  woda:     { name: "Łyk zimnej wody", short: "Pij powoli i skup się na tym, co czujesz", icon: "drop", typy: ["stres", "nuda"] },
  pilnik:   { name: "Pilnik zamiast zębów", short: "Wygładź nierówny brzeg pilnikiem", icon: "file", typy: ["perfekcjonista"] }
};
// Prowadzenie w „Mam impuls” dla ćwiczeń bez osobnego licznika w P90_SOS
Object.assign(window.P90_SOS, {
  ucho: { name: "Ucho", label: "Trik z uchem", intro: "Ruch ręki do ust kończysz w ostatniej chwili dotknięciem płatka ucha. 15 razy, każdą ręką.",
    steps: [{ t: "Prawa ręka: do ust, w ostatniej chwili do ucha. 15 razy", s: 20 }, { t: "Lewa ręka: tak samo, 15 razy", s: 20 }] },
  pileczka: { name: "Piłeczka", label: "Piłeczka do ściskania", intro: "Weź gniotek albo piłeczkę. Ściśnij na 2 sekundy, puść, powtórz.",
    steps: [{ t: "Ściśnij na 2 sekundy i puść. Powtarzaj rytmicznie", s: 30 }, { t: "Druga ręka. Oddychaj spokojnie", s: 30 }] },
  udo: { name: "Dłonie", label: "Dłonie na udach", intro: "Połóż dłonie płasko na udach i lekko je dociśnij. Poczuj ciepło i materiał pod palcami.",
    steps: [{ t: "Dociśnij dłonie płasko do ud", s: 30 }, { t: "Trzymaj i oddychaj spokojnie", s: 30 }] },
  guma: { name: "Guma", label: "Guma bez cukru", intro: "Rozpakuj gumę i żuj spokojnie. Usta mają zajęcie, impuls słabnie.",
    steps: [{ t: "Żuj powoli i równo", s: 30 }, { t: "Dalej żuj. Dłonie połóż na kolanach", s: 30 }] },
  woda: { name: "Woda", label: "Łyk zimnej wody", intro: "Weź szklankę zimnej wody. Pij małymi łykami i skup się na chłodzie.",
    steps: [{ t: "Mały łyk. Poczuj chłód w ustach", s: 30 }, { t: "Kolejne łyki, powoli. Dłonie na szklance", s: 30 }] },
  pilnik: { name: "Pilnik", label: "Pilnik zamiast zębów", intro: "Weź pilnik i wygładź to, co kusi: nierówny brzeg albo odstającą skórkę.",
    steps: [{ t: "Znajdź nierówny brzeg i wygładź go pilnikiem", s: 40 }, { t: "Sprawdź palcem. Gładko? Odłóż pilnik", s: 20 }] }
});

// Pytania na start
window.P90_JA = ["Jestem osobą, która dba o swoje dłonie.", "Uczę się reagować na stres inaczej.", "Moje dłonie zasługują na troskę.", "Panuję nad swoimi odruchami, krok po kroku."];
window.P90_TRIG = {
  emocje: [["stres", "Stres", "pulse"], ["nuda", "Nuda", "moon"], ["lek", "Lęk", "alert"], ["frustracja", "Frustracja", "flame"], ["skupienie", "Skupienie", "target"], ["zmeczenie", "Zmęczenie", "battery"]],
  miejsca: [["dom", "Dom, kanapa", "home"], ["praca", "Praca, komputer", "laptop"], ["telefon", "Telefon, serial", "phone"], ["auto", "Auto", "car"], ["nauka", "Nauka, szkoła", "book"], ["ludzie", "Przy ludziach", "users"]]
};
window.P90_KIEDY = [
  ["komputer", "Przy komputerze", "Praca, nauka, biurko", "laptop"],
  ["ekran", "Telefon albo serial", "Przewijanie, oglądanie", "phone"],
  ["stres", "Stres i presja", "Terminy, trudne rozmowy", "pulse"],
  ["nuda", "Nuda i czekanie", "Kolejka, przystanek, nic do roboty", "moon"],
  ["skupienie", "Pełne skupienie", "Głęboko w myślach, bez świadomości", "target"],
  ["ludzie", "Przy ludziach", "Rozmowy, spotkania, telefony", "users"],
  ["auto", "W aucie", "Korki, światła", "car"]
];
window.P90_TYP = [
  ["stres", "Obgryzam ze stresu", "Gryzę, gdy jest napięcie. Ciało uspokaja się w ten sposób.", "pulse"],
  ["nuda", "Obgryzam z nudów", "Gryzę, gdy nic się nie dzieje. Ręce szukają zajęcia.", "moon"],
  ["perfekcjonista", "Wyrównuję", "Zaczyna się od nierównego brzegu albo skórki. Muszę to „poprawić”.", "scissors"],
  ["skupienie", "Obgryzam w skupieniu", "Gryzę bez świadomości, gdy myślę, pracuję albo czytam.", "target"]
];
// Lista ochrony: co przygotować, dobrane do odpowiedzi
window.P90_OCHRONA = [
  { id: "krotkie", t: "Paznokcie krótko obcięte i wygładzone", d: "Mniej paznokcia to mniej do gryzienia.", dla: "zawsze" },
  { id: "pilnik", t: "Pilnik zawsze przy sobie", d: "W kieszeni, w torbie, przy komputerze.", dla: ["perfekcjonista"] },
  { id: "gniotek", t: "Gniotek przy biurku", d: "Ręce mają co robić, gdy myślisz.", dla: ["komputer", "praca", "skupienie", "nauka"] },
  { id: "kanapa", t: "Coś do rąk przy kanapie", d: "Piłeczka, kamyk albo pierścionek przy serialu.", dla: ["ekran", "telefon", "dom", "nuda"] },
  { id: "opaska", t: "Opaska przypominajka na nadgarstku", d: "Gdy ją zauważysz, sprawdź, gdzie są dłonie.", dla: ["skupienie", "ludzie"] },
  { id: "auto", t: "Gniotek w aucie", d: "Na korki i czerwone światła.", dla: ["auto"] },
  { id: "stres", t: "3 spokojne oddechy przed trudną sytuacją", d: "Rozmowa, egzamin, telefon: najpierw oddech.", dla: ["stres", "lek", "frustracja"] },
  { id: "olejek", t: "Olejek do skórek na widoku", d: "Gładka skórka mniej kusi.", dla: ["skorki", "perfekcjonista"] }
];
// Pytania dnia: odpowiedź własnymi słowami na ekranie Dziś
window.P90_PYTANIA = [
  "W jakiej sytuacji najbardziej chciało Ci się dziś gryźć?",
  "Co dziś pomogło Ci zatrzymać rękę?",
  "Jak się dziś czujesz ze swoimi dłońmi?",
  "Co powiedziałbyś/powiedziałabyś przyjacielowi, który obgryza paznokcie?",
  "Za co możesz siebie dziś pochwalić?",
  "Jaka emocja była dziś najsilniejsza?",
  "Co zrobisz inaczej jutro?",
  "Po co Ci zadbane dłonie? Napisz jedną konkretną sytuację.",
  "Kiedy dziś zauważyłeś/aś impuls, zanim zacząłeś/aś gryźć?",
  "Co Cię dziś najbardziej zmęczyło albo zdenerwowało?",
  "Jak zareagowało Twoje ciało, gdy impuls minął?",
  "Kto albo co dziś Cię wspierało?",
  "Co nowego zauważyłeś/aś o swoim nawyku w tym tygodniu?",
  "Jak będą wyglądać Twoje dłonie za miesiąc? Opisz to."
];
// Progi serii (kamienie milowe od 3 dni)
window.P90_PROGI = [3, 7, 14, 30, 60, 90];
// Program: 5 elementów metody HRT, po ludzku
window.P90_HRT = [
  ["Świadomość", "Zauważasz, kiedy, gdzie i dlaczego ręka idzie do ust.", "eye"],
  ["Ćwiczenie zastępcze", "Zamiast gryźć, robisz coś, czego nie da się robić razem z gryzieniem.", "hand"],
  ["Motywacja i wsparcie", "Wiesz, po co to robisz, i masz obok siebie ludzi.", "heart"],
  ["Rozluźnienie", "Uczysz ciało rozładowywać napięcie bez paznokci.", "wind"],
  ["Uogólnianie", "Ćwiczysz w każdej sytuacji, w której gryziesz, aż stanie się nawykiem.", "repeat"]
];
