(function () {
    "use strict";

    const banner = document.getElementById("cookie-notice");
    const allowButton = document.getElementById("cookie-accept");
    const essentialButton = document.getElementById("cookie-essential");
    const cookieName = "scratch_explorer_cookie_consent";
    const maxAge = 60 * 60 * 24 * 365;

    if (!banner || !allowButton || !essentialButton) return;

    function getConsent() {
        const prefix = cookieName + "=";
        const item = document.cookie.split(";").map(function (value) {
            return value.trim();
        }).find(function (value) {
            return value.indexOf(prefix) === 0;
        });
        return item ? decodeURIComponent(item.slice(prefix.length)) : "";
    }

    function saveConsent(choice) {
        let value = cookieName + "=" + encodeURIComponent(choice) +
            "; Max-Age=" + maxAge + "; Path=/; SameSite=Lax";
        if (window.location.protocol === "https:") value += "; Secure";
        document.cookie = value;
        banner.hidden = true;
    }

    if (!["all", "essential"].includes(getConsent())) {
        banner.hidden = false;
    }

    allowButton.addEventListener("click", function () {
        saveConsent("all");
    });

    essentialButton.addEventListener("click", function () {
        saveConsent("essential");
    });
})();
