import localFont from "next/font/local";

// Fontshare face (ITF Free Font License), served locally so captures never wait on a CDN.
export const switzer = localFont({
  src: [
    { path: "./Switzer-400.woff2", weight: "400" },
    { path: "./Switzer-500.woff2", weight: "500" },
    { path: "./Switzer-600.woff2", weight: "600" },
  ],
  variable: "--font-switzer",
  display: "block",
});
