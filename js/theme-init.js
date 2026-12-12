/* Runs in the <head> before the page paints, so the saved theme is applied
   with no flash of the wrong colours. Keep this a plain (non-module) script.

   It also marks the page as "night" between 18:00 and 06:00, which makes
   the candle glow stronger and the room a little darker. */
(function () {
    var theme = "snowfall";

    try {
        var saved = JSON.parse(localStorage.getItem("bookverse.theme"));
        if (typeof saved === "string" && saved) theme = saved;
    } catch (error) { /* storage blocked or empty: keep the default */ }

    var root = document.documentElement;
    root.setAttribute("data-theme", theme);

    var hour = new Date().getHours();
    root.setAttribute("data-time", (hour >= 18 || hour < 6) ? "night" : "day");
})();
