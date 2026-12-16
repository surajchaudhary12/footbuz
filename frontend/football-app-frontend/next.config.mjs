/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      "a.espncdn.com",
      "crests.football-data.org",
      "via.placeholder.com",
      "images.unsplash.com",
      "www.thesportsdb.com",
      "resources.premierleague.com",
    ].map(hostname => ({ protocol: "https", hostname })),
  },
};

export default nextConfig;
