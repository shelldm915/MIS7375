// MIS 7375 Homework 4 - patient intake form: validation (from HW3) plus fetch, cookie,
// local storage, fixed header/footer and timer features (new in HW4).
// All the edits are done here in JavaScript. The HTML attributes (required, pattern, minlength)
// are still in the HTML as a backup, but nothing depends on them.

let form;                 // the form element, set when the page loads
let errors = {};          // key = field key, value = current error message (empty if fine)
let touched = {};         // key = true once the user has left the field (or pressed Validate)

window.onload = async function () {
  form = document.getElementById("intakeForm");
  showPain();
  startClock();
  window.onscroll = shrinkHeader;
  shrinkHeader();
  await loadLists();        // wait for the state list and checkboxes to come in with fetch
  checkCookie();            // then see if this person has been here before
  startIdleTimer();
};

// if the user comes back with the browser Back button, turn the fields back on
window.onpageshow = function () {
  if (!form) return;
  form.elements["ssn"].disabled = false;
  form.elements["password"].disabled = false;
  form.elements["password2"].disabled = false;
};

// ---------- small helpers ----------

function val(name) {
  return form.elements[name].value;
}

// everything is a number or a letter if it passes these
const nameRegex = /^[A-Za-z'-]+$/;
const cityRegex = /^[A-Za-z][A-Za-z .'-]*$/;
const addressRegex = /^[A-Za-z0-9 .,#'\/-]+$/;
const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const userIdRegex = /^[A-Za-z0-9_-]+$/;

// ---------- validators ----------
// Each one gets the value and whether the user has already left the field.
// It returns an error message, or "" if the value is fine.
// "too short" and "required" messages wait until the user leaves the field (isTouched),
// so the form doesn't yell at you after the first letter.

const validators = {

  firstName: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "First name is required." : "";
    if (!nameRegex.test(v)) return "Letters, apostrophes and dashes only.";
    if (v.length > 30) return "First name can be at most 30 characters.";
    return "";
  },

  middleInitial: function (v) {
    if (v.length === 0) return "";                       // optional
    if (/[0-9]/.test(v)) return "No numbers in the middle initial.";
    if (!/^[A-Za-z]$/.test(v)) return "One letter only.";
    return "";
  },

  lastName: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "Last name is required." : "";
    if (!nameRegex.test(v)) return "Letters, apostrophes and dashes only.";
    if (v.length > 30) return "Last name can be at most 30 characters.";
    return "";
  },

  dob: function (v, isTouched) {
    const mm = val("dobMonth");
    const dd = val("dobDay");
    const yyyy = val("dobYear");
    if (mm === "" && dd === "" && yyyy === "") {
      return isTouched ? "Date of birth is required (MM / DD / YYYY)." : "";
    }
    if (/\D/.test(mm + dd + yyyy)) return "Use numbers only in the date boxes.";
    if (mm === "" || dd === "" || yyyy.length < 4) {
      return isTouched ? "Enter the month, day and a 4-digit year." : "";
    }
    const month = Number(mm);
    const day = Number(dd);
    const year = Number(yyyy);
    if (month < 1 || month > 12) return "Month must be 01 to 12.";
    const birth = new Date(year, month - 1, day);
    if (day < 1 || birth.getMonth() !== month - 1) return "That day doesn't exist in that month.";
    const today = new Date();
    if (birth > today) return "Date of birth can't be in the future.";
    const oldest = new Date(today.getFullYear() - 120, today.getMonth(), today.getDate());
    if (birth < oldest) return "Date of birth can't be more than 120 years ago.";
    return "";
  },

  ssn: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "Social security number is required." : "";
    if (/[^0-9-]/.test(v)) return "Numbers only, no letters or symbols.";
    if (v.replace(/-/g, "").length !== 9) return isTouched ? "Must be exactly 9 digits." : "";
    return "";
  },

  address1: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "Address line 1 is required." : "";
    if (!addressRegex.test(v)) return "Use letters, numbers, spaces and . , # ' / - only.";
    if (v.length > 30) return "Address line 1 can be at most 30 characters.";
    if (v.length < 2) return isTouched ? "Address line 1 needs at least 2 characters." : "";
    return "";
  },

  address2: function (v, isTouched) {
    if (v.length === 0) return "";                       // optional
    if (!addressRegex.test(v)) return "Use letters, numbers, spaces and . , # ' / - only.";
    if (v.length > 30) return "Address line 2 can be at most 30 characters.";
    if (v.length < 2) return isTouched ? "If you use address line 2 it needs at least 2 characters." : "";
    return "";
  },

  city: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "City is required." : "";
    if (!cityRegex.test(v)) return "Letters, spaces, periods, apostrophes and dashes only.";
    if (v.length > 30) return "City can be at most 30 characters.";
    if (v.length < 2) return isTouched ? "City needs at least 2 characters." : "";
    return "";
  },

  state: function (v, isTouched) {
    if (v === "") return isTouched ? "Choose a state." : "";
    return "";
  },

  zip: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "Zip code is required." : "";
    if (/\D/.test(v)) return "Numbers only.";
    if (v.length !== 5) return isTouched ? "Zip code must be exactly 5 digits." : "";
    return "";
  },

  email: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "Email address is required." : "";
    if (!emailRegex.test(v)) return isTouched ? "Use the format name@domain.com" : "";
    return "";
  },

  phone: function (v, isTouched) {
    if (v.length === 0) return "";                       // optional
    if (/[^0-9-]/.test(v)) return "Numbers only.";
    if (v.replace(/-/g, "").length !== 10) return isTouched ? "Phone must be 10 digits, like 713-555-0123." : "";
    return "";
  },

  reason: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "Please tell us why you are coming in." : "";
    if (/[<>]/.test(v)) return "Please leave out < and > characters.";
    if (v.length > 300) return "Keep it to 300 characters or less.";
    if (v.trim().length < 10) return isTouched ? "Give us at least 10 characters." : "";
    return "";
  },

  vaccinated: function (v, isTouched) {
    if (v === "") return isTouched ? "Choose one." : "";
    return "";
  },

  insurance: function (v, isTouched) {
    if (v === "") return isTouched ? "Choose one." : "";
    return "";
  },

  userId: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "User ID is required." : "";
    if (/^[0-9]/.test(v)) return "User ID can't start with a number.";
    if (!userIdRegex.test(v)) return "Letters, numbers, dash and underscore only. No spaces.";
    if (v.length > 20) return "User ID can be at most 20 characters.";
    if (v.length < 5) return isTouched ? "User ID needs at least 5 characters." : "";
    return "";
  },

  password: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "Password is required." : "";
    if (v.length < 8) return "Password needs at least 8 characters.";
    if (!/[A-Z]/.test(v)) return "Password needs at least 1 upper case letter.";
    if (!/[a-z]/.test(v)) return "Password needs at least 1 lower case letter.";
    if (!/[0-9]/.test(v)) return "Password needs at least 1 digit.";
    if (v.toLowerCase() === val("userId").toLowerCase()) return "Password can't be the same as your User ID.";
    return "";
  },

  password2: function (v, isTouched) {
    if (v.length === 0) return isTouched ? "Please re-enter the password." : "";
    if (v !== val("password")) return "The two passwords don't match.";
    return "";
  }
};

