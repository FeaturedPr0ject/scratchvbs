(function () {
    "use strict";

    const wrap = document.querySelector(".sign-in-wrap");
    const toggle = document.getElementById("sign-in-toggle");
    const panel = document.getElementById("sign-in-panel");
    const anonymous = document.getElementById("sign-in-anonymous");
    const authenticated = document.getElementById("sign-in-authenticated");
    const welcome = document.getElementById("sign-in-welcome");
    const status = document.getElementById("sign-in-status");
    const continueButton = document.getElementById("sign-in-continue");
    const signOutButton = document.getElementById("sign-in-out");

    if (!wrap || !toggle || !panel) return;

    const usernamePattern = /^[a-zA-Z0-9_-]{1,30}$/;
    let currentUser = "";

    try {
        const savedUser = localStorage.getItem("scratchExplorerUsername") ||
            sessionStorage.getItem("scratchExplorerUsername") ||
            "";
        if (usernamePattern.test(savedUser)) {
            currentUser = savedUser;
            localStorage.setItem("scratchExplorerUsername", currentUser);
        }
        sessionStorage.removeItem("scratchExplorerUsername");
    } catch (error) {}

    function setStatus(message) {
        status.textContent = message;
    }

    function renderUser() {
        toggle.textContent = currentUser || "Sign in";
        toggle.setAttribute("aria-label", currentUser ? "Account: " + currentUser : "Sign in");
        anonymous.hidden = Boolean(currentUser);
        authenticated.hidden = !currentUser;
        welcome.textContent = currentUser ? "Signed in as " + currentUser : "";
    }

    function setPanelOpen(open) {
        panel.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
    }

    toggle.addEventListener("click", function () {
        setPanelOpen(panel.hidden);
        if (!panel.hidden) {
            const firstButton = currentUser ? signOutButton : continueButton;
            if (firstButton) firstButton.focus({ preventScroll: true });
        }
    });

    continueButton.addEventListener("click", function () {
        setStatus("Opening secure Scratch identity verification…");
        const width = 480;
        const height = 680;
        const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
        const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
        const popup = window.open(
            "/api/auth-scratch",
            "scratchExplorerAuth",
            "popup=yes,width=" + width + ",height=" + height + ",left=" + left + ",top=" + top + ",resizable=yes,scrollbars=yes"
        );

        if (!popup) {
            setStatus("The sign-in window was blocked. Allow popups for this site and try again.");
            return;
        }

        popup.focus();
        setStatus("Complete the identity check in the small sign-in window.");
    });

    signOutButton.addEventListener("click", function () {
        currentUser = "";
        try {
            localStorage.removeItem("scratchExplorerUsername");
            sessionStorage.removeItem("scratchExplorerUsername");
        } catch (error) {}
        renderUser();
        setStatus("Signed out on this tab.");
    });

    window.addEventListener("message", function (event) {
        if (event.origin !== window.location.origin || !event.data || event.data.type !== "scratch-explorer-auth") return;
        const username = event.data.username;
        if (typeof username !== "string" || !usernamePattern.test(username)) return;

        currentUser = username;
        try {
            localStorage.setItem("scratchExplorerUsername", currentUser);
            sessionStorage.removeItem("scratchExplorerUsername");
        } catch (error) {}

        renderUser();
        setStatus("Scratch identity verified successfully.");
    });

    document.addEventListener("click", function (event) {
        if (!wrap.contains(event.target)) setPanelOpen(false);
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !panel.hidden) {
            setPanelOpen(false);
            toggle.focus({ preventScroll: true });
        }
    });

    renderUser();
})();
