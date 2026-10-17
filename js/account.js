(function () {
    "use strict";

    const paletteButtons = Array.from(document.querySelectorAll(".account-swatch"));
    const intensity = document.getElementById("account-intensity");
    const intensityValue = document.getElementById("account-intensity-value");
    const previewChip = document.getElementById("account-preview-chip");
    const saveButton = document.getElementById("account-save-settings");
    const resetButton = document.getElementById("account-reset-settings");
    const settingsStatus = document.getElementById("account-settings-status");

    if (!intensity || !intensityValue || !previewChip || !saveButton || !resetButton || !settingsStatus) return;

    let selectedSettings = window.ScratchExplorerTheme
        ? window.ScratchExplorerTheme.getSettings()
        : { color: "purple", intensity: 100 };

    function renderAppearanceInputs() {
        paletteButtons.forEach(function (button) {
            button.setAttribute("aria-pressed", String(button.dataset.color === selectedSettings.color));
        });

        const min = Number(intensity.min) || 0;
        const max = Number(intensity.max) || 100;
        const value = Math.max(min, Math.min(max, Number(selectedSettings.intensity) || min));
        const progress = max > min ? ((value - min) / (max - min)) * 100 : 100;
        intensity.value = String(value);
        intensity.style.setProperty("--range-progress-pct", progress + "%");
        intensityValue.textContent = value + "%";

        if (window.ScratchExplorerTheme) {
            const result = window.ScratchExplorerTheme.preview(selectedSettings);
            previewChip.style.background = result.colors.accent;
            previewChip.style.borderColor = result.colors.dark;
            previewChip.textContent = selectedSettings.color.charAt(0).toUpperCase() +
                selectedSettings.color.slice(1) + " · " + value + "%";
        } else {
            previewChip.textContent = selectedSettings.color + " · " + value + "%";
        }
    }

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

    renderAppearanceInputs();
})();
