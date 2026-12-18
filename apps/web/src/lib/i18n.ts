// Key screens for operatives in the languages most spoken on UK sites. The text of plans, notes and concerns stays as
// written; in the full app it is machine translated on the server and marked as such. Toolbox talks come translated.

export type LangCode = "en" | "pl" | "ro" | "lt" | "bg" | "pt" | "uk";

export const LANGS: { code: LangCode; name: string; english: string }[] = [
  { code: "en", name: "English", english: "English" },
  { code: "pl", name: "Polski", english: "Polish" },
  { code: "ro", name: "Română", english: "Romanian" },
  { code: "lt", name: "Lietuvių", english: "Lithuanian" },
  { code: "bg", name: "Български", english: "Bulgarian" },
  { code: "pt", name: "Português", english: "Portuguese" },
  { code: "uk", name: "Українська", english: "Ukrainian" },
];

/** Picks a language from the profile's languages: the first non-English one spoken natively. */
export function langFromProfile(langs: { name: string; level: string }[] | undefined): LangCode {
  const native = (langs ?? []).filter((l) => l.level === "native").map((l) => l.name.toLowerCase());
  return LANGS.find((l) => l.code !== "en" && native.some((n) => n.includes(l.english.toLowerCase()) || n.includes(l.name.toLowerCase())))?.code ?? "en";
}

const en = {
  tabToday: "Today", tabWeather: "Weather", tabWelfare: "Welfare", tabTalks: "Toolbox talks",
  language: "Language", briefing: "Today's briefing", sentAt: "Sent at {t}", notSent: "Goes out at 6:00am", gotIt: "Got it, I've read this", readThanks: "Thanks, marked as read",
  where: "Where work is happening", whosOn: "Who's on site", people: "people", lifts: "Deliveries and crane lifts", weather: "Weather warnings",
  noWarnings: "No weather warnings in working hours", stop: "Stop", caution: "Take care", noPlan: "No plan for today yet", note: "Message from the site manager",
  welfare: "Welfare and wellbeing", raise: "Raise a concern", anon: "Send without my name", concernHint: "What's wrong? Nobody sees your name unless you choose to add it.",
  send: "Send", code: "Your code to check for replies", talk: "Need to talk to someone?", rate: "Rate the welfare on this site", saved: "Saved, thank you",
  talks: "Toolbox talks", sign: "I understand, sign", signed: "Signed", translated: "Translated. Ask your supervisor if anything is unclear.",
  kind_safety: "Safety", kind_bullying: "Bullying or harassment", kind_welfare: "Welfare facilities", kind_pay: "Pay", kind_wellbeing: "Someone's wellbeing", kind_other: "Something else",
  lighthouse: "Lighthouse construction charity, 24/7", hardhat: "Text HARDHAT to 85258", samaritans: "Samaritans, free, 24/7", emergency: "In an emergency, call 999",
  replies: "Replies", noReplies: "No reply yet", check: "Check", atRisk: "Work at risk",
};

export type Key = keyof typeof en;

const pl: Record<Key, string> = {
  tabToday: "Dziś", tabWeather: "Pogoda", tabWelfare: "Socjal", tabTalks: "Szkolenia BHP",
  language: "Język", briefing: "Dzisiejsza odprawa", sentAt: "Wysłano o {t}", notSent: "Wysyłka o 6:00", gotIt: "Rozumiem, przeczytałem", readThanks: "Dziękujemy, oznaczono jako przeczytane",
  where: "Gdzie trwają prace", whosOn: "Kto jest na budowie", people: "osób", lifts: "Dostawy i dźwigi", weather: "Ostrzeżenia pogodowe",
  noWarnings: "Brak ostrzeżeń w godzinach pracy", stop: "Stop", caution: "Uwaga", noPlan: "Brak planu na dziś", note: "Wiadomość od kierownika budowy",
  welfare: "Socjal i samopoczucie", raise: "Zgłoś problem", anon: "Wyślij bez nazwiska", concernHint: "Co się dzieje? Nikt nie zobaczy Twojego nazwiska, chyba że je dodasz.",
  send: "Wyślij", code: "Twój kod do sprawdzania odpowiedzi", talk: "Potrzebujesz z kimś porozmawiać?", rate: "Oceń zaplecze socjalne na tej budowie", saved: "Zapisano, dziękujemy",
  talks: "Szkolenia BHP", sign: "Rozumiem, podpisuję", signed: "Podpisano", translated: "Tłumaczenie. Jeśli coś jest niejasne, zapytaj brygadzistę.",
  kind_safety: "Bezpieczeństwo", kind_bullying: "Mobbing lub nękanie", kind_welfare: "Zaplecze socjalne", kind_pay: "Wynagrodzenie", kind_wellbeing: "Samopoczucie kolegi", kind_other: "Coś innego",
  lighthouse: "Lighthouse, fundacja budowlańców, 24/7", hardhat: "SMS o treści HARDHAT na 85258", samaritans: "Samaritans, bezpłatnie, 24/7", emergency: "W nagłym wypadku dzwoń 999",
  replies: "Odpowiedzi", noReplies: "Brak odpowiedzi", check: "Sprawdź", atRisk: "Prace zagrożone",
};

