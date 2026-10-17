(function () {
    "use strict";

    const tabs = Array.from(document.querySelectorAll(".account-section-tab"));
    const panels = {
        profile: document.getElementById("profile-panel"),
        settings: document.getElementById("settings-panel")
    };
    const params = new URLSearchParams(window.location.search);
    const paletteButtons = Array.from(document.querySelectorAll(".account-swatch"));
    const intensity = document.getElementById("account-intensity");
    const intensityValue = document.getElementById("account-intensity-value");
    const previewChip = document.getElementById("account-preview-chip");
    const saveButton = document.getElementById("account-save-settings");
    const resetButton = document.getElementById("account-reset-settings");
    const settingsStatus = document.getElementById("account-settings-status");
    let savedUsername = "";
    try {
        savedUsername = localStorage.getItem("scratchExplorerUsername") || "";
    } catch (error) {}
    const usernamePattern = /^[a-zA-Z0-9_-]{1,30}$/;

    let selectedSettings = window.ScratchExplorerTheme
        ? window.ScratchExplorerTheme.getSettings()
        : { color: "purple", intensity: 100 };

    function activateTab(name, updateUrl) {
        const selected = name === "settings" ? "settings" : "profile";
        tabs.forEach(function (tab) {
            const isActive = tab.dataset.tab === selected;
            tab.setAttribute("aria-selected", String(isActive));
            tab.tabIndex = isActive ? 0 : -1;
        });
        Object.keys(panels).forEach(function (key) {
            panels[key].hidden = key !== selected;
        });
        if (updateUrl) {
            history.replaceState(null, "", "./account.html?tab=" + selected);
        }
        document.title = (selected === "settings" ? "Settings" : "Profile") + " | Explore Scratch";
    }

    function renderAppearanceInputs() {
        paletteButtons.forEach(function (button) {
            button.setAttribute("aria-pressed", String(button.dataset.color === selectedSettings.color));
        });
        intensity.value = String(selectedSettings.intensity);
        intensityValue.textContent = selectedSettings.intensity + "%";
        if (window.ScratchExplorerTheme) {
            const result = window.ScratchExplorerTheme.preview(selectedSettings);
            previewChip.style.background = result.colors.accent;
            previewChip.style.borderColor = result.colors.dark;
            previewChip.textContent = selectedSettings.color.charAt(0).toUpperCase() + selectedSettings.color.slice(1) + " · " + selectedSettings.intensity + "%";
        }
    }

    function loadProfile() {
        const avatar = document.getElementById("account-profile-avatar");
        const name = document.getElementById("account-profile-username");
        const state = document.getElementById("account-profile-state");
        const message = document.getElementById("account-profile-message");
        const viewLink = document.getElementById("account-view-profile");
        const signInButton = document.getElementById("account-profile-signin");

        if (!usernamePattern.test(savedUsername)) {
            name.textContent = "Not signed in";
            state.textContent = "Sign in with Scratch Auth to show your verified Scratch Explorer identity.";
            viewLink.hidden = true;
            signInButton.hidden = false;
            signInButton.addEventListener("click", function () {
                const toggle = document.getElementById("sign-in-toggle");
                if (toggle) {
                    toggle.click();
                    const continueButton = document.getElementById("sign-in-continue");
                    if (continueButton) continueButton.focus({ preventScroll: true });
                }
            });
            message.hidden = false;
            message.textContent = "Scratch Explorer only remembers the verified username in this browser. It does not store your Scratch password.";
            return;
        }

        name.textContent = savedUsername;
        state.textContent = "Loading your public Scratch profile…";
        viewLink.hidden = false;
        viewLink.href = "./users.html?username=" + encodeURIComponent(savedUsername);
        signInButton.hidden = true;

        fetch("/api/scratch?type=user&username=" + encodeURIComponent(savedUsername), {
            headers: { "Accept": "application/json" }
        }).then(function (response) {
            if (!response.ok) throw new Error("PROFILE_UNAVAILABLE");
            return response.json();
        }).then(function (user) {
            if (name.textContent !== savedUsername) return;
            const profile = user.profile || {};
            const images = profile.images || {};
            const photo = images["90x90"] || images["60x60"] || images["55x55"] || images["32x32"];
            if (photo) {
                avatar.src = photo;
                avatar.alt = savedUsername + " avatar";
                avatar.hidden = false;
                avatar.onerror = function () {
                    avatar.onerror = null;
                    avatar.hidden = true;
                };
            }
            const details = [];
            if (profile.country) details.push(profile.country);
            if (user.history && user.history.joined) {
                const joined = new Date(user.history.joined);
                if (!Number.isNaN(joined.getTime())) details.push("Joined " + joined.toLocaleDateString("en-US", { month: "short", year: "numeric" }));
            }
            state.textContent = details.length ? details.join(" · ") : "Verified username saved in this browser.";
            message.hidden = false;
            message.textContent = "This page manages Scratch Explorer appearance only. Scratch account password, email, and account settings remain managed by Scratch.";
        }).catch(function () {
            state.textContent = "Username saved in this browser; public profile details are temporarily unavailable.";
            message.hidden = false;
            message.textContent = "You can still open your profile in Scratch Explorer.";
        });
    }

    tabs.forEach(function (tab, index) {
        tab.addEventListener("click", function () {
            activateTab(tab.dataset.tab, true);
        });
        tab.addEventListener("keydown", function (event) {
            if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
            event.preventDefault();
            const nextIndex = event.key === "ArrowRight" ? (index + 1) % tabs.length : (index - 1 + tabs.length) % tabs.length;
            tabs[nextIndex].focus();
            tabs[nextIndex].click();
        });
    });

    paletteButtons.forEach(function (button) {
        button.addEventListener("click", function () {
            selectedSettings.color = button.dataset.color;
            renderAppearanceInputs();
            settingsStatus.textContent = "Preview only — save to keep this appearance on every page.";
        });
    });

    intensity.addEventListener("input", function () {
        selectedSettings.intensity = Number(intensity.value);
        renderAppearanceInputs();
        settingsStatus.textContent = "Preview only — save to keep this appearance on every page.";
    });

    saveButton.addEventListener("click", function () {
        if (window.ScratchExplorerTheme) window.ScratchExplorerTheme.save(selectedSettings);
        settingsStatus.textContent = "Appearance saved for this browser.";
    });

    resetButton.addEventListener("click", function () {
        selectedSettings = { color: "purple", intensity: 100 };
        if (window.ScratchExplorerTheme) window.ScratchExplorerTheme.reset();
        renderAppearanceInputs();
        settingsStatus.textContent = "Default purple appearance restored.";
    });

    activateTab(params.get("tab"), false);
    renderAppearanceInputs();
    loadProfile();
})();
