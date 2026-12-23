/**
 * The App Store link for a button at the given place on the site. App Store Connect counts its
 * downloads under the campaign "website-<location>".
 * "pt" is the developer account's provider token, from App Store Connect > Analytics > Campaigns.
 */
export const appStoreUrl = (location: string) =>
  `https://apps.apple.com/app/apple-store/id6743316690?pt=123216791&ct=website-${location}&mt=8`;
