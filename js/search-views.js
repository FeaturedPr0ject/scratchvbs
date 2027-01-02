(function () {
    "use strict";
    const tabs = Array.from(document.querySelectorAll("[data-search-view]"));
    const projectTabs = Array.from(document.querySelectorAll("[data-search-type]"));
    const projectView = document.getElementById("project-search-view");
    const resultsView = document.getElementById("project-results-view");
    const userView = document.getElementById("user-search-view");
    const userForm = document.getElementById("search-form");
    const userInput = document.getElementById("username");
    const params = new URLSearchParams(window.location.search);
    let activeView = "projects";

    function show(view, updateUrl) {
        activeView = view;
        const isUsers = view === "users";
        projectView.hidden = isUsers;
        resultsView.hidden = isUsers;
        userView.hidden = !isUsers;
        projectTabs.forEach(function (tab) {
            tab.setAttribute("aria-selected", String(!isUsers && (tab.dataset.searchType === (view === "studios" ? "studios" : "projects"))));
        });
        tabs.forEach(function (tab) {
            tab.setAttribute("aria-selected", String(isUsers));
        });
        if (updateUrl) {
            const url = new URL(window.location.href);
            if (isUsers) url.searchParams.set("view", "users");
            else url.searchParams.delete("view");
            history.replaceState(null, "", url.pathname + url.search + url.hash);
        }
    }

    tabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
            show("users", true);
            if (userInput) userInput.focus();
        });
    });

    projectTabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
            show(tab.dataset.searchType, true);
        });
    });

    if (userForm) {
        userForm.addEventListener("submit", function () {
            const value = String(userInput.value || "").trim();
            if (!value) return;
            const url = new URL(window.location.href);
            url.searchParams.set("view", "users");
            url.searchParams.set("username", value);
            history.replaceState(null, "", url.pathname + url.search + url.hash);
        });
    }

    const username = params.get("username") || params.get("user") || "";
    if (params.get("view") === "users" || username) {
        show("users", false);
    } else {
        show(params.get("type") === "studios" ? "studios" : "projects", false);
    }
})();