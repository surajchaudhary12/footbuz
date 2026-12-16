# Matchday

Java 17 handles scoreboard normalization, score states, team identity and standings.
TeaVM compiles Matchday.java into the server-only CommonJS module lib/matchday.js.
Commit the compiler output alongside the source so Vercel can build without Maven.

Run from frontend/football-app-frontend with JDK 17 and Maven 3.9.

    mvn -f java/pom.xml package
    node --test java/matchday.test.cjs
    npm ci
    npm run build
    npm start

The default same-origin Next.js API uses ESPN scoreboards, standings and news
and the Fantasy Premier League feeds. Availability and coverage depend on these
services. The public dashboard uses browser-local squads, ESPN player search with a Premier League
fallback, and seven competitions. It does not require a private API key.

NEXT_PUBLIC_API_BASE_URL selects the existing external API for accounts, cloud
squads and the legacy provider contracts. Production builds ignore loopback URLs.
The existing Express app and database have not been migrated. Do not point the
environment variable at the frontend itself.

Verify /api/scores, /api/leagues, /api/league/PL, /api/news/players/news and
/api/fantasy/bootstrap after release. A partial scoreboard sets X-Partial.
Roll back through Vercel's previous production deployment if necessary.
