// Where the backend lives.
// - Local development: the backend runs separately on port 5000.
// - Hosted (production build): the backend serves this app itself,
//   so requests go to the same site ("").
export const API_ORIGIN =
    import.meta.env.VITE_API_ORIGIN ??
    (import.meta.env.DEV ? "http://localhost:5000" : "");