const ro: Record<Key, string> = {
  tabToday: "Azi", tabWeather: "Vremea", tabWelfare: "Condiții", tabTalks: "Instructaje",
  language: "Limba", briefing: "Instructajul de azi", sentAt: "Trimis la {t}", notSent: "Se trimite la 6:00", gotIt: "Am înțeles, am citit", readThanks: "Mulțumim, marcat ca citit",
  where: "Unde se lucrează", whosOn: "Cine e pe șantier", people: "persoane", lifts: "Livrări și ridicări cu macaraua", weather: "Avertizări meteo",
  noWarnings: "Nicio avertizare în orele de lucru", stop: "Stop", caution: "Atenție", noPlan: "Încă nu există plan pentru azi", note: "Mesaj de la șeful de șantier",
  welfare: "Condiții și stare de bine", raise: "Raportează o problemă", anon: "Trimite fără numele meu", concernHint: "Ce s-a întâmplat? Nimeni nu îți vede numele decât dacă îl adaugi.",
  send: "Trimite", code: "Codul tău pentru a vedea răspunsurile", talk: "Ai nevoie să vorbești cu cineva?", rate: "Evaluează condițiile de pe acest șantier", saved: "Salvat, mulțumim",
  talks: "Instructaje", sign: "Am înțeles, semnez", signed: "Semnat", translated: "Traducere. Întreabă-l pe șef dacă ceva nu e clar.",
  kind_safety: "Siguranță", kind_bullying: "Hărțuire", kind_welfare: "Condiții de igienă și odihnă", kind_pay: "Plată", kind_wellbeing: "Starea unui coleg", kind_other: "Altceva",
  lighthouse: "Lighthouse, organizație caritabilă pentru construcții, 24/7", hardhat: "Trimite SMS HARDHAT la 85258", samaritans: "Samaritans, gratuit, 24/7", emergency: "În caz de urgență sună la 999",
  replies: "Răspunsuri", noReplies: "Niciun răspuns încă", check: "Verifică", atRisk: "Lucrări în pericol",
};

const lt: Record<Key, string> = {
  tabToday: "Šiandien", tabWeather: "Orai", tabWelfare: "Buitis", tabTalks: "Instruktažai",
  language: "Kalba", briefing: "Šiandienos instruktažas", sentAt: "Išsiųsta {t}", notSent: "Siunčiama 6:00", gotIt: "Supratau, perskaičiau", readThanks: "Ačiū, pažymėta kaip perskaityta",
  where: "Kur vyksta darbai", whosOn: "Kas yra statybvietėje", people: "žmonės", lifts: "Pristatymai ir krano darbai", weather: "Orų įspėjimai",
  noWarnings: "Darbo valandomis įspėjimų nėra", stop: "Stop", caution: "Atsargiai", noPlan: "Šiandienos plano dar nėra", note: "Žinutė iš darbų vadovo",
  welfare: "Buitis ir savijauta", raise: "Pranešti apie problemą", anon: "Siųsti be mano vardo", concernHint: "Kas negerai? Niekas nematys jūsų vardo, nebent jį pridėsite.",
  send: "Siųsti", code: "Jūsų kodas atsakymams patikrinti", talk: "Reikia su kuo nors pasikalbėti?", rate: "Įvertinkite buitines sąlygas šioje statybvietėje", saved: "Išsaugota, ačiū",
  talks: "Instruktažai", sign: "Supratau, pasirašau", signed: "Pasirašyta", translated: "Išversta. Jei kas neaišku, klauskite meistro.",
  kind_safety: "Sauga", kind_bullying: "Patyčios ar priekabiavimas", kind_welfare: "Buitinės patalpos", kind_pay: "Atlyginimas", kind_wellbeing: "Kolegos savijauta", kind_other: "Kita",
  lighthouse: "Lighthouse statybininkų labdara, 24/7", hardhat: "SMS HARDHAT numeriu 85258", samaritans: "Samaritans, nemokamai, 24/7", emergency: "Skubiu atveju skambinkite 999",
  replies: "Atsakymai", noReplies: "Atsakymo dar nėra", check: "Tikrinti", atRisk: "Darbai rizikoje",
};

