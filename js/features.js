(function () {
    const registry = [];

    function add(tool) {
        if (!tool || !tool.id || !tool.title) return;
        registry.push(tool);
    }

    function download(name, content, type) {
        const blob = new Blob([content], { type: type || "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
    }

    function csv(rows) {
        return rows.map(row => row.map(value =>
            '"' + String(value == null ? "" : value).replace(/"/g, '""') + '"'
        ).join(",")).join("\r\n");
    }

    function heading(tool) {
        return '<h1>' + esc(tool.title) + '</h1>' +
            '<p>' + esc(tool.description) + '</p>' +
            '<p><button type="button" id="vg-back">Back to VoltGrid tools</button></p>' +
            '<div id="vg-tool-content" class="card"></div>';
    }

    function render(tool) {
        const root = document.getElementById("vg-tool-content");
        if (!root) return;

        const stations = STATIONS || [];
        const allBookings = bookings || [];
        const mode = tool.mode;

        if (mode === "stations" || mode === "inventory" || mode === "cities") {
            const cities = [...new Set(stations.map(s => s.city))].sort();
            root.innerHTML =
                '<h2>Station directory</h2>' +
                '<div class="row"><input id="vg-search" placeholder="Search stations">' +
                '<select id="vg-city"><option value="">All cities</option>' +
                cities.map(c => '<option>' + esc(c) + '</option>').join("") +
                '</select></div><div id="vg-results"></div>';

            const draw = () => {
                const q = document.getElementById("vg-search").value.toLowerCase();
                const city = document.getElementById("vg-city").value;
                const found = stations.filter(s =>
                    (s.name + " " + s.city).toLowerCase().includes(q) &&
                    (!city || s.city === city)
                );

                document.getElementById("vg-results").innerHTML = found.map(s =>
                    '<div class="card"><h3>' + esc(s.name) + '</h3><p>' +
                    esc(s.city) + ' · ' + esc(s.type) + ' · ' + s.kw +
                    ' kW · ₹' + s.rate + '/kWh · ' + s.slots +
                    ' points</p><p>Status: ' + (s.open ? "Open" : "Closed") +
                    '</p><a class="btn" href="#book-' + s.id + '">Book slot</a></div>'
                ).join("") || "<p>No matching stations.</p>";
            };

            document.getElementById("vg-search").oninput = draw;
            document.getElementById("vg-city").onchange = draw;
            draw();
            return;
        }

        if (mode === "compare" || mode === "prices" || mode === "speed") {
            root.innerHTML = '<h2>Compare charging stations</h2><div class="table"><table>' +
                '<tr><th>Station</th><th>City</th><th>Charger</th><th>Power</th><th>Rate</th><th>Estimated 40 kWh time</th></tr>' +
                stations.map(s => '<tr><td>' + esc(s.name) + '</td><td>' +
                    esc(s.city) + '</td><td>' + esc(s.type) + '</td><td>' +
                    s.kw + ' kW</td><td>₹' + s.rate + '</td><td>' +
                    Math.ceil(40 / s.kw * 60) + ' min</td></tr>'
                ).join("") + '</table></div>';
            return;
        }

        if (mode === "capacity" || mode === "availability") {
            root.innerHTML = '<h2>Charging point availability</h2><div class="table"><table>' +
                '<tr><th>Station</th><th>Total points</th><th>Bookings recorded</th><th>Remaining capacity</th></tr>' +
                stations.map(s => {
                    const count = allBookings.filter(b => b.station === s.id).length;
                    return '<tr><td>' + esc(s.name) + '</td><td>' + s.slots +
                        '</td><td>' + count + '</td><td>' +
                        Math.max(0, s.slots - count) + '</td></tr>';
                }).join("") + '</table></div>' +
                '<p>Capacity is a summary of saved bookings, not a live charger connection.</p>';
            return;
        }

        if (mode === "bookings" || mode === "history" || mode === "cancellations") {
            root.innerHTML = '<h2>Booking records</h2>' +
                (allBookings.length ? '<div class="table"><table><tr><th>Station</th><th>Vehicle</th><th>Date</th><th>Time</th></tr>' +
                allBookings.map(b => {
                    const s = station(b.station);
                    return '<tr><td>' + esc(s ? s.name : "Unknown station") +
                        '</td><td>' + esc(b.vehicle) + '</td><td>' +
                        esc(b.date) + '</td><td>' + esc(b.time) + '</td></tr>';
                }).join("") + '</table></div>' : "<p>No saved bookings yet.</p>");
            return;
        }

        if (mode === "metrics" || mode === "network" || mode === "performance") {
            const open = stations.filter(s => s.open).length;
            const points = stations.reduce((n, s) => n + Number(s.slots || 0), 0);
            root.innerHTML = '<h2>Network metrics</h2><div class="grid">' +
                '<div class="card"><p class="big">' + stations.length + '</p>Stations</div>' +
                '<div class="card"><p class="big">' + open + '</p>Open stations</div>' +
                '<div class="card"><p class="big">' + points + '</p>Charging points</div>' +
                '<div class="card"><p class="big">' + allBookings.length + '</p>Saved bookings</div>' +
                '</div><p>These figures are calculated from local browser data.</p>';
            return;
        }

        if (mode === "calculator") {
            root.innerHTML = '<h2>Charging cost estimator</h2><form id="vg-calc">' +
                '<label>Station<select name="station">' +
                stations.map(s => '<option value="' + s.id + '">' + esc(s.name) + ' — ₹' + s.rate + '/kWh</option>').join("") +
                '</select></label><label>Battery size (kWh)<input name="size" type="number" min="1" max="200" value="60" required></label>' +
                '<label>Current charge (%)<input name="from" type="number" min="0" max="99" value="20" required></label>' +
                '<label>Target charge (%)<input name="to" type="number" min="1" max="100" value="80" required></label>' +
                '<button>Estimate</button></form><h2 id="vg-calc-result" aria-live="polite"></h2>';

            document.getElementById("vg-calc").onsubmit = e => {
                e.preventDefault();
                const d = Object.fromEntries(new FormData(e.target));
                const s = station(d.station);
                if (!s || Number(d.to) <= Number(d.from)) {
                    document.getElementById("vg-calc-result").textContent = "Enter a valid charging range.";
                    return;
                }
                const units = Number(d.size) * (Number(d.to) - Number(d.from)) / 100;
                document.getElementById("vg-calc-result").textContent =
                    units.toFixed(1) + " kWh · Estimated ₹" +
                    (units * s.rate).toFixed(2) + " · Approx. " +
                    Math.ceil(units / s.kw * 60) + " minutes";
            };
            return;
        }

        if (mode === "pricing") {
            root.innerHTML = '<h2>Update station rate</h2><form id="vg-price">' +
                '<label>Station<select name="station">' +
                stations.map(s => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join("") +
                '</select></label><label>New rate (₹/kWh)<input type="number" name="rate" min="1" max="100" required></label>' +
                '<button>Save rate</button></form>';

            document.getElementById("vg-price").onsubmit = e => {
                e.preventDefault();
                const d = Object.fromEntries(new FormData(e.target));
                const s = station(d.station);
                const rate = Number(d.rate);
                if (!s || rate < 1 || rate > 100) return toast("Enter a valid rate from 1 to 100.");
                s.rate = rate;
                saveStations();
                toast("Station rate updated");
                render(tool);
            };
            return;
        }

        if (mode === "revenue") {
            const estimate = allBookings.reduce((sum, b) => {
                const s = station(b.station);
                return sum + (s ? s.rate * 40 : 0);
            }, 0);
            root.innerHTML = '<h2>Indicative revenue estimate</h2><p class="big">₹' +
                estimate.toFixed(2) + '</p><p>Illustrative estimate using 40 kWh per booking and current station rates. This is not actual payment or revenue data.</p>';
            return;
        }

        if (mode === "support" || mode === "supportmetrics") {
            const items = typeof tickets === "undefined" ? [] : tickets;
            const open = items.filter(t => !t.done).length;
            root.innerHTML = '<h2>Support overview</h2><div class="grid">' +
                '<div class="card"><p class="big">' + items.length + '</p>Total tickets</div>' +
                '<div class="card"><p class="big">' + open + '</p>Open tickets</div>' +
                '<div class="card"><p class="big">' + (items.length - open) + '</p>Resolved tickets</div></div>' +
                (items.length ? items.map(t => '<div class="card"><h3>' + esc(t.subject) +
                    '</h3><p>' + esc(t.message) + '</p><p>' +
                    (t.done ? "Resolved" : "Open") + '</p></div>').join("") : "<p>No tickets submitted.</p>");
            return;
        }

        if (mode === "favorites") {
            let ids = [];
            try { ids = JSON.parse(localStorage.getItem("vg-favorites") || "[]"); } catch (e) {}
            root.innerHTML = '<h2>Favorite stations</h2>' +
                stations.map(s => '<div class="row"><span>' + esc(s.name) + ' — ' +
                    esc(s.city) + '</span><button data-vg-fav="' + s.id + '">' +
                    (ids.includes(s.id) ? "Remove favorite" : "Add favorite") +
                    '</button></div>').join("");

            root.querySelectorAll("[data-vg-fav]").forEach(btn => {
                btn.onclick = () => {
                    const id = Number(btn.dataset.vgFav);
                    ids = ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id];
                    localStorage.setItem("vg-favorites", JSON.stringify(ids));
                    render(tool);
                };
            });
            return;
        }

        if (mode === "quality" || mode === "duplicates" || mode === "health") {
            const issues = [];
            stations.forEach(s => {
                if (!s.name || !s.city) issues.push("Station " + s.id + " is missing a name or city.");
                if (!(Number(s.kw) > 0)) issues.push("Station " + s.id + " has invalid power.");
                if (!(Number(s.rate) > 0)) issues.push("Station " + s.id + " has invalid pricing.");
                if (!(Number(s.slots) > 0)) issues.push("Station " + s.id + " has invalid capacity.");
            });
            if (mode === "duplicates") {
                const seen = new Set();
                stations.forEach(s => {
                    const key = (s.name + "|" + s.city).toLowerCase();
                    if (seen.has(key)) issues.push("Possible duplicate: " + s.name + " in " + s.city);
                    seen.add(key);
                });
            }
            root.innerHTML = '<h2>Data checks</h2><p>' +
                (issues.length ? issues.length + " issue(s) found." : "No basic data issues found.") +
                '</p>' + (issues.length ? issues.map(x => '<p>' + esc(x) + '</p>').join("") :
                "<p>Station records passed the available checks.</p>");
            return;
        }

        if (mode === "exportstations" || mode === "exportbookings") {
            const isStations = mode === "exportstations";
            const rows = isStations
                ? [["ID", "Name", "City", "Type", "Power kW", "Rate", "Points"], ...stations.map(s => [s.id, s.name, s.city, s.type, s.kw, s.rate, s.slots])]
                : [["ID", "Station", "Vehicle", "Date", "Time"], ...allBookings.map(b => {
                    const s = station(b.station);
                    return [b.id, s ? s.name : "Unknown", b.vehicle, b.date, b.time];
                })];
            root.innerHTML = '<h2>CSV export</h2><p>' + (isStations ? stations.length : allBookings.length) +
                ' record(s) ready.</p><button id="vg-download">Download CSV</button>';
            document.getElementById("vg-download").onclick = () =>
                download(isStations ? "voltgrid-stations.csv" : "voltgrid-bookings.csv", csv(rows), "text/csv");
            return;
        }

        if (mode === "backup" || mode === "backuppreview" || mode === "data") {
            const keys = Object.keys(localStorage).filter(k => k.startsWith("vg-"));
            root.innerHTML = '<h2>Local application data</h2><p>' + keys.length +
                ' VoltGrid storage item(s) found.</p>' +
                keys.map(k => '<p>' + esc(k) + '</p>').join("") +
                '<button id="vg-backup">Download JSON backup</button>';
            document.getElementById("vg-backup").onclick = () => {
                const data = {};
                keys.forEach(k => data[k] = localStorage.getItem(k));
                download("voltgrid-local-backup.json", JSON.stringify(data, null, 2), "application/json");
            };
            return;
        }

        if (mode === "preferences" || mode === "darkmode") {
            const dark = localStorage.getItem("vg-dark-mode") === "true";
            root.innerHTML = '<h2>Appearance preferences</h2><p>Dark mode is currently ' +
                (dark ? "enabled" : "disabled") + '.</p><button id="vg-theme">Toggle dark mode</button>';
            document.getElementById("vg-theme").onclick = () => {
                const next = localStorage.getItem("vg-dark-mode") !== "true";
                localStorage.setItem("vg-dark-mode", String(next));
                let style = document.getElementById("vg-dark-style");
                if (!style) {
                    style = document.createElement("style");
                    style.id = "vg-dark-style";
                    style.textContent = 'body.vg-dark{background:#17212b;color:#edf2f7}body.vg-dark .card{background:#243342;color:#edf2f7}body.vg-dark input,body.vg-dark select{background:#243342;color:#edf2f7}';
                    document.head.appendChild(style);
                }
                document.body.classList.toggle("vg-dark", next);
                render(tool);
            };
            document.body.classList.toggle("vg-dark", dark);
            return;
        }

        root.innerHTML = '<h2>' + esc(tool.title) + '</h2><p>' +
            esc(tool.description) + '</p><p>Stations: ' + stations.length +
            ' · Bookings: ' + allBookings.length + '</p>';
    }

    views.tools = function () {
        app.innerHTML = '<h1>VoltGrid tools</h1><p>Additional network and operations features.</p>' +
            '<div class="grid">' + registry.map(t =>
                '<div class="card"><h3>' + esc(t.title) + '</h3><p>' +
                esc(t.description) + '</p><button data-vg-open="' +
                esc(t.id) + '">Open tool</button></div>'
            ).join("") + '</div>';
    };

    app.addEventListener("click", function (e) {
        const open = e.target.closest("[data-vg-open]");
        if (open) {
            const tool = registry.find(t => t.id === open.dataset.vgOpen);
            if (tool) {
                app.innerHTML = heading(tool);
                render(tool);
            }
            return;
        }
        if (e.target.id === "vg-back") views.tools();
    });

    window.VoltGridTools = { register: add };
})();
