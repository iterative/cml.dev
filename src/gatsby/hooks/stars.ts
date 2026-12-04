import { useStaticQuery, graphql } from 'gatsby'

// The star count is fetched at build time; the scheduled Pages build keeps it
// reasonably fresh without needing a server-side API.
export default function useStars(): string | null {
  return useStaticQuery(graphql`
    query GithubStarsQuery {
      staticGithubData {
        stars
      }
    }
  `).staticGithubData.stars
}
