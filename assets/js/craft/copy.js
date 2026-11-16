// Every interface string that JavaScript writes into the page. Page copy that
// must read without JavaScript stays in the HTML. Strings are whole sentences
// with placeholders, written in normal case; the site lowercases them in CSS.
export const copy = {
  ruler: {
    label: "On this page",
  },
  spotify: {
    loading: "Getting my music from Spotify",
    error: "Spotify is not answering right now. Reload the page in a minute.",
    playing: "Playing now",
    lastPlayed: "Last played",
    opens: "Opens Spotify in a new tab",
    noRecent: "I have not played anything yet. Check back later.",
    noArtists: "No top artists yet. Check back later.",
    noTracks: "No top songs yet. Check back later.",
    range: "Time range",
    ranges: ["4 weeks", "6 months", "1 year"],
    refresh: "Refresh the song playing now",
    pull: "Pull to refresh",
    letGo: "Let go to refresh",
    refreshing: "Getting the latest song",
  },
  notFound: {
    pause: "Pause",
    play: "Play",
  },
  home: {
    // Under the say-hi paragraph; `part` is a key of `parts`.
    localTime: (time, part) => `Right now it is ${time} in Seattle, ${copy.home.parts[part]}.`,
    parts: { night: "at night", morning: "in the morning", afternoon: "in the afternoon", evening: "in the evening" },
    terrain: {
      switchLabel: "How to show my GitHub days",
      views: { flat: "Flat", hills: "Hills" },
      label: "My GitHub days as blocks, one per day. Use the arrow keys to read one day at a time.",
      total: (n, weeks) => `${n.toLocaleString("en-US")} contributions on GitHub in the last ${weeks} weeks`,
      day: (date, n) => `${date}: ${n === 0 ? "nothing saved" : `${n} ${n === 1 ? "contribution" : "contributions"}`}`,
      hint: "Point at a block to read its day.",
      loading: "Getting my days from GitHub",
      error: "GitHub is not answering right now. Reload the page in a minute.",
      empty: "No days to show yet.",
    },
  },
  email: {
    copied: "Email address copied.",
    copyFailed: (address) => `Copying did not work. The address is ${address}.`,
  },
};
