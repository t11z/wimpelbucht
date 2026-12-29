/* What a house can wear: colours and coverings, each with its name. A tone is a pair, light and shade. */
import { WEAVE as W } from './cloth.js';

export const WALLS = {
  creme: ['Creme', ['#FFF8EC', '#E2D9E6']],
  mint: ['Mint', ['#BFEDE6', '#94CFCB']],
  sonne: ['Sonne', ['#FFE9B8', '#E6C78C']],
  rosa: ['Rosa', ['#F9C7D5', '#DC9DB4']],
  himmel: ['Himmel', ['#CBE6FF', '#9CC3EA']],
  lavendel: ['Lavendel', ['#D5D8FF', '#A9AFEA']],
  apfel: ['Apfel', ['#D3EFB8', '#A6CF8C']],
  koralle: ['Koralle', ['#FFB79B', '#E48F74']],
  holz: ['Holz', ['#DDA56A', '#BC7E48']],
  tinte: ['Tinte', ['#6C79D8', '#4A56AE']],
};
export const COVERS = {
  putz: ['Putz', W.plaster],
  bretter: ['Bretter', W.clap],
  latten: ['Latten', W.plank],
  klinker: ['Klinker', W.brick],
  schindeln: ['Schindeln', W.shingle],
};
export const TILES = {
  beere: ['Beere', ['#E0527B', '#B93A62']],
  tinte: ['Tinte', ['#4F5FCC', '#3A4390']],
  petrol: ['Petrol', ['#27BFB0', '#178F86']],
  terrakotta: ['Terrakotta', ['#E9835A', '#C25F3C']],
  sonne: ['Sonne', ['#FFD24A', '#E0A52A']],
  blatt: ['Blatt', ['#5DBB78', '#3D9467']],
  lavendel: ['Lavendel', ['#8C9BF2', '#6675D6']],
  reet: ['Reet', ['#E6C07A', '#C39A56'], W.reed],
};
export const TRIMS = {
  creme: ['Creme', ['#FFF8EC', '#DDD3E2']],
  holz: ['Holz', ['#A56B42', '#7F4E2E']],
  tinte: ['Tinte', ['#4F5FCC', '#3A4390']],
  beere: ['Beere', ['#E0527B', '#B93A62']],
  petrol: ['Petrol', ['#1FA79B', '#137A72']],
  sonne: ['Sonne', ['#FFD24A', '#E0A52A']],
};
export const DOORS = {
  beere: ['Beere', ['#E0527B', '#B93A62']],
  petrol: ['Petrol', ['#27BFB0', '#178F86']],
  tinte: ['Tinte', ['#4F5FCC', '#3A4390']],
  sonne: ['Sonne', ['#FFD24A', '#E0A52A']],
  holz: ['Holz', ['#C98A52', '#A0653A']],
  blatt: ['Blatt', ['#5DBB78', '#3D9467']],
  lavendel: ['Lavendel', ['#8C9BF2', '#6675D6']],
};
export const PAPERS = {
  sonne: ['Sonnenstreifen', ['#FFE3A6', '#E4BE78'], W.stripes],
  rosa: ['Rosa Punkte', ['#F7B9CB', '#D98FA9'], W.dots],
  himmel: ['Himmelsstreifen', ['#B9DBFA', '#8CB6E2'], W.stripes],
  mint: ['Mint', ['#BDEBDD', '#90CDBD'], W.plain],
  sterne: ['Sternenhimmel', ['#A9B3F4', '#7F8BDC'], W.stars],
  creme: ['Creme', ['#FFF1D6', '#E3CFB4'], W.plain],
  apfel: ['Apfelpunkte', ['#C6E8A4', '#99C67C'], W.dots],
  bretter: ['Bretter', ['#E3B07A', '#C28A55'], W.plank],
};
export const FLOORS = {
  dielen: ['Dielen', ['#E8B877', '#C48F56'], W.boards],
  dunkel: ['Dunkle Dielen', ['#B97B4C', '#905935'], W.boards],
  schach: ['Mintfliesen', ['#8FD3C6', '#66ADA2'], W.tiles],
  rot: ['Rote Fliesen', ['#E88FA6', '#C06B84'], W.tiles],
  blau: ['Blaue Fliesen', ['#9DB4F0', '#7389CF'], W.tiles],
  teppich: ['Teppich', ['#B7A6EA', '#8E7CC8'], W.none],
  gras: ['Gras', ['#93D98F', '#5DBB78'], W.lawn],
};
export const FIXED = {
  glass: [['#CFEFFF', '#A9D5EE', 0, -1], W.none],
  shine: [['#F4FCFF', '#D3E9F6', 0, -1], W.none],
  stone: [['#B9BEDC', '#9297BE'], W.stone],
  step: [['#C9CDE6', '#9FA4C8'], W.none],
  wood: [['#C98A52', '#A0653A'], W.none],
  deck: [['#D9A268', '#B27B48'], W.deck],
  leaf: [['#5DBB78', '#3D9467'], W.none],
  bloom1: [['#E0527B', '#B93A62'], W.none],
  bloom2: [['#FFD24A', '#E0A52A'], W.none],
  bloom3: [['#FFF8EC', '#DDD3E2'], W.none],
  lamp: [['#FFE9A0', '#FFD968', 0, -1], W.none],
  iron: [['#4F5FCC', '#3A4390'], W.none],
  knob: [['#FFD24A', '#E0A52A', 0.8], W.none],
  brick: [['#E08A63', '#BB6844'], W.brick],
  ceiling: [['#FFF8EC', '#DDD3E2'], W.none],
};
