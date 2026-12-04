import localFont from "next/font/local";

// Fontshare face (ITF Free Font License), served locally so captures never wait on a CDN.
// The .woff2 files are shared with the take this one was copied from (binary files can't be
// duplicated here), so the paths reach into its fonts folder.
export const switzer = localFont({
  src: [
    { path: "../../../n_0gmqcvligt/relaywave/fonts/Switzer-400.woff2", weight: "400" },
    { path: "../../../n_0gmqcvligt/relaywave/fonts/Switzer-500.woff2", weight: "500" },
    { path: "../../../n_0gmqcvligt/relaywave/fonts/Switzer-600.woff2", weight: "600" },
  ],
  variable: "--font-switzer",
  display: "block",
});
