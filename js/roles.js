let role = "user", tickets = [];
try { role = localStorage.getItem("vg-role") || "user"; tickets = JSON.parse(localStorage.getItem("vg-tickets")) || []; } catch (e) {}
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const saveStations = () => keep("vg-stations", JSON.stringify(STATIONS));
const saveTickets = () => keep("vg-tickets", JSON.stringify(tickets));
const cards = list => `<div class="grid">${list.map(([n, l]) => `<div class="card"><p class="big">${n}</p>${l}</div>`).join("")}</div>`;
const table = (head, rows) => rows.length ? `<div class="table"><table><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table></div>` : "<p>Nothing to show yet.</p>";
const act = (name, id, text, cls = "") => `<button class="${cls}" data-act="${name}" data-v="${id}">${text}</button>`;
const bookingRows = list => list.map(b => [station(b.station).name, esc(b.vehicle), esc(b.date), esc(b.time), act("cancel", b.id, "Cancel", "danger")]);
const heads = ["Station", "Vehicle", "Date", "Time", ""];

views.user = () => {
  const next = bookings.filter(b => new Date(b.date + "T" + b.time) > new Date());
  app.innerHTML = `<h1>User dashboard</h1>${cards([[next.length, "Upcoming bookings"], [bookings.length, "All bookings"], [tickets.filter(t => !t.done).length, "Open tickets"]])}
  <p><a class="btn" href="#stations">Book a slot</a> <a class="btn" href="#calculator">Estimate cost</a> <a class="btn" href="#help">Get help</a></p>
  <h2>Upcoming</h2>${table(heads, bookingRows(next))}`;
};
views.owner = () => {
  const mine = STATIONS.filter(s => s.owner === "Owner A"), ids = mine.map(s => s.id);
  const list = bookings.filter(b => ids.includes(b.station));
  app.innerHTML = `<h1>Owner dashboard (Owner A)</h1>${cards([[mine.length, "My stations"], [mine.filter(s => s.open).length, "Open now"], [list.length, "Bookings received"]])}
  <h2>My stations</h2>${table(["Station", "Price ₹/kWh", "Status"], mine.map(s => [s.name, `<input type="number" min="1" max="100" value="${s.rate}" id="r${s.id}" aria-label="Price"> ${act("rate", s.id, "Save price")}`, `${s.open ? "Open" : "Closed"} ${act("toggle", s.id, s.open ? "Close" : "Reopen")}`]))}
  <h2>Bookings</h2>${table(heads, bookingRows(list))}`;
};
views.admin = () => {
  app.innerHTML = `<h1>Admin dashboard</h1>${cards([[STATIONS.length, "Stations"], [bookings.length, "Bookings"], [tickets.filter(t => !t.done).length, "Open tickets"]])}
  <h2>Add station</h2><form id="add" class="row"><input name="name" placeholder="Name" required><input name="city" placeholder="City" required>
  <select name="type" aria-label="Type"><option>AC</option><option>DC fast</option></select><select name="owner" aria-label="Owner"><option>Owner A</option><option>Owner B</option></select>
  <input name="kw" type="number" min="1" max="400" placeholder="kW" required><input name="rate" type="number" min="1" max="100" placeholder="₹/kWh" required><input name="slots" type="number" min="1" max="20" step="1" placeholder="Points" required><button>Add station</button></form>
  <h2>Stations</h2>${table(["Name", "City", "Owner", ""], STATIONS.map(s => [s.name, s.city, s.owner, act("remove", s.id, "Remove", "danger")]))}
  <h2>All bookings</h2>${table(heads, bookingRows(bookings))}
  <h2>Support tickets</h2>${table(["Subject", "Message", "Status"], tickets.map(t => [esc(t.subject), esc(t.message), t.done ? "Resolved" : act("resolve", t.id, "Resolve")]))}`;
  document.getElementById("add").onsubmit = e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    ["name", "city"].forEach(k => d[k] = d[k].replace(/[<>&"']/g, "").trim());
    if (!d.name || !d.city) return toast("Enter a name and city.");
    STATIONS.push({ ...d, kw: +d.kw, rate: +d.rate, slots: +d.slots, open: true, id: Date.now() });
    saveStations(); route(); toast("Station added");
  };
};
views.help = () => {
  const faq = [["How do I book a slot?", "Open Stations, choose Book slot, enter your vehicle, date and time."], ["How do I cancel?", "Use Cancel on the Bookings page or your dashboard."], ["AC or DC fast?", "AC suits long parking. DC fast suits quick highway stops."], ["How is cost estimated?", "Units needed multiplied by the station price. Real bills can differ."], ["Why 80%?", "Charging usually slows down above about 80%."]];
  app.innerHTML = `<h1>Help centre</h1>${faq.map(f => `<details class="card"><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join("")}
  <h2>Raise a ticket</h2><form id="t" class="card"><label>Subject<input name="subject" required></label><label>Message<input name="message" required></label><button>Send ticket</button></form>`;
  document.getElementById("t").onsubmit = e => {
    e.preventDefault();
    tickets.push({ ...Object.fromEntries(new FormData(e.target)), id: Date.now() });
    saveTickets(); e.target.reset(); toast("Ticket sent");
  };
};
app.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const id = Number(b.dataset.v), s = station(id), a = b.dataset.act;
  if (a === "cancel") { bookings = bookings.filter(x => x.id !== id); save(); }
  if (a === "toggle") { s.open = !s.open; saveStations(); }
  if (a === "rate") {
    const v = Number(document.getElementById("r" + id).value);
    if (!(v >= 1 && v <= 100)) return toast("Enter a price from 1 to 100.");
    s.rate = v; saveStations();
  }
  if (a === "remove") {
    if (STATIONS.length === 1) return toast("Keep at least one station.");
    if (b.textContent === "Remove") { b.textContent = "Confirm remove"; return; }
    STATIONS.splice(STATIONS.indexOf(s), 1); bookings = bookings.filter(x => x.station !== id); save(); saveStations();
  }
  if (a === "resolve") { tickets.find(t => t.id === id).done = true; saveTickets(); }
  route(); toast("Saved");
});
const picker = document.getElementById("role");
const link = document.getElementById("mine");
const setRole = r => { role = ["user", "owner", "admin"].includes(r) ? r : "user"; picker.value = role; link.href = "#" + role; keep("vg-role", role); };
setRole(role);
picker.onchange = () => { setRole(picker.value); location.hash = role; route(); };
["user", "owner", "admin"].forEach(r => { const view = views[r]; views[r] = () => { setRole(r); view(); }; });
route();
