import type { Building } from './house/bill.ts';
import type {
  Calendar,
  Character,
  ChartOffer,
  Chat,
  Craft,
  Crop,
  FeastContent,
  GalleryContent,
  GardenContent,
  Good,
  HomeContent,
  IslandContent,
  KitchenContent,
  Model,
  Moved,
  OutdoorsContent,
  Quest,
  Sea,
  Start,
  Ware,
} from './schemas.ts';

/** All content of the game by id. It is plain data, so the server can hand it to the browser as it is. */
export interface Catalogue {
  goods: Readonly<Record<string, Good>>;
  crops: Readonly<Record<string, Crop>>;
  crafts: Readonly<Record<string, Craft>>;
  islands: Readonly<Record<string, IslandContent>>;
  cast: Readonly<Record<string, Character>>;
  homes: Readonly<Record<string, HomeContent>>;
  /** Whoever comes home to another island later on. */
  moved: Readonly<Record<string, Moved>>;
  quests: Readonly<Record<string, Quest>>;
  chats: Readonly<Record<string, Chat>>;
  shop: Readonly<Record<string, Ware>>;
  houses: Readonly<Record<string, Model>>;
  building: Building;
  garden: GardenContent;
  kitchen: KitchenContent;
  feasts: readonly FeastContent[];
  gallery: GalleryContent;
  outdoors: OutdoorsContent;
  sea: Sea;
  calendar: Calendar;
  /** All sea charts, also those that a world has paid for already. */
  charts: readonly ChartOffer[];
  start: Start;
}