const bg: Record<Key, string> = {
  tabToday: "Днес", tabWeather: "Времето", tabWelfare: "Битови условия", tabTalks: "Инструктажи",
  language: "Език", briefing: "Днешен инструктаж", sentAt: "Изпратено в {t}", notSent: "Изпраща се в 6:00", gotIt: "Разбрах, прочетох", readThanks: "Благодарим, отбелязано като прочетено",
  where: "Къде се работи", whosOn: "Кой е на обекта", people: "души", lifts: "Доставки и работа с крана", weather: "Предупреждения за времето",
  noWarnings: "Няма предупреждения в работното време", stop: "Стоп", caution: "Внимание", noPlan: "Все още няма план за днес", note: "Съобщение от ръководителя на обекта",
  welfare: "Битови условия и благосъстояние", raise: "Сигнализирай за проблем", anon: "Изпрати без името ми", concernHint: "Какъв е проблемът? Никой не вижда името ви, освен ако не го добавите.",
  send: "Изпрати", code: "Вашият код за проверка на отговорите", talk: "Нуждаете се да поговорите с някого?", rate: "Оценете битовите условия на обекта", saved: "Запазено, благодарим",
  talks: "Инструктажи", sign: "Разбрах, подписвам", signed: "Подписано", translated: "Преведено. Попитайте бригадира, ако нещо не е ясно.",
  kind_safety: "Безопасност", kind_bullying: "Тормоз", kind_welfare: "Битови помещения", kind_pay: "Заплащане", kind_wellbeing: "Състоянието на колега", kind_other: "Друго",
  lighthouse: "Lighthouse, благотворителна организация в строителството, 24/7", hardhat: "SMS с текст HARDHAT на 85258", samaritans: "Samaritans, безплатно, 24/7", emergency: "При спешен случай звънете на 999",
  replies: "Отговори", noReplies: "Все още няма отговор", check: "Провери", atRisk: "Застрашени дейности",
};

const pt: Record<Key, string> = {
  tabToday: "Hoje", tabWeather: "Tempo", tabWelfare: "Bem-estar", tabTalks: "Formações de segurança",
  language: "Idioma", briefing: "Briefing de hoje", sentAt: "Enviado às {t}", notSent: "É enviado às 6:00", gotIt: "Entendi, já li", readThanks: "Obrigado, marcado como lido",
  where: "Onde se está a trabalhar", whosOn: "Quem está na obra", people: "pessoas", lifts: "Entregas e elevações com grua", weather: "Avisos meteorológicos",
  noWarnings: "Sem avisos no horário de trabalho", stop: "Parar", caution: "Cuidado", noPlan: "Ainda não há plano para hoje", note: "Mensagem do encarregado da obra",
  welfare: "Instalações e bem-estar", raise: "Comunicar um problema", anon: "Enviar sem o meu nome", concernHint: "O que se passa? Ninguém vê o seu nome a não ser que o adicione.",
  send: "Enviar", code: "O seu código para ver respostas", talk: "Precisa de falar com alguém?", rate: "Avalie as instalações desta obra", saved: "Guardado, obrigado",
  talks: "Formações de segurança", sign: "Compreendo, assinar", signed: "Assinado", translated: "Tradução. Pergunte ao encarregado se algo não estiver claro.",
  kind_safety: "Segurança", kind_bullying: "Assédio", kind_welfare: "Instalações", kind_pay: "Pagamento", kind_wellbeing: "Bem-estar de um colega", kind_other: "Outra coisa",
  lighthouse: "Lighthouse, instituição de apoio à construção, 24/7", hardhat: "SMS HARDHAT para 85258", samaritans: "Samaritans, grátis, 24/7", emergency: "Em caso de emergência ligue 999",
  replies: "Respostas", noReplies: "Ainda sem resposta", check: "Ver", atRisk: "Trabalhos em risco",
};

