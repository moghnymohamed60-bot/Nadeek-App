import { IconName, icons } from '@sportex/ui';

/** "table-tennis" uses the icon "tableTennis". */
export function sportIcon(slug: string): IconName {
  const name = slug.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
  return name in icons ? (name as IconName) : 'trophy';
}
