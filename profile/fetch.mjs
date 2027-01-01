// Reads public GitHub data and saves it to profile/data/github.json.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('No GITHUB_TOKEN set, so nothing was fetched. Cards will use sample data until there is a fetch.');
  process.exit(0);
}

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const { username } = JSON.parse(await readFile('profile/config.json', 'utf8'));
const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];

async function graphql(query, variables) {
  const response = await fetch(process.env.GITHUB_GRAPHQL_URL || 'https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const { data, errors } = await response.json();
  if (errors?.length) throw new Error(`GitHub: ${errors.map((e) => e.message).join('; ')}`);
  return data;
}

const { user } = await graphql(
  `query ($login: String!) {
    user(login: $login) {
      followers { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
      contributionsCollection {
        contributionYears
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
    }
  }`,
  { login: username },
);
if (!user) throw new Error(`GitHub has no user called ${username}`);

const repositories = [];
let repoCount = 0;
for (let after = null, more = true; more; ) {
  const page = await graphql(
    `query ($login: String!, $after: String) {
      user(login: $login) {
        repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC) {
          totalCount
          pageInfo { hasNextPage endCursor }
          nodes { isFork stargazerCount languages(first: 30, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } }
        }
      }
    }`,
    { login: username, after },
  );
  const { nodes, pageInfo, totalCount } = page.user.repositories;
  repositories.push(...nodes);
  repoCount = totalCount;
  ({ hasNextPage: more, endCursor: after } = pageInfo);
}

// Commits are counted a year at a time: GitHub allows at most one year per request field.
const years = user.contributionsCollection.contributionYears;
let commits = 0;
if (years.length) {
  const fields = years.map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { totalCommitContributions }`);
  const byYear = await graphql(`query ($login: String!) { user(login: $login) { ${fields.join('\n')} } }`, { login: username });
  commits = Object.values(byYear.user).reduce((sum, y) => sum + y.totalCommitContributions, 0);
}

// Forks are someone else's code, so their languages and stars don't count.
const own = repositories.filter((r) => !r.isFork);
const languages = {};
for (const { size, node } of own.flatMap((r) => r.languages.edges)) languages[node.name] = (languages[node.name] ?? 0) + size;

const calendar = user.contributionsCollection.contributionCalendar;
const data = {
  username,
  totalContributions: calendar.totalContributions,
  days: calendar.weeks.flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount, level: Math.max(0, LEVELS.indexOf(d.contributionLevel)) })),
  commits,
  pullRequests: user.pullRequests.totalCount,
  issues: user.issues.totalCount,
  stars: own.reduce((sum, r) => sum + r.stargazerCount, 0),
  repos: repoCount,
  followers: user.followers.totalCount,
  languages,
};
await mkdir('profile/data', { recursive: true });
await writeFile('profile/data/github.json', `${JSON.stringify(data, null, 2)}\n`);
console.log(`Saved data for ${username}: ${data.totalContributions} contributions, ${commits} commits, ${repoCount} repos.`);
