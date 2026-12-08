const app = document.getElementById("app");
const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
let bookings = [];
try { bookings = JSON.parse(localStorage.getItem("vg-bookings")) || []; } catch (e) {}
const save = () => { try { localStorage.setItem("vg-bookings", JSON.stringify(bookings)); } catch (e) {} };
const station = id => STATIONS.find(s => s.id === Number(id));
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const taken = (id, date, time) => bookings.filter(b => b.station === id && b.date === date && b.time === time).length;
let timer;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.style.display = "block";
  clearTimeout(timer); timer = setTimeout(() => t.style.display = "none", 3000);
}
const options = sel => STATIONS.map(s => `<option value="${s.id}" ${s.id === sel ? "selected" : ""}>${s.name}, ${s.city}</option>`).join("");
const views = {
  dashboard() {
    app.innerHTML = `<h1>Charging network overview</h1><div class="grid">
    <div class="card"><p class="big">${STATIONS.length}</p>Stations</div>
    <div class="card"><p class="big">${STATIONS.reduce((a, s) => a + s.slots, 0)}</p>Charging points</div>
    <div class="card"><p class="big">${bookings.length}</p>Your bookings</div></div>
    <p><a class="btn" href="#stations">Find a station</a></p>`;
  },
  stations() {
    app.innerHTML = `<h1>Stations</h1><div class="row"><input id="q" placeholder="Search name or city" aria-label="Search">
    <select id="type" aria-label="Charger type"><option value="">All types</option><option>AC</option><option>DC fast</option></select></div><div class="grid" id="list"></div>`;
    const q = document.getElementById("q"), type = document.getElementById("type");
    const draw = () => {
      const found = STATIONS.filter(s => (s.name + " " + s.city).toLowerCase().includes(q.value.trim().toLowerCase()) && (!type.value || s.type === type.value));
      document.getElementById("list").innerHTML = found.map(s => `<div class="card"><h3>${s.name}</h3><p>${s.city}<br>${s.type}, ${s.kw} kW<br>₹${s.rate} per kWh<br>${s.slots} charging points</p><a class="btn" href="#book-${s.id}">Book slot</a></div>`).join("") || "<p>No stations match. Clear the search or change the type.</p>";
    };
    q.oninput = draw; type.onchange = draw; draw();
  },
  book(id) {
    const s = station(id) || STATIONS[0];
    app.innerHTML = `<h1>Book a slot</h1><form class="card" id="f">
    <label>Station<select name="station">${options(s.id)}</select></label>
    <label>Vehicle number<input name="vehicle" required maxlength="15" pattern=".*[A-Za-z0-9].*"></label>
    <label>Date<input type="date" name="date" required min="${today()}" value="${today()}"></label>
    <label>Time<input type="time" name="time" required></label>
    <button>Confirm booking</button> <a href="#stations">Back to stations</a></form>`;
    document.getElementById("f").onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target)); d.station = Number(d.station);
      if (!station(d.station).open) return toast("This station is closed. Choose another.");
      if (new Date(d.date + "T" + d.time) < new Date()) return toast("Choose a future time.");
      if (taken(d.station, d.date, d.time) >= station(d.station).slots) return toast("That time is full. Choose another.");
      bookings.push({ ...d, id: Date.now() }); save();
      location.hash = "bookings"; toast("Booking confirmed");
    };
  },
  bookings() {
    app.innerHTML = `<h1>Bookings</h1>` + (bookings.length ? `<div class="table"><table><tr><th>Station</th><th>Vehicle</th><th>Date</th><th>Time</th><th></th></tr>${bookings.map(b => `<tr><td>${station(b.station).name}</td><td>${esc(b.vehicle)}</td><td>${esc(b.date)}</td><td>${esc(b.time)}</td><td><button class="danger" data-id="${b.id}">Cancel</button></td></tr>`).join("")}</table></div>` : `<p>No bookings yet.</p><a class="btn" href="#stations">Book your first slot</a>`);
    app.querySelectorAll("[data-id]").forEach(btn => btn.onclick = () => {
      bookings = bookings.filter(b => b.id !== Number(btn.dataset.id)); save(); views.bookings(); toast("Booking cancelled");
    });
  },
  calculator() {
    app.innerHTML = `<h1>Cost calculator</h1><form class="card" id="c"><label>Station<select name="station">${options(STATIONS[0].id)}</select></label>
    <label>Battery size (kWh)<input type="number" name="size" min="1" max="200" value="40" required></label>
    <label>Current charge (%)<input type="number" name="from" min="0" max="100" value="20" required></label>
    <label>Target charge (%)<input type="number" name="to" min="0" max="100" value="80" required></label>
    <button>Calculate cost</button><h2 id="out" aria-live="polite"></h2></form>`;
    document.getElementById("c").onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target)), s = station(d.station), out = document.getElementById("out");
      if (Number(d.to) <= Number(d.from)) { out.textContent = "Target must be higher than current charge."; return; }
      const units = d.size * (d.to - d.from) / 100;
      out.textContent = `${units.toFixed(1)} kWh, about ₹${(units * s.rate).toFixed(0)}, at least ${Math.ceil(units / s.kw * 60)} minutes`;
    };
  }
};
function route() {
  const [page, id] = (location.hash.slice(1) || "dashboard").split("-");
  const name = Object.hasOwn(views, page) ? page : "dashboard";
  views[name](id);
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("active", a.hash === "#" + (name === "book" ? "stations" : name)));
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
