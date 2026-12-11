(function () {
  var SITE_APPS = [
    { path: "/perodic.html", cat: "toys", icon: "⚛️", name: "Periodic Table", desc: "Interactive elements reference" },
    { path: "/qr.html", cat: "tools", icon: "▦", name: "QR Generator", desc: "Create QR codes on the fly" },
    { path: "/whois.html", cat: "tools", icon: "🔍", name: "Whois Lookup", desc: "Domain & IP information" },
    { path: "/fork-sync.html", cat: "status", icon: "🍴", name: "Fork Sync Report", desc: "GitHub fork sync status" },
    { path: "/lxc-updates.html", cat: "status", icon: "🖥️", name: "LXC Update Status", desc: "Weekly Proxmox container update results" },
    { path: "/n8n-status.html", cat: "status", icon: "⚙️", name: "n8n Run Status", desc: "Daily snapshot of n8n workflow runs and failures" },
    { path: "/cloudflare.html", cat: "dash", icon: "☁️", name: "Cloudflare Dashboard", desc: "Traffic, cache & error metrics" },
    { path: "/inwood-eero-network.html", cat: "dash", icon: "📡", name: "Eero Network Map", desc: "Interactive home network topology" },
    { path: "/volvo.html", cat: "dash", icon: "🚗", name: "Volvo Dashboard", desc: "Controls, trips & map, fuel log, updates" },
    { path: "/home-value.html", cat: "dash", icon: "🏠", name: "Home Value Tracker", desc: "Property values, history & rent data" },
    { path: "/magic-kingdom-shade-map.html", cat: "toys", icon: "🌤️", name: "MK Shade & Sun Map", desc: "Sun position & queue shade guide" },
    { path: "https://ubuntu.peacock.computer", cat: "tools", icon: "🐧", name: "Ubuntu Terminal", desc: "Browser SSH via Cloudflare Access" }
  ];

  var CATS = [
    { id: "toys", label: "Toys" },
    { id: "tools", label: "Tools" },
    { id: "status", label: "Status" },
    { id: "dash", label: "Dashboards" }
  ];

  function currentPath() {
    var path = window.location.pathname;
    if (path === "" || path === "/") return "/index.html";
    return path;
  }

  function renderBack() {
    var mount = document.getElementById("site-back");
    if (!mount) return;
    if (currentPath() === "/index.html") {
      mount.remove();
      return;
    }
    mount.innerHTML = '<a href="/index.html">&larr; back to bstef.pages.dev</a>';
  }

  function renderIndexGrid() {
    var grid = document.getElementById("app-grid");
    if (!grid) return;
    var cards = SITE_APPS.map(function (app) {
      return '<a class="page-card" data-cat="' + app.cat + '" href="' + app.path + '">' +
        '<div class="icon">' + app.icon + '</div>' +
        '<h3>' + app.name + '</h3>' +
        '<p>' + app.desc + '</p>' +
        '</a>';
    }).join("");
    grid.innerHTML = cards +
      '<div class="page-card empty"><div class="icon">+</div><p>More coming soon</p></div>';

    var bar = document.createElement("div");
    bar.className = "cat-filter";
    bar.setAttribute("role", "group");
    bar.innerHTML = '<button class="cat-chip active" data-cat="all">All</button>' +
      CATS.map(function (c) {
        return '<button class="cat-chip" data-cat="' + c.id + '">' + c.label + '</button>';
      }).join("");
    grid.parentNode.insertBefore(bar, grid);
    bar.addEventListener("click", function (e) {
      var b = e.target.closest(".cat-chip");
      if (!b) return;
      var sel = b.getAttribute("data-cat");
      Array.prototype.forEach.call(bar.children, function (x) { x.classList.toggle("active", x === b); });
      Array.prototype.forEach.call(grid.children, function (card) {
        var show = sel === "all" || card.getAttribute("data-cat") === sel;
        if (card.classList.contains("empty")) show = sel === "all";
        card.style.display = show ? "" : "none";
      });
    });
  }

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function renderThemeToggle() {
    if (document.getElementById("theme-toggle")) return;
    // Only pages that opt in (meta light-theme) get the toggle; the rest stay dark.
    if (!document.querySelector('meta[name="light-theme"]')) {
      document.documentElement.removeAttribute("data-theme");
      return;
    }
    var btn = document.createElement("button");
    btn.id = "theme-toggle";
    btn.type = "button";
    function paint() {
      var light = currentTheme() === "light";
      btn.textContent = light ? "\u{1F319}" : "\u2600\uFE0F";
      btn.title = light ? "Switch to dark theme" : "Switch to light theme";
      btn.setAttribute("aria-label", btn.title);
    }
    btn.addEventListener("click", function () {
      var next = currentTheme() === "light" ? "dark" : "light";
      if (next === "light") document.documentElement.setAttribute("data-theme", "light");
      else document.documentElement.removeAttribute("data-theme");
      try { localStorage.setItem("site-theme", next); } catch (e) {}
      paint();
    });
    paint();
    document.body.appendChild(btn);
  }

  function renderFooter() {
    var mount = document.getElementById("site-footer");
    if (!mount) return;
    var here = currentPath();
    var links = SITE_APPS
      .filter(function (app) { return app.path !== here; })
      .map(function (app) { return '<a href="' + app.path + '">' + app.icon + ' ' + app.name + '</a>'; })
      .join("");
    var homeLink = here === "/index.html" ? "" : '<a href="/index.html">🏠 Home</a>';
    mount.innerHTML =
      '<div class="site-footer-nav">' + homeLink + links + '</div>' +
      '<div class="site-footer-meta"><a href="https://bstef.com">bstef.com</a> · <a href="https://github.com/bstef/bstefcf">source</a></div>';
  }

  function init() {
    renderBack();
    renderIndexGrid();
    renderFooter();
    renderThemeToggle();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.SITE_APPS = SITE_APPS;
})();
