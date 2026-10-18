(function (global) {
    "use strict";

    const activeAnimations = new WeakMap();

    function reducedMotion() {
        return typeof global.matchMedia === "function" &&
            global.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    function scrollBy(element, delta) {
        if (!element || !Number.isFinite(delta)) return;

        const maximum = Math.max(0, element.scrollWidth - element.clientWidth);
        const start = element.scrollLeft;
        const target = Math.min(maximum, Math.max(0, start + delta));
        if (Math.abs(target - start) < 1) return;

        const active = activeAnimations.get(element);
        if (active) global.cancelAnimationFrame(active.frame);

        if (reducedMotion()) {
            element.scrollLeft = target;
            activeAnimations.delete(element);
            return;
        }

        const duration = Math.min(520, Math.max(300, Math.abs(target - start) * 0.45));
        const animation = { frame: 0 };
        const beganAt = global.performance.now();

        function step(now) {
            if (activeAnimations.get(element) !== animation) return;
            const progress = Math.min(1, (now - beganAt) / duration);
            const eased = progress < 0.5
                ? 4 * progress * progress * progress
                : 1 - Math.pow(-2 * progress + 2, 3) / 2;

            element.scrollLeft = start + (target - start) * eased;

            if (progress < 1) {
                animation.frame = global.requestAnimationFrame(step);
            } else {
                element.scrollLeft = target;
                activeAnimations.delete(element);
            }
        }

        activeAnimations.set(element, animation);
        animation.frame = global.requestAnimationFrame(step);
    }

    global.ScratchCarouselMotion = { scrollBy: scrollBy };
})(window);
