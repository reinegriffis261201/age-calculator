"use strict";

const $ = (id) => document.getElementById(id);
const birthInput = $("birthDate");
const atInput = $("atDate");
const HISTORY_KEY = "age-calculator-history";
let lastSummary = "";

function parseDate(value) {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function toInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}

function fmt(n) {
  return n.toLocaleString("en-US");
}

// Add whole months, clamping to the last day of a shorter month
// (31 Jan + 1 month = 28 Feb, not 3 Mar).
function addMonths(date, count) {
  const target = new Date(date.getFullYear(), date.getMonth() + count, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return target;
}

// Exact age breakdown: whole years, then whole months, then days.
function ageBreakdown(birth, at) {
  let years = at.getFullYear() - birth.getFullYear();
  if (addMonths(birth, years * 12) > at) years -= 1;
  let months = 0;
  while (months < 11 && addMonths(birth, years * 12 + months + 1) <= at) months += 1;
  const cursor = addMonths(birth, years * 12 + months);
  const days = Math.round((at - cursor) / 86400000);
  return { years, months, days };
}

function nextBirthday(birth, at) {
  // Feb 29 birthdays are celebrated on Feb 28 in non-leap years here.
  const make = (year) => {
    const d = new Date(year, birth.getMonth(), birth.getDate());
    if (d.getMonth() !== birth.getMonth()) return new Date(year, 1, 28);
    return d;
  };
  let next = make(at.getFullYear());
  if (next < at) next = make(at.getFullYear() + 1);
  const daysAway = Math.round((next - at) / 86400000);
  return { date: next, daysAway, turning: next.getFullYear() - birth.getFullYear() };
}

const ZODIAC = [
  ["Capricorn ♑", 1, 19], ["Aquarius ♒", 2, 18], ["Pisces ♓", 3, 20],
  ["Aries ♈", 4, 19], ["Taurus ♉", 5, 20], ["Gemini ♊", 6, 20],
  ["Cancer ♋", 7, 22], ["Leo ♌", 8, 22], ["Virgo ♍", 9, 22],
  ["Libra ♎", 10, 22], ["Scorpio ♏", 11, 21], ["Sagittarius ♐", 12, 21],
  ["Capricorn ♑", 12, 31]
];

function zodiac(birth) {
  const m = birth.getMonth() + 1;
  const d = birth.getDate();
  for (const [name, endMonth, endDay] of ZODIAC) {
    if (m < endMonth || (m === endMonth && d <= endDay)) return name;
  }
  return "Capricorn ♑";
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
  catch { return []; }
}

function renderHistory() {
  const list = $("historyList");
  const items = loadHistory();
  list.innerHTML = items.length
    ? items.map((item) => "<li>" + item + "</li>").join("")
    : "<li class=\"muted\">No calculations yet.</li>";
}

function saveHistory(entry) {
  const items = loadHistory().filter((item) => item !== entry);
  items.unshift(entry);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 5)));
  renderHistory();
}

function calculate(save) {
  const birth = parseDate(birthInput.value);
  const at = parseDate(atInput.value) || new Date();
  if (!birth) {
    $("ageLine").textContent = "Pick a birth date to start.";
    $("detailLine").textContent = "";
    $("totalsGrid").innerHTML = "";
    lastSummary = "";
    return;
  }
  if (birth > at) {
    $("ageLine").textContent = "Birth date is after the “age at” date.";
    $("detailLine").textContent = "Swap them, or pick an earlier birth date.";
    $("totalsGrid").innerHTML = "";
    lastSummary = "";
    return;
  }

  const age = ageBreakdown(birth, at);
  const totalDays = Math.round((at - birth) / 86400000);
  const next = nextBirthday(birth, at);
  const sign = zodiac(birth);

  $("statYears").textContent = age.years;
  $("statDays").textContent = fmt(totalDays);
  $("statNext").textContent = next.daysAway === 0 ? "🎂 today" : next.daysAway;
  $("statZodiac").textContent = sign.split(" ")[1] || sign;

  $("ageLine").textContent =
    age.years + " years, " + age.months + " months, " + age.days + " days old";
  $("detailLine").textContent =
    "Born on a " + WEEKDAYS[birth.getDay()] + " · " + sign +
    (next.daysAway === 0
      ? " · Happy birthday — turning " + next.turning + " today! 🎉"
      : " · Next birthday in " + next.daysAway + " days, turning " + next.turning +
        " on " + next.date.toLocaleDateString("en-GB"));

  const cells = [
    [fmt(totalDays), "total days"],
    [fmt(Math.floor(totalDays / 7)), "total weeks"],
    [fmt(age.years * 12 + age.months), "total months"],
    [fmt(totalDays * 24), "total hours"],
    [fmt(totalDays * 24 * 60), "total minutes"],
    [fmt(totalDays * 24 * 3600), "total seconds"]
  ];
  $("totalsGrid").innerHTML = cells
    .map(([value, label]) => "<div class=\"cell\"><b>" + value + "</b><span>" + label + "</span></div>")
    .join("");

  lastSummary =
    "Age: " + age.years + " years, " + age.months + " months, " + age.days + " days" +
    " (" + fmt(totalDays) + " days total) · Born " + birthInput.value +
    " · " + sign + " · Next birthday in " + next.daysAway + " days (turning " + next.turning + ")";

  if (save) saveHistory(lastSummary);
}

birthInput.addEventListener("change", () => calculate(true));
atInput.addEventListener("change", () => calculate(true));

document.querySelectorAll("#presetChips button[data-birth]").forEach((btn) => {
  btn.addEventListener("click", () => {
    birthInput.value = btn.dataset.birth;
    calculate(true);
  });
});

$("todayBtn").addEventListener("click", () => {
  atInput.value = toInputValue(new Date());
  calculate(true);
});

$("copyBtn").addEventListener("click", async () => {
  if (!lastSummary) {
    $("copyNote").textContent = "Pick a birth date first.";
    return;
  }
  try {
    await navigator.clipboard.writeText(lastSummary);
    $("copyNote").textContent = "Copied ✓";
  } catch {
    $("copyNote").textContent = lastSummary;
  }
});

$("clearBtn").addEventListener("click", () => {
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
});

atInput.value = toInputValue(new Date());
renderHistory();
calculate(false);