const uk: Record<Key, string> = {
  tabToday: "Сьогодні", tabWeather: "Погода", tabWelfare: "Побут", tabTalks: "Інструктажі",
  language: "Мова", briefing: "Сьогоднішній інструктаж", sentAt: "Надіслано о {t}", notSent: "Надсилається о 6:00", gotIt: "Зрозумів, прочитав", readThanks: "Дякуємо, позначено як прочитане",
  where: "Де ведуться роботи", whosOn: "Хто на об'єкті", people: "осіб", lifts: "Доставки та роботи крана", weather: "Погодні попередження",
  noWarnings: "Немає попереджень у робочий час", stop: "Стоп", caution: "Обережно", noPlan: "Плану на сьогодні ще немає", note: "Повідомлення від керівника об'єкта",
  welfare: "Побут і самопочуття", raise: "Повідомити про проблему", anon: "Надіслати без імені", concernHint: "Що сталося? Ніхто не побачить вашого імені, якщо ви його не додасте.",
  send: "Надіслати", code: "Ваш код для перевірки відповідей", talk: "Хочете з кимось поговорити?", rate: "Оцініть побутові умови на цьому об'єкті", saved: "Збережено, дякуємо",
  talks: "Інструктажі", sign: "Зрозумів, підписую", signed: "Підписано", translated: "Переклад. Якщо щось незрозуміло, запитайте бригадира.",
  kind_safety: "Безпека", kind_bullying: "Цькування чи домагання", kind_welfare: "Побутові приміщення", kind_pay: "Оплата", kind_wellbeing: "Самопочуття колеги", kind_other: "Інше",
  lighthouse: "Lighthouse, благодійна організація будівельників, 24/7", hardhat: "SMS HARDHAT на 85258", samaritans: "Samaritans, безкоштовно, 24/7", emergency: "У надзвичайній ситуації телефонуйте 999",
  replies: "Відповіді", noReplies: "Відповіді ще немає", check: "Перевірити", atRisk: "Роботи під загрозою",
};

const DICT: Record<LangCode, Record<Key, string>> = { en, pl, ro, lt, bg, pt, uk };

