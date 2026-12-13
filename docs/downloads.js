// R-Frame Downloads: fills the download cards from GitHub Releases.
// No keys or tokens: it uses GitHub's public API, which anyone can read.
// If GitHub can't be reached, the cards stay as they are (no download
// button) and point to the Releases page instead.
(function () {
    var section = document.getElementById("downloads");
    if (!section || !window.fetch) return;
    var OS_NAMES = { windows: "Windows", android: "Android", linux: "Linux", macos: "macOS" };

    function detectOS() {
        var p = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "").toLowerCase();
        var ua = (navigator.userAgent || "").toLowerCase();
        if (/android/.test(ua)) return "android";
        if (/win/.test(p) || /windows/.test(ua)) return "windows";
        if (/iphone|ipad|ipod/.test(ua)) return "";
        if (/mac/.test(p) || /mac os x/.test(ua)) return "macos";
        if (/linux|x11|cros/.test(p + ua)) return "linux";
        return "";
    }
    function size(bytes) {
        if (!bytes) return "";
        var mb = bytes / (1024 * 1024);
        return mb >= 1024 ? (mb / 1024).toFixed(2) + " GB" : mb.toFixed(1) + " MB";
    }
    function date(iso) {
        try { return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }); }
        catch (e) { return iso.slice(0, 10); }
    }
    function set(card, field, text) {
        var el = card.querySelector('[data-field="' + field + '"]');
        if (el) { el.textContent = text; var row = el.closest("[data-row]"); if (row) row.hidden = !text; }
    }
    function setStatus(card, label, cls) {
        var s = card.querySelector(".dl-status");
        s.textContent = label;
        s.className = "dl-status dl-status-" + cls;
    }
    function setButton(card, href, label) {
        var holder = card.querySelector(".dl-action");
        holder.innerHTML = "";
        if (href) {
            var a = document.createElement("a");
            a.className = "download-button"; a.href = href; a.textContent = label;
            if (!/^https:\/\/(apps\.microsoft\.com|play\.google\.com)/.test(href)) a.setAttribute("download", "");
            holder.appendChild(a);
        } else {
            var s = document.createElement("span");
            s.className = "download-button download-pending"; s.setAttribute("aria-disabled", "true");
            s.textContent = label;
            holder.appendChild(s);
        }
    }

    // Put the visitor's system first and point to its recommended download.
    var os = detectOS();
    var groups = section.querySelector(".dl-groups");
    if (os) {
        var g = section.querySelector('.dl-group[data-os="' + os + '"]');
        if (g) { groups.insertBefore(g, groups.firstChild); g.classList.add("dl-yours"); g.querySelector(".dl-yours-tag").hidden = false; }
    }

    Promise.all([
        fetch("downloads.json", { cache: "no-cache" }).then(function (r) { return r.json(); }),
        fetch("https://api.github.com/repos/Rogue999adc/R-Frame/releases?per_page=30", { headers: { Accept: "application/vnd.github+json" } })
            .then(function (r) { if (!r.ok) throw new Error("GitHub " + r.status); return r.json(); })
    ]).then(function (res) {
        var catalog = res[0], releases = res[1].filter(function (r) { return !r.draft; });
        releases.sort(function (a, b) { return (b.published_at || "").localeCompare(a.published_at || ""); });
        var recommended = null;
        catalog.options.forEach(function (o) {
            var card = section.querySelector('.dl-card[data-id="' + o.id + '"]');
            if (!card) return;
            if (o.status !== "auto") {
                if (o.store_url) { setStatus(card, o.status === "beta" ? "Beta" : "Available", o.status === "beta" ? "beta" : "available"); setButton(card, o.store_url, "Get it from the store"); }
                return; // keep the label written in the page (Coming Soon, Pending Store Approval...)
            }
            // Newest release that has this exact file. A release without it
            // (for example a Windows-only update) does not hide an older one.
            var found = null, rel = null;
            for (var i = 0; i < releases.length && !found; i++) {
                (releases[i].assets || []).forEach(function (a) { if (!found && a.name === o.asset && a.state === "uploaded") { found = a; rel = releases[i]; } });
            }
            if (!found) { setStatus(card, "Coming Soon", "soon"); setButton(card, "", "Not available yet"); return; }
            setStatus(card, rel.prerelease ? "Beta" : "Available", rel.prerelease ? "beta" : "available");
            set(card, "version", rel.tag_name.replace(/^v/i, "v"));
            set(card, "date", date(rel.published_at));
            set(card, "size", size(found.size));
            var notes = card.querySelector('[data-field="notes"]');
            if (notes) { notes.href = rel.html_url; notes.closest("[data-row]").hidden = false; }
            setButton(card, found.browser_download_url, "Download " + rel.tag_name);
            if (o.os === os && (o.recommended || !recommended)) recommended = { o: o, a: found, r: rel };
        });
        var banner = document.getElementById("dl-recommended");
        if (recommended && banner) {
            banner.querySelector("[data-field=rec-text]").textContent =
                "Recommended for " + OS_NAMES[os] + ": " + recommended.o.title + " (" + recommended.r.tag_name + ", " + size(recommended.a.size) + ")";
            var a = banner.querySelector("a");
            a.href = recommended.a.browser_download_url;
            banner.hidden = false;
        }
        var msg = document.getElementById("dl-message");
        if (msg) msg.textContent = releases.length ? "Information above comes straight from R-Frame's GitHub Releases." : "No release has been published yet. Downloads will appear here automatically when one is.";
    }).catch(function () {
        var msg = document.getElementById("dl-message");
        if (msg) msg.textContent = "Release information could not be loaded right now. You can still find every release on the GitHub Releases page.";
    });
})();
