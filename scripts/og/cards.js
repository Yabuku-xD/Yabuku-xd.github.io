// One entry per social card. Copy is written in normal case; the template
// lowercases it to match the site. Keep it in step with each page's
// og:description.
export const cards = [
  {
    slug: "index",
    title: "Shyamalan Kannan",
    subtitle: "Seattle, WA",
    pin: true,
    scene: "meadow",
    still: 8,
    alt: "Shyamalan Kannan, software engineer in Seattle. Software Developer Intern at Jevan, open to full-time roles.",
  },
  {
    slug: "about-me",
    title: "About",
    subtitle: "Pipelines, data jobs, and agent tooling",
    scene: "dunes",
    still: 4,
    alt: "About Shyamalan Kannan: intern at Jevan, earlier backend work at Seattle University and Finkey.",
  },
  {
    slug: "projects",
    title: "Projects",
    subtitle: "Things I built on my own time",
    scene: "meadow",
    still: 8,
    alt: "Projects by Shyamalan Kannan: unimem, bread, omfx, searchx, ozark, and ghosted.",
  },
  {
    slug: "contributions",
    title: "Open source",
    subtitle: "Pull requests to other people’s projects",
    scene: "confluence",
    still: 3,
    alt: "Open-source pull requests to hermes-agent, openchamber, and babylon.js.",
  },
  {
    slug: "contact",
    title: "Contact",
    subtitle: "shyamalankannan@gmail.com",
    keepCaseSubtitle: true,
    scene: "lanterns",
    still: 11,
    alt: "Contact Shyamalan Kannan at shyamalankannan@gmail.com.",
  },
  {
    slug: "spotify",
    title: "Listening",
    subtitle: "What I’m listening to, live from Spotify",
    scene: "sunbeams",
    still: 5,
    alt: "What Shyamalan Kannan is listening to on Spotify right now.",
  },
  {
    slug: "privacy",
    title: "Privacy",
    subtitle: "No analytics, no ads, no tracking cookies",
    scene: "mist",
    still: 6,
    alt: "Privacy policy: no analytics, ads, or tracking cookies on shyamalankannan.com.",
  },
];