export function tr(lang: LangCode, key: Key, vars: Record<string, string> = {}): string {
  let s = DICT[lang]?.[key] ?? en[key];
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

/** Toolbox talks with their translations. Ones without a translation show in English with a note. */
export const TALKS: { id: string; topic: Partial<Record<LangCode, string>> & { en: string }; text: Partial<Record<LangCode, string>> & { en: string } }[] = [
  {
    id: "winter",
    topic: { en: "Winter working: ice, cold and short days", pl: "Praca zimą: lód, zimno i krótkie dni", ro: "Lucrul iarna: gheață, frig și zile scurte", lt: "Darbas žiemą: ledas, šaltis ir trumpos dienos", bg: "Работа през зимата: лед, студ и къси дни", pt: "Trabalhar no inverno: gelo, frio e dias curtos", uk: "Робота взимку: лід, холод і короткі дні" },
    text: {
      en: "Walkways, ramps and scaffold boards can ice over before the 7:30 start. Report any ice to the gate and don't use a route until it's gritted. Wear layers and gloves, take warm drinks at breaks, and tell your supervisor if a workmate seems confused or very cold. Work lights go on from 3:30pm: don't work in the dark.",
      pl: "Przejścia, rampy i deski rusztowań mogą być oblodzone przed 7:30. Zgłaszaj lód przy bramie i nie korzystaj z trasy, dopóki nie zostanie posypana. Ubieraj się na cebulkę, noś rękawice, pij ciepłe napoje w przerwach i powiedz brygadziście, jeśli kolega wydaje się zdezorientowany lub bardzo zmarznięty. Oświetlenie włącza się od 15:30: nie pracuj po ciemku.",
      ro: "Căile de acces, rampele și podinele schelei pot îngheța înainte de ora 7:30. Raportează gheața la poartă și nu folosi traseul până nu e presărat cu sare. Îmbracă-te în straturi, poartă mănuși, bea ceva cald în pauze și spune-i șefului dacă un coleg pare confuz sau foarte înfrigurat. Luminile de lucru se aprind de la 15:30: nu lucra pe întuneric.",
      lt: "Takai, rampos ir pastolių lentos gali apledėti dar iki 7:30. Apie ledą praneškite prie vartų ir nenaudokite maršruto, kol jis nebus pabarstytas. Rengkitės sluoksniais, mūvėkite pirštines, per pertraukas gerkite šiltus gėrimus ir pasakykite meistrui, jei kolega atrodo sutrikęs ar labai sušalęs. Darbo šviesos įjungiamos nuo 15:30: nedirbkite tamsoje.",
      bg: "Пътеките, рампите и дъските на скелето могат да се заледят преди 7:30. Съобщавайте за лед на портала и не използвайте маршрута, докато не бъде опесъчен. Обличайте се на пластове, носете ръкавици, пийте топли напитки в почивките и кажете на бригадира, ако колега изглежда объркан или много премръзнал. Работното осветление се включва от 15:30: не работете на тъмно.",
      pt: "Passadiços, rampas e pranchas do andaime podem gelar antes das 7:30. Comunique o gelo no portão e não use o caminho até ter sal. Vista várias camadas e luvas, beba algo quente nas pausas e avise o encarregado se um colega parecer confuso ou com muito frio. A iluminação liga a partir das 15:30: não trabalhe às escuras.",
      uk: "Проходи, пандуси та дошки риштувань можуть обмерзнути до 7:30. Повідомляйте про лід на воротах і не користуйтеся маршрутом, доки його не посиплять. Вдягайтеся шарами, носіть рукавиці, пийте теплі напої на перервах і скажіть бригадиру, якщо колега виглядає розгубленим або дуже змерзлим. Робоче освітлення вмикається з 15:30: не працюйте в темряві.",
    },
  },
  {
    id: "silica",
    topic: { en: "Silica dust", pl: "Pył krzemionkowy", ro: "Praful de siliciu", lt: "Silicio dulkės", bg: "Силициев прах", pt: "Pó de sílica", uk: "Кремнієвий пил" },
    text: {
      en: "Cutting blocks, bricks or concrete makes silica dust. Use on-tool extraction or water every time, and wear an FFP3 mask that's been face-fit tested.",
      pl: "Cięcie bloczków, cegieł lub betonu wytwarza pył krzemionkowy. Zawsze używaj odciągu na narzędziu lub wody i noś maskę FFP3 z testem dopasowania.",
      ro: "Tăierea blocurilor, cărămizilor sau betonului produce praf de siliciu. Folosește de fiecare dată aspirare pe sculă sau apă și poartă o mască FFP3 testată pe față.",
      lt: "Pjaunant blokelius, plytas ar betoną susidaro silicio dulkės. Visada naudokite nusiurbimą ant įrankio arba vandenį ir dėvėkite pritaikytą FFP3 kaukę.",
      bg: "Рязането на блокчета, тухли или бетон образува силициев прах. Винаги използвайте прахоулавяне на инструмента или вода и носете маска FFP3 с тест за прилягане.",
      pt: "Cortar blocos, tijolos ou betão produz pó de sílica. Use sempre aspiração na ferramenta ou água e uma máscara FFP3 com teste de ajuste facial.",
      uk: "Різання блоків, цегли чи бетону утворює кремнієвий пил. Завжди використовуйте відсмоктування на інструменті або воду й носіть маску FFP3, підібрану за тестом прилягання.",
    },
  },
  {
    id: "crane",
    topic: { en: "Lifting operations and exclusion zones", pl: "Prace dźwigowe i strefy wykluczenia", ro: "Operațiuni de ridicare și zone interzise", lt: "Kėlimo darbai ir draudžiamos zonos", bg: "Повдигане и забранени зони", pt: "Operações de elevação e zonas de exclusão", uk: "Вантажопідйомні роботи та зони заборони" },
    text: {
      en: "Never walk under a suspended load. Keep out of the lift zone marked by the banksman, and follow their signals only. Lifts stop when gusts reach the limit on the lift plan, so expect changes on windy days.",
      pl: "Nigdy nie przechodź pod zawieszonym ładunkiem. Nie wchodź do strefy wyznaczonej przez sygnalistę i stosuj się tylko do jego sygnałów. Przy porywach wiatru powyżej limitu z planu podnoszenia prace dźwigowe są wstrzymywane, więc w wietrzne dni plan może się zmienić.",
      ro: "Nu trece niciodată pe sub o sarcină suspendată. Stai în afara zonei marcate de semnalizator și urmează doar semnalele lui. Ridicările se opresc când rafalele ating limita din planul de ridicare, deci în zilele cu vânt pot apărea schimbări.",
      uk: "Ніколи не проходьте під підвішеним вантажем. Не заходьте в зону, позначену стропальником, і виконуйте лише його сигнали. Підйоми зупиняються, коли пориви вітру досягають межі з плану підйому, тож у вітряні дні можливі зміни.",
    },
  },
];
