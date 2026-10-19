(function () {
    "use strict";

    const STORAGE_KEY = "scratchExplorerAppearance";
    const palette = {
        purple: "#855cd6",
        blue: "#477bd1",
        pink: "#c94f8c",
        orange: "#c56b32",
        slate: "#666666"
    };

    function validColor(name) {
        return Object.prototype.hasOwnProperty.call(palette, name) ? name : "purple";
    }

    function clampIntensity(value) {
        const number = Number(value);
        return Number.isFinite(number) ? Math.max(25, Math.min(100, Math.round(number))) : 100;
    }

    function readSettings() {
        try {
            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
            return {
                color: validColor(stored.color),
                intensity: clampIntensity(stored.intensity)
            };
        } catch (error) {
            return { color: "purple", intensity: 100 };
        }
    }

    function hexToRgb(hex) {
        return {
            r: parseInt(hex.slice(1, 3), 16),
            g: parseInt(hex.slice(3, 5), 16),
            b: parseInt(hex.slice(5, 7), 16)
        };
    }

    function rgbToHex(rgb) {
        return "#" + [rgb.r, rgb.g, rgb.b].map(value => Math.round(value).toString(16).padStart(2, "0")).join("");
    }

    function mixColor(base, target, amount) {
        return {
            r: base.r + (target.r - base.r) * amount,
            g: base.g + (target.g - base.g) * amount,
            b: base.b + (target.b - base.b) * amount
        };
    }

    function makeColors(settings) {
        const base = hexToRgb(palette[validColor(settings.color)]);
        const grayValue = base.r * 0.299 + base.g * 0.587 + base.b * 0.114;
        const gray = { r: grayValue, g: grayValue, b: grayValue };
        const intensity = clampIntensity(settings.intensity) / 100;
        const accent = mixColor(gray, base, intensity);
        const dark = { r: accent.r * 0.76, g: accent.g * 0.76, b: accent.b * 0.76 };
        const pale = mixColor(accent, { r: 255, g: 255, b: 255 }, 0.90);
        return {
            accent: rgbToHex(accent),
            dark: rgbToHex(dark),
            pale: rgbToHex(pale),
            intensity: clampIntensity(settings.intensity)
        };
    }

    let styleElement = null;

    function apply(settings, persist) {
        const next = {
            color: validColor(settings && settings.color),
            intensity: clampIntensity(settings && settings.intensity)
        };
        const colors = makeColors(next);
        const root = document.documentElement;
        root.style.setProperty("--user-accent", colors.accent);
        root.style.setProperty("--user-accent-dark", colors.dark);
        root.style.setProperty("--user-accent-pale", colors.pale);
        root.style.setProperty("--user-accent-intensity", String(colors.intensity));
        root.style.setProperty("--user-scroll-thumb", colors.accent);
        root.style.setProperty("--user-scroll-thumb-hover", colors.dark);
        root.style.setProperty("--user-scroll-track", colors.pale);

        if (!styleElement) {
            styleElement = document.createElement("style");
            styleElement.id = "scratch-explorer-theme-overrides";
            document.head.appendChild(styleElement);
        }

        styleElement.textContent = `
            .scratch-global-header{background:var(--user-accent)!important;border-bottom-color:var(--user-accent-dark)!important}
            .scratch-topbar-search,.scratch-topbar-search[data-current="page"]{background:var(--user-accent-dark)!important;border-color:transparent!important;color:#fff!important}
            .scratch-topbar-search:focus-within{background:var(--user-accent-dark)!important;border-color:var(--user-accent)!important;box-shadow:0 0 0 2px color-mix(in srgb,var(--user-accent) 28%,transparent)!important}
            .scratch-topbar-search input::placeholder{color:#fff!important;opacity:.88!important}
            .scratch-global-header .sign-in-panel,.scratch-global-header .sign-in-panel:before{background:var(--user-accent)!important}
            .scratch-global-header .sign-in-panel{border-color:var(--user-accent-dark)!important}
            .scratch-global-header .sign-in-action{color:var(--user-accent-dark)!important}
            .scratch-nav-link[aria-current="page"]{border-color:#ffffff70!important}
            .search-row button,.load-more,.action-editor,.utility-button,.comments-refresh,.comments-more,.profile-comments-refresh,.profile-comments-more,.cookie-notice .cookie-button.accept,.account-save-button{background:var(--user-accent)!important;border-color:var(--user-accent)!important;color:#fff!important}
            .search-row button:hover,.load-more:hover,.action-editor:hover,.utility-button:hover,.comments-refresh:hover,.comments-more:hover,.profile-comments-refresh:hover,.profile-comments-more:hover,.account-save-button:hover{background:var(--user-accent-dark)!important;border-color:var(--user-accent-dark)!important}
            .featured-card,.featured-title,.featured-creator,.project-carousel-head a,.project-title,.project-byline a,.comment-author,.comment-body a,.profile-comment-author,.profile-comment-content a,.back-bottom,.project-author,.results-head a{color:var(--user-accent-dark)!important}
            .featured-arrow:hover,.featured-arrow:focus{border-color:var(--user-accent)!important;color:var(--user-accent-dark)!important;background:var(--user-accent-pale)!important}
            .search-row input:focus{border-color:var(--user-accent)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--user-accent) 18%,transparent)!important}
            .account-workspace{background:var(--user-accent)!important}
            .account-reset-button{background:transparent!important;border-color:#ffffffb3!important;color:#fff!important}
            .account-reset-button:hover{background:var(--user-accent-dark)!important;border-color:var(--user-accent-dark)!important}
            .account-swatch[aria-pressed="true"]{outline:3px solid var(--user-accent-dark)!important;outline-offset:3px}
        `;

        if (persist) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            } catch (error) {}
        }

        return { settings: next, colors: colors };
    }

    const initial = readSettings();
    apply(initial, false);

    window.ScratchExplorerTheme = {
        palette: palette,
        getSettings: readSettings,
        preview: function (settings) { return apply(settings, false); },
        save: function (settings) { return apply(settings, true); },
        reset: function () {
            const settings = { color: "purple", intensity: 100 };
            apply(settings, true);
            return settings;
        },
        colorFor: function (settings) { return makeColors(settings); }
    };

    function ensureGlobalNavigation() {
        const nav = document.querySelector(".scratch-global-nav");
        if (!nav) return;

        const page = window.location.pathname.split("/").pop() || "index.html";
        const logo = nav.querySelector(".scratch-global-logo");
        const featured = nav.querySelector(".scratch-nav-link.featured");
        const search = nav.querySelector(".scratch-topbar-search");

        let createLink = nav.querySelector(".scratch-nav-link.create");
        if (!createLink) {
            createLink = document.createElement("a");
            createLink.className = "scratch-nav-link create";
            createLink.href = "./editor.html";
            createLink.textContent = "Create";
            createLink.setAttribute("aria-label", "Create a Scratch project");
            if (logo) logo.insertAdjacentElement("afterend", createLink);
            else nav.insertBefore(createLink, nav.firstChild);
        }
        if (page === "editor.html") {
            createLink.setAttribute("aria-current", "page");
        } else {
            createLink.removeAttribute("aria-current");
        }

        let myStuffLink = nav.querySelector(".scratch-nav-link.my-stuff");
        if (!myStuffLink) {
            myStuffLink = document.createElement("a");
            myStuffLink.className = "scratch-nav-link my-stuff";
            myStuffLink.href = "./my-stuff.html";
            myStuffLink.textContent = "My Stuff";
            myStuffLink.setAttribute("aria-label", "View your Scratch projects");
            if (featured) featured.insertAdjacentElement("afterend", myStuffLink);
            else if (search) nav.insertBefore(myStuffLink, search);
            else nav.appendChild(myStuffLink);
        }
        if (page === "my-stuff.html") {
            myStuffLink.setAttribute("aria-current", "page");
        } else {
            myStuffLink.removeAttribute("aria-current");
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", ensureGlobalNavigation, { once: true });
    } else {
        ensureGlobalNavigation();
    }

})();