// ---------- formatting while the user types ----------

const formatters = {

  middleInitial: function (el) {
    el.value = el.value.toUpperCase();
  },

  email: function (el) {
    if (el.value !== el.value.toLowerCase()) el.value = el.value.toLowerCase();
  },

  // put the dashes in once there are 3 and 5 digits: 123-45-6789
  ssn: function (el) {
    if (/[^0-9-]/.test(el.value)) return;               // leave it alone so the error shows
    const digits = el.value.replace(/-/g, "").substring(0, 9);
    let out = digits;
    if (digits.length > 5) out = digits.substring(0, 3) + "-" + digits.substring(3, 5) + "-" + digits.substring(5);
    else if (digits.length > 3) out = digits.substring(0, 3) + "-" + digits.substring(3);
    el.value = out;
  },

  // 713-555-0123
  phone: function (el) {
    if (/[^0-9-]/.test(el.value)) return;
    const digits = el.value.replace(/-/g, "").substring(0, 10);
    let out = digits;
    if (digits.length > 6) out = digits.substring(0, 3) + "-" + digits.substring(3, 6) + "-" + digits.substring(6);
    else if (digits.length > 3) out = digits.substring(0, 3) + "-" + digits.substring(3);
    el.value = out;
  }
};

// ---------- showing and clearing messages ----------

function setError(key, message) {
  errors[key] = message;
  const box = document.getElementById("err-" + key);
  if (box) box.textContent = message;
  // mark the field(s) red while there is an error, put them back when it is fixed
  const fields = document.querySelectorAll("[data-key='" + key + "']");
  for (let i = 0; i < fields.length; i++) {
    if (message) fields[i].classList.add("invalid");
    else fields[i].classList.remove("invalid");
  }
}

