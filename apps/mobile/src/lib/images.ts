import { ImageSourcePropType } from 'react-native';

const bundled: Record<string, ImageSourcePropType> = {
  'court-padel': require('../../assets/images/court-padel.jpg'),
  'court-football-5': require('../../assets/images/court-football-5.jpg'),
  'court-football-7': require('../../assets/images/court-football-7.jpg'),
  'news-pool': require('../../assets/images/news-pool.jpg'),
  'news-tennis': require('../../assets/images/news-tennis.jpg'),
  'news-reception': require('../../assets/images/news-reception.jpg'),
  'trip-alexandria': require('../../assets/images/trip-alexandria.jpg'),
  'trip-sokhna': require('../../assets/images/trip-sokhna.jpg'),
  'trip-fayoum': require('../../assets/images/trip-fayoum.jpg'),
  'trip-hurghada': require('../../assets/images/trip-hurghada.jpg'),
  'trip-siwa': require('../../assets/images/trip-siwa.jpg'),
  'trip-luxor': require('../../assets/images/trip-luxor.jpg'),
};

/** Pictures come from the API: a web address, or "asset:name" for the ones shipped with the app. */
export function picture(url: string | null | undefined, fallback = 'news-reception'): ImageSourcePropType {
  if (url?.startsWith('https://')) return { uri: url };
  return bundled[url?.replace('asset:', '') ?? ''] ?? bundled[fallback]!;
}
