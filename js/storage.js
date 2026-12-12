/* ==================================================================
   Tiny wrapper around localStorage.

   Everything BookVerse remembers (theme, TBR, favourites, and later the
   journal and shelves) goes through here. If you ever move to a database,
   this is the one file to swap.

   Values are saved as JSON under the prefix "bookverse.".
================================================================== */

const PREFIX = "bookverse.";

export function load(key, fallback = null) {
    try {
        const raw = localStorage.getItem(PREFIX + key);
        return raw === null ? fallback : JSON.parse(raw);
    } catch {
        return fallback;
    }
}

export function save(key, value) {
    try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
    } catch {
        return false;
    }
}

export function remove(key) {
    try {
        localStorage.removeItem(PREFIX + key);
    } catch {
        /* storage can be blocked in private windows, nothing to do */
    }
}