function errorCount() {
  let count = 0;
  for (const key in errors) {
    if (errors[key]) count++;
  }
  return count;
}

// the value a validator should look at for a given key
function valueFor(key) {
  if (key === "dob") return "";                          // dob reads its own three boxes
  return form.elements[key].value;
}

function checkKey(key) {
  const message = validators[key](valueFor(key), touched[key] === true);
  setError(key, message);
}

// ---------- the on-the-fly handler: called from oninput, onblur and onchange ----------

function liveCheck(el, leaving) {
  const key = el.dataset.key;
  if (leaving) touched[key] = true;
  if (!leaving && formatters[key]) formatters[key](el);

  checkKey(key);

  // fields that depend on other fields
  if (key === "userId" && touched["password"]) checkKey("password");
  if ((key === "userId" || key === "password") && form.elements["password2"].value !== "") checkKey("password2");
}

// the three date boxes are one field, so only check it when focus has left all three.
// focus moves after blur fires, so wait a tick to see where it went
function leaveDob(el) {
  touched["dob"] = true;
  setTimeout(function () {
    const group = document.getElementById("dobGroup");
    if (!group.contains(document.activeElement)) checkKey("dob");
  }, 0);
}

// ---------- slider ----------

function showPain() {
  const level = Number(form.elements["painLevel"].value);
  let word;
  if (level === 0) word = "none";
  else if (level <= 3) word = "mild";
  else if (level <= 6) word = "moderate";
  else word = "severe";
  document.getElementById("painOut").textContent = level + " of 10 (" + word + ")";
}

// ---------- VALIDATE button ----------

function validateForm() {
  for (const key in validators) {
    touched[key] = true;
    checkKey(key);
  }
  const count = errorCount();
  const status = document.getElementById("status");
  const submitBtn = document.getElementById("submitBtn");

  if (count === 0) {
    status.textContent = "Everything looks good. Press Submit to send your information.";
    status.className = "status good";
    submitBtn.hidden = false;
  } else {
    status.textContent = "Please fix " + count + " problem" + (count === 1 ? "" : "s") + " shown in red before you can submit.";
    status.className = "status bad";
    submitBtn.hidden = true;
    // jump to the first field with a problem
    const first = document.querySelector(".invalid");
    if (first) first.focus();
  }
}

// any edit after a good validation takes the Submit button away until Validate is pressed again
function hideSubmit() {
  const submitBtn = document.getElementById("submitBtn");
  if (!submitBtn.hidden) {
    submitBtn.hidden = true;
    const status = document.getElementById("status");
    status.textContent = "You changed something. Press Validate again.";
    status.className = "status bad";
  }
}

// runs when Submit is pressed
function beforeSubmit() {
  validateForm();
  if (errorCount() > 0) return false;
  // GitHub pages can't take a POST, so the form is sent with GET. That puts the values in the
  // URL, so switch off the SSN and password fields first. Disabled fields are not sent.
  form.elements["ssn"].disabled = true;
  form.elements["password"].disabled = true;
  form.elements["password2"].disabled = true;
  return true;
}

// ---------- Review button: show what is on the form ----------

