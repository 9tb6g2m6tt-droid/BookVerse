// Landing page: fade the page out before entering the library.
// Works with the current index.html (the link has class "btn") and
// also with an id of "libraryBtn" if you add one later.

const enterLink = document.getElementById("libraryBtn") || document.querySelector(".hero .btn");

if (enterLink) {
    enterLink.addEventListener("click", (event) => {
        const destination = enterLink.getAttribute("href");

        // Let the browser handle it normally if there is nothing to navigate to,
        // or if the visitor is opening the link in a new tab.
        if (!destination || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
            return;
        }

        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduceMotion) {
            return;
        }

        event.preventDefault();

        document.body.style.transition = "opacity 0.5s ease";
        document.body.style.opacity = "0";

        setTimeout(() => {
            window.location.href = destination;
        }, 500);
    });
}

// If the visitor comes back with the browser's back button, show the page again.
window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
        document.body.style.opacity = "1";
    }
});
