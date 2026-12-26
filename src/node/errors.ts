/** A problem in the site itself, whose message is all there is to say about it. */
export class SiteError extends Error {
  override name = 'SiteError';
}