function esc(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function showReview() {
  let rows = "";
  for (let i = 0; i < form.elements.length; i++) {
    const el = form.elements[i];
    if (!el.name) continue;                              // skip things with no name
    if (el.type === "button" || el.type === "submit") continue;

    // checkboxes and radio buttons only count if they are checked
    if ((el.type === "checkbox" || el.type === "radio") && !el.checked) continue;

    let shown = el.value;
    if (el.type === "password") shown = "*".repeat(el.value.length);   // SSN and passwords stay hidden
    if (el.type === "checkbox") shown = "Yes";
    if (shown === "") shown = "(blank)";

    rows += "<tr><td>" + esc(el.dataset.label || el.name) + "</td><td>" + esc(shown) + "</td></tr>";
  }
  document.getElementById("reviewOutput").innerHTML =
    "<table class='review'><tr><th>Item</th><th>What you entered</th></tr>" + rows + "</table>";
}


// =====================================================================
//                         NEW IN HOMEWORK 4
// =====================================================================

// ---------- 1. FETCH API: read the state list and the checkboxes from separate files ----------

async function loadLists() {
  // state options come from states.html
  try {
    const response = await fetch("states.html");
    if (!response.ok) throw new Error("states.html returned " + response.status);
    const text = await response.text();
    document.getElementById("state").insertAdjacentHTML("beforeend", text);
  } catch (error) {
    console.log("Could not load the state list: " + error.message);
    document.getElementById("err-state").textContent =
      "The state list did not load. Use the page from its web address instead of opening the file directly, then refresh.";
  }

  // condition checkboxes come from conditions.json
  const box = document.getElementById("condBox");
  try {
    const response = await fetch("conditions.json");
    if (!response.ok) throw new Error("conditions.json returned " + response.status);
    const list = await response.json();
    box.innerHTML = "";
    for (let i = 0; i < list.length; i++) {
      const label = document.createElement("label");
      const check = document.createElement("input");
      check.type = "checkbox";
      check.name = "cond";
      check.value = list[i].value;
      check.dataset.label = list[i].label;
      label.appendChild(check);
      label.appendChild(document.createTextNode(" " + list[i].value));
      box.appendChild(label);
    }
  } catch (error) {
    console.log("Could not load the checkbox list: " + error.message);
    box.innerHTML = "<span class='error'>The list did not load. Refresh the page to try again.</span>";
  }
}


// ---------- 2. COOKIE: remember the first name ----------

const COOKIE_NAME = "intakeFirstName";
const COOKIE_HOURS = 48;                  // never longer than 48 hours
const STORAGE_KEY = "intakeFormData";

function setCookie(name, value, hours) {
  const expires = new Date(Date.now() + hours * 60 * 60 * 1000).toUTCString();
  let text = name + "=" + encodeURIComponent(value) + "; expires=" + expires + "; SameSite=Lax";
  if (location.protocol === "https:") text += "; Secure";
  document.cookie = text;
}

function getCookie(name) {
  const parts = document.cookie.split("; ");
  for (let i = 0; i < parts.length; i++) {
    const pair = parts[i].split("=");
    if (pair[0] === name) return decodeURIComponent(pair.slice(1).join("="));
  }
  return "";
}

function deleteCookie(name) {
  document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
}

// runs when the page loads: has this person been here before?
function checkCookie() {
  const name = getCookie(COOKIE_NAME);
  const greeting = document.getElementById("greeting");
  const returning = document.getElementById("returning");
  returning.innerHTML = "";

  if (name === "") {
    greeting.textContent = "Welcome, new user";
    return;
  }

  greeting.textContent = "Welcome back, " + name;
  form.elements["firstName"].value = name;          // prefill the first name box
  checkKey("firstName");

  // the "Not Jake" check box, built here because it only shows for returning visitors
  const label = document.createElement("label");
  label.className = "notMe";
  const check = document.createElement("input");
  check.type = "checkbox";
  check.id = "notMe";
  check.onchange = startNewUser;
  label.appendChild(check);
  label.appendChild(document.createTextNode(" Not " + name + "? Click here to start as a NEW USER."));
  returning.appendChild(label);

  // and a button to confirm it is them, which brings the saved answers back
  if (localStorage.getItem(STORAGE_KEY)) {
    const button = document.createElement("button");
    button.type = "button";
    button.id = "restoreBtn";
    button.className = "small";
    button.textContent = "Yes, that's me. Fill in my saved answers";
    button.onclick = restoreForm;
    returning.appendChild(button);
  }
}

// "Not Jake" was checked: forget the cookie and the saved answers, and clear the form
function startNewUser() {
  deleteCookie(COOKIE_NAME);
  localStorage.removeItem(STORAGE_KEY);
  clearForm();
  document.getElementById("greeting").textContent = "Welcome, new user";
  document.getElementById("returning").innerHTML = "";
  setStatus("Started over as a new user. Nothing from before was kept.", "good");
}

// the Remember me check box
function rememberChanged() {
  if (!form.elements["rememberMe"].checked) {
    deleteCookie(COOKIE_NAME);
    localStorage.removeItem(STORAGE_KEY);
    setStatus("OK. Nothing will be remembered, and anything saved before was deleted.", "good");
  } else {
    saveFirstName();
    saveForm();
    setStatus("OK. Your first name and answers will be remembered for 48 hours.", "good");
  }
}

// save the cookie when the first name is good (and Remember me is on)
function saveFirstName() {
  if (!form.elements["rememberMe"].checked) return;
  const name = form.elements["firstName"].value.trim();
  if (name !== "" && validators.firstName(name, true) === "") setCookie(COOKIE_NAME, name, COOKIE_HOURS);
}


// ---------- 3. LOCAL STORAGE: save everything that is not secret ----------

// these are never saved
const secretFields = ["ssn", "password", "password2"];

// called by the form's onchange, which fires when a field is left or a box is clicked
function saveForm() {
  if (!form.elements["rememberMe"].checked) return;
  saveFirstName();

  const data = {};
  for (let i = 0; i < form.elements.length; i++) {
    const el = form.elements[i];
    if (!el.name || el.type === "button" || el.type === "submit") continue;
    if (secretFields.includes(el.name) || el.name === "rememberMe") continue;

    if (el.type === "checkbox") {
      if (!data[el.name]) data[el.name] = [];
      if (el.checked) data[el.name].push(el.value);
    } else if (el.type === "radio") {
      if (el.checked) data[el.name] = el.value;
    } else {
      data[el.name] = el.value;
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// put the saved answers back into the form
function restoreForm() {
  let data;
  try {
    data = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch (error) {
    data = null;
  }
  if (!data) {
    setStatus("There were no saved answers to fill in.", "bad");
    return;
  }

  for (let i = 0; i < form.elements.length; i++) {
    const el = form.elements[i];
    if (!el.name || !(el.name in data)) continue;
    if (el.type === "checkbox") el.checked = data[el.name].includes(el.value);
    else if (el.type === "radio") el.checked = (el.value === data[el.name]);
    else el.value = data[el.name];
  }

  showPain();
  // run the checks quietly so messages only show for things that are really wrong
  for (const key in validators) checkKey(key);
  const button = document.getElementById("restoreBtn");
  if (button) button.remove();
  setStatus("Your saved answers are back. Your SSN and passwords are never saved, so type those again.", "good");
}

function clearForm() {
  form.reset();
  touched = {};
  for (const key in validators) setError(key, "");
  form.elements["ssn"].disabled = false;
  form.elements["password"].disabled = false;
  form.elements["password2"].disabled = false;
  document.getElementById("submitBtn").hidden = true;
  document.getElementById("reviewOutput").innerHTML = "";
  showPain();
}

function setStatus(text, kind) {
  const status = document.getElementById("status");
  status.textContent = text;
  status.className = "status " + kind;
}


// ---------- 4. HEADER: stays on screen, and gets smaller once you scroll ----------

// Shrink after scrolling 100px, grow back only near the top (under 20px). The gap between the two
// numbers matters: if one number did both jobs, the header changing size would move the page
// and the header would flicker back and forth.
function shrinkHeader() {
  const header = document.getElementById("pageHeader");
  if (window.scrollY > 100) header.classList.add("shrunk");
  else if (window.scrollY < 20) header.classList.remove("shrunk");
}


// ---------- 5. TIME BASED EVENTS ----------

// (a) a clock in the header that changes every second
function startClock() {
  showClock();
  setInterval(tick, 1000);
}

function showClock() {
  const now = new Date();
  document.getElementById("clock").textContent =
    now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }) +
    "  " + now.toLocaleTimeString("en-US");
}

// (b) a timeout: warn after a while with no activity, then clear the form if nobody answers
const IDLE_SECONDS = 300;      // 5 minutes with nothing happening
const WARNING_SECONDS = 60;    // the warning shows for the last 60 seconds
let lastActivity = Date.now();
let warningShowing = false;

function startIdleTimer() {
  const events = ["input", "click", "keydown", "change"];
  for (let i = 0; i < events.length; i++) {
    document.addEventListener(events[i], function () {
      if (!warningShowing) lastActivity = Date.now();
    });
  }
}

// runs every second
function tick() {
  showClock();
  const idle = Math.floor((Date.now() - lastActivity) / 1000);
  const left = IDLE_SECONDS - idle;

  if (left <= 0) {
    timeOut();
  } else if (left <= WARNING_SECONDS) {
    warningShowing = true;
    document.getElementById("modalSeconds").textContent = left;
    document.getElementById("timeoutModal").hidden = false;
  }
}

function keepGoing() {
  warningShowing = false;
  lastActivity = Date.now();
  document.getElementById("timeoutModal").hidden = true;
}

function timeOut() {
  warningShowing = false;
  lastActivity = Date.now();
  document.getElementById("timeoutModal").hidden = true;
  // clear the form for privacy. Saved answers stay in local storage if Remember me is on.
  const keep = form.elements["rememberMe"].checked;
  clearForm();
  form.elements["rememberMe"].checked = keep;
  setStatus("The form was cleared because it sat idle for 5 minutes.", "bad");
}
