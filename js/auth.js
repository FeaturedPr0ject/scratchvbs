(function () {
    "use strict";

    const wrap = document.querySelector(".sign-in-wrap");
    const toggle = document.getElementById("sign-in-toggle");
    const accountLabel = document.getElementById("scratch-account-label");
    const accountAvatar = document.getElementById("scratch-account-avatar");
    const panel = document.getElementById("sign-in-panel");
    const panelTitle = document.getElementById("account-panel-title") || (panel && panel.querySelector("h2"));
    const accountProfileLink = document.getElementById("account-profile-link");
    const headerActivityLink = document.getElementById("scratch-header-activity");
    const headerProjectsLink = document.getElementById("scratch-header-projects");
    const anonymous = document.getElementById("sign-in-anonymous");
    const authenticated = document.getElementById("sign-in-authenticated");
    const welcome = document.getElementById("sign-in-welcome");
    const status = document.getElementById("sign-in-status");
    const continueButton = document.getElementById("sign-in-continue");
    const signOutButton = document.getElementById("sign-in-out");
    const globalSearchInput = document.querySelector(".scratch-topbar-search input[name='q']");

    if (globalSearchInput) {
        const currentQuery = new URLSearchParams(window.location.search).get("q");
        if (currentQuery && !globalSearchInput.value) globalSearchInput.value = currentQuery;
    }

    if (!wrap || !toggle || !panel) return;

    const usernamePattern = /^[a-zA-Z0-9_-]{1,30}$/;
    let currentUser = "";
    let sessionEpoch = "";

    function clearLocalSession() {
        currentUser = "";
        try {
            localStorage.removeItem("scratchExplorerUsername");
            localStorage.removeItem("scratchExplorerSessionEpoch");
            sessionStorage.removeItem("scratchExplorerUsername");
        } catch (error) {}
        renderUser();
    }

    async function validateGlobalSession() {
        try {
            const response = await fetch("/api/auth-scratch?action=session-version", {
                headers: { "Accept": "application/json" },
                cache: "no-store"
            });
            if (!response.ok) throw new Error("SESSION_VERSION_UNAVAILABLE");
            const data = await response.json();
            if (typeof data.epoch !== "string" || !data.epoch) throw new Error("SESSION_VERSION_INVALID");

            const previousEpoch = localStorage.getItem("scratchExplorerSessionEpoch") || "";
            if (previousEpoch !== data.epoch) {
                clearLocalSession();
                localStorage.setItem("scratchExplorerSessionEpoch", data.epoch);
            } else if (!currentUser) {
                const savedUser = localStorage.getItem("scratchExplorerUsername") ||
                    sessionStorage.getItem("scratchExplorerUsername") || "";
                if (usernamePattern.test(savedUser)) {
                    currentUser = savedUser;
                    localStorage.setItem("scratchExplorerUsername", currentUser);
                }
            }

            sessionEpoch = data.epoch;
            renderUser();
            return true;
        } catch (error) {
            clearLocalSession();
            setStatus("Could not validate the sign-in session. Please refresh and try again.");
            return false;
        }
    }

    function setStatus(message) {
        status.textContent = message;
    }

    let avatarRequestUser = "";

    async function loadAccountAvatar(username) {
        if (!accountAvatar || !username) return;
        avatarRequestUser = username;
        accountAvatar.hidden = true;

        try {
            const response = await fetch("/api/scratch?type=user&username=" + encodeURIComponent(username), {
                headers: { "Accept": "application/json" }
            });
            if (!response.ok) throw new Error("PROFILE_UNAVAILABLE");
            const user = await response.json();
            if (avatarRequestUser !== username || currentUser !== username) return;
            const images = user && user.profile && user.profile.images;
            const source = images && (images["90x90"] || images["60x60"] || images["55x55"] || images["32x32"]);
            if (typeof source !== "string" || !source) throw new Error("AVATAR_UNAVAILABLE");

            accountAvatar.onerror = function () {
                accountAvatar.onerror = null;
                accountAvatar.hidden = true;
            };
            accountAvatar.src = source;
            accountAvatar.alt = username + " avatar";
            accountAvatar.hidden = false;
        } catch (error) {
            if (avatarRequestUser === username) accountAvatar.hidden = true;
        }
    }

    function ensureMyStuffMenuLink() {
        const links = authenticated && authenticated.querySelector(".account-menu-links");
        if (!links || links.querySelector("#account-my-stuff-link")) return;

        const myStuffLink = document.createElement("a");
        myStuffLink.id = "account-my-stuff-link";
        myStuffLink.href = "./my-stuff";
        myStuffLink.textContent = "My Stuff";

        if (accountProfileLink && accountProfileLink.parentElement === links) {
            accountProfileLink.insertAdjacentElement("afterend", myStuffLink);
        } else {
            links.insertBefore(myStuffLink, links.firstChild);
        }
    }

    function renderUser() {
        ensureMyStuffMenuLink();
        const label = currentUser || "Sign in";
        if (accountLabel) {
            accountLabel.textContent = label;
        } else {
            toggle.textContent = label;
        }
        panel.classList.toggle("is-authenticated", Boolean(currentUser));
        if (panelTitle) {
            panelTitle.textContent = currentUser ? "Account" : "Sign in";
            panelTitle.hidden = Boolean(currentUser);
        }
        if (accountProfileLink) accountProfileLink.href = currentUser ? "./users?username=" + encodeURIComponent(currentUser) : "./users";
        if (headerActivityLink) {
            headerActivityLink.href = currentUser ? "./users?username=" + encodeURIComponent(currentUser) + "#activity-column" : "./users";
            headerActivityLink.title = currentUser ? "Your public activity" : "Explore user activity";
            headerActivityLink.setAttribute("aria-label", headerActivityLink.title);
        }
        if (headerProjectsLink) {
            headerProjectsLink.href = "./my-stuff";
            headerProjectsLink.title = "My Stuff";
            headerProjectsLink.setAttribute("aria-label", "My Stuff");
        }
        toggle.setAttribute("aria-label", currentUser ? "Account: " + currentUser : "Sign in");
        if (accountAvatar) {
            if (currentUser) {
                loadAccountAvatar(currentUser);
            } else {
                avatarRequestUser = "";
                accountAvatar.hidden = true;
                accountAvatar.removeAttribute("src");
                accountAvatar.alt = "";
            }
        }
        anonymous.hidden = Boolean(currentUser);
        authenticated.hidden = !currentUser;
        if (welcome) welcome.textContent = currentUser ? "Signed in as " + currentUser : "";
    }

    function setPanelOpen(open) {
        panel.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
    }

    toggle.addEventListener("click", function () {
        setPanelOpen(panel.hidden);
        if (!panel.hidden) {
            const firstButton = currentUser ? (accountProfileLink || signOutButton) : continueButton;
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

        if (!sessionEpoch) return;
        currentUser = username;
        try {
            localStorage.setItem("scratchExplorerSessionEpoch", sessionEpoch);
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
    validateGlobalSession().then(function () {
        window.setInterval(validateGlobalSession, 20000);
    });
})();
