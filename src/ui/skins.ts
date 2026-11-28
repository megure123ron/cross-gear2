import type { CSSProperties } from 'react';
import { ornament, pattern } from './patterns.ts';
import type { OrnKey, PatKey } from './patterns.ts';

export type Rarity = 'N' | 'R' | 'SR' | 'SSR';
export type Cat = 'jp' | 'cool' | 'future' | 'cute' | 'nature' | 'special' | 'fantasy' | 'pop';
export const CAT_LABEL: Record<Cat, string> = {
  cool: '高級・メタリック', cute: '可愛い・パステル', jp: '和風・伝統工芸', fantasy: 'ファンタジー・魔法',
  future: 'ネオン・サイバー', nature: '季節・自然', pop: 'ポップ・ユニーク', special: '特別',
};
/** 素材（駒の面の質感・厚み）／枠のタイプ／文字の彫り方 */
export type Mat = 'wood' | 'lacquer' | 'metal' | 'gem' | 'paper' | 'plastic' | 'glass' | 'stone';
export type Frame = 'plain' | 'gold' | 'wa' | 'neon' | 'cute' | 'crystal';
export const MAT_LABEL: Record<Mat, string> = { wood: '木', lacquer: '漆', metal: '金属', gem: '宝石', paper: '和紙', plastic: 'プラスチック', glass: 'ガラス', stone: '石' };
export type Glyph = 'ink' | 'engrave' | 'gold' | 'neon' | 'pop';
export interface Ext { mat: Mat; pat: PatKey; patC?: [string, string]; frame: Frame; orn: OrnKey; glyph: Glyph }

export interface Skin {
  id: string; name: string; cat: Cat; rarity: Rarity;
  board: { a: string; b: string; line: string; frame: string; pat: Pat; bg?: string };
  b: [string, string, string]; // 先手の駒: 色1, 色2, 文字
  w: [string, string, string]; // 後手の駒
  promo: string; shape: Shape; font: Font; glow: boolean;
  /** 素材・模様・枠・飾り・文字の表現（形や色以外の個性） */
  ext: Ext;
}
type Pat = 'none' | 'wood' | 'checker' | 'dots' | 'grid';
type Shape = 'penta' | 'round' | 'hex' | 'tab' | 'oct';
type Font = 'sans' | 'serif' | 'mono' | 'round';

const SHAPES: Record<Shape, string> = {
  penta: 'polygon(50% 1%, 88% 16%, 97% 99%, 3% 99%, 12% 16%)',
  round: 'circle(47% at 50% 52%)',
  hex: 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)',
  tab: 'polygon(50% 0, 100% 22%, 100% 100%, 0 100%, 0 22%)',
  oct: 'polygon(30% 2%, 70% 2%, 98% 28%, 98% 78%, 70% 98%, 30% 98%, 2% 78%, 2% 28%)',
};
const FONTS: Record<Font, string> = {
  sans: "'Hiragino Sans','Noto Sans JP',system-ui,sans-serif",
  serif: "'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif",
  mono: "'SF Mono','Menlo','Noto Sans Mono CJK JP',monospace",
  round: "'Hiragino Maru Gothic ProN','Yu Gothic','Noto Sans JP',sans-serif",
};

// [id, 名前, 種類, レア, 盤A, 盤B, 線, 枠, 模様, 先手1, 先手2, 先手字, 後手1, 後手2, 後手字, 成り色, 形, 書体, 発光]
type Row = [string, string, Cat, Rarity, string, string, string, string, Pat, string, string, string, string, string, string, string, Shape, Font, 0 | 1];
const ROWS: Row[] = [
  ['cg', 'クロスギア', 'cool', 'N', '#20252f', '#12151b', '#3b4352', '#8e97a6', 'none', '#f4f7fb', '#aab3c1', '#0b0d12', '#3b424f', '#0e1116', '#e9eef6', '#c4271f', 'penta', 'sans', 0],
  ['kaya', '本榧', 'jp', 'N', '#e9c77a', '#c99a4b', '#7a5a24', '#5a3d14', 'wood', '#f6e3b4', '#d9b878', '#2a1a05', '#e2c88f', '#b88f48', '#2a1a05', '#b3261e', 'penta', 'serif', 0],
  ['ebony', '黒檀', 'jp', 'N', '#3a2a1e', '#1f1610', '#6b5238', '#9a7a4b', 'wood', '#6a4e36', '#3a281a', '#f2e3c2', '#4a3626', '#26180e', '#e8d6b0', '#ff6a4a', 'penta', 'serif', 0],
  ['tsuge', '柘植', 'jp', 'N', '#f0d9a0', '#d8b970', '#a98a45', '#7a5a20', 'wood', '#fff3d0', '#ecd08a', '#3a2606', '#d9bb78', '#b79a52', '#3a2606', '#c0392b', 'penta', 'serif', 0],
  ['sakura', '桜', 'jp', 'N', '#f7d9e0', '#e9a9bd', '#b86a86', '#8c3f5c', 'none', '#fff1f5', '#f3c1d1', '#6b1e3a', '#8c3f5c', '#5b2338', '#ffe8ef', '#d81b60', 'penta', 'serif', 0],
  ['tatami', '畳', 'jp', 'N', '#b7c58a', '#8aa056', '#5a6a30', '#3b4a1e', 'grid', '#f5f0d8', '#d9d2a8', '#243012', '#3b4a1e', '#222c10', '#f0f3d8', '#b3261e', 'penta', 'serif', 0],
  ['mono', 'モノクロ', 'cool', 'N', '#e8e8e8', '#bdbdbd', '#888888', '#222222', 'checker', '#ffffff', '#d6d6d6', '#000000', '#222222', '#000000', '#ffffff', '#e53935', 'tab', 'sans', 0],
  ['steel', 'ガンメタル', 'cool', 'N', '#4a525f', '#242a33', '#6b7686', '#aab3c1', 'grid', '#dfe5ec', '#9aa5b4', '#0c1016', '#2a313b', '#10141a', '#dce3ec', '#ff5a4a', 'oct', 'sans', 0],
  ['navy', 'ネイビー', 'cool', 'N', '#1c2d4f', '#0b1426', '#3b5588', '#7aa2e8', 'none', '#e6efff', '#9db6e6', '#08122a', '#20365f', '#0b1630', '#dbe8ff', '#ff6b5a', 'penta', 'sans', 0],
  ['carbon', 'カーボン', 'cool', 'N', '#1a1a1a', '#0a0a0a', '#333333', '#666666', 'checker', '#e8e8e8', '#a0a0a0', '#000000', '#2b2b2b', '#0d0d0d', '#e0e0e0', '#ff3b30', 'oct', 'sans', 0],
  ['strawberry', 'いちごミルク', 'cute', 'N', '#ffe0ea', '#ffb8cf', '#e68aa6', '#d1537e', 'dots', '#fff7fa', '#ffd1e0', '#a3204d', '#d94a7e', '#a8285a', '#ffffff', '#ff2d6f', 'round', 'round', 0],
  ['soda', 'ソーダ', 'cute', 'N', '#d6f5ff', '#9fe0f5', '#5bb8d6', '#2f8fb0', 'dots', '#f2fdff', '#bdeeff', '#0b4a63', '#1e9bc8', '#0e6f94', '#ffffff', '#ff5d8f', 'round', 'round', 0],
  ['matcha', '抹茶ミルク', 'cute', 'N', '#e5f1cf', '#bcd98f', '#8aad55', '#5d8030', 'none', '#fbfff0', '#d9ebb5', '#2c4a10', '#6f9a3b', '#486b1f', '#f6ffe6', '#e0457b', 'round', 'round', 0],
  ['pudding', 'プリン', 'cute', 'N', '#fff1b8', '#ffd36b', '#e0aa3a', '#b9791a', 'dots', '#fffbe8', '#ffe8a0', '#6b3a05', '#8a4b1a', '#5a2e0e', '#ffe9c2', '#e53935', 'round', 'round', 0],
  ['forest', '森', 'nature', 'N', '#2f5d3a', '#183323', '#4f8a5e', '#98c9a3', 'none', '#eaf6e6', '#b4d6ae', '#10301a', '#1e4a2b', '#0d2315', '#dff3dc', '#ff7043', 'hex', 'sans', 0],
  ['ocean', '海', 'nature', 'N', '#1f6fa8', '#0b3c66', '#5da8d8', '#a6d8f5', 'none', '#eaf6ff', '#a9d3f0', '#062a48', '#14558a', '#082a4a', '#d9efff', '#ff7043', 'hex', 'sans', 0],
  ['sand', '砂漠', 'nature', 'N', '#efd49a', '#d2a95b', '#a77b30', '#7a531a', 'dots', '#fff4d6', '#ebcf93', '#4a2f08', '#9a6a2a', '#6a4416', '#ffeccc', '#b3261e', 'tab', 'serif', 0],
  ['snow', '雪', 'nature', 'N', '#f4f9ff', '#cfe0f2', '#9fbbd8', '#7596b8', 'dots', '#ffffff', '#e3eefa', '#1d3a5c', '#5b7da3', '#34506f', '#ffffff', '#e53935', 'round', 'sans', 0],
  ['sunset', '夕焼け', 'nature', 'N', '#ff9a62', '#a63d6f', '#ffd0a8', '#ffe3c4', 'none', '#fff0e0', '#ffc7a0', '#6a1f12', '#7a2a5a', '#40163a', '#ffe3d0', '#c62828', 'penta', 'sans', 0],
  ['blueprint', '設計図', 'cool', 'N', '#0f3a6b', '#0a2850', '#4f8ed1', '#8fbfff', 'grid', '#e6f1ff', '#a8c8f0', '#0a2850', '#123f78', '#0a2850', '#cfe6ff', '#ffb74d', 'tab', 'mono', 0],
  ['gold', 'ゴールドラッシュ', 'cool', 'R', '#3a2e12', '#1a1406', '#8a6d22', '#f5dc8a', 'none', '#fff1b8', '#d9b45a', '#2a1c02', '#5a4514', '#2a1f08', '#f5dc8a', '#b3261e', 'penta', 'serif', 1],
  ['neon', 'ネオンシティ', 'future', 'R', '#12062b', '#060012', '#7b2cff', '#ff2bd6', 'grid', '#1a0f3a', '#0b0620', '#5ff3ff', '#2a0a3a', '#10031c', '#ff5ce1', '#ffe066', 'oct', 'mono', 1],
  ['hologram', 'ホログラム', 'future', 'R', '#0b2a3a', '#06141c', '#2fd9ff', '#8ff0ff', 'grid', '#d9fbff', '#8be8ff', '#02323f', '#072a38', '#031820', '#7ff2ff', '#ff8a65', 'hex', 'mono', 1],
  ['cyber', 'サイバーグリッド', 'future', 'R', '#0a0f1a', '#02050a', '#00ff9c', '#00ff9c', 'grid', '#0c1f17', '#06100c', '#00ff9c', '#1a0c10', '#0c0508', '#ff3b6b', '#ffe066', 'tab', 'mono', 1],
  ['plasma', 'プラズマ', 'future', 'R', '#2b0a4d', '#0d0220', '#b04bff', '#ff7bff', 'none', '#f2d9ff', '#c88bff', '#25004a', '#3c0a6b', '#17002d', '#f2d9ff', '#ffee58', 'round', 'sans', 1],
  ['ice', 'アイスクリスタル', 'future', 'R', '#bfefff', '#6cc7f0', '#e8fbff', '#ffffff', 'checker', '#ffffff', '#cdefff', '#0b4a63', '#2a8ab8', '#14597f', '#eaffff', '#e53935', 'hex', 'sans', 0],
  ['ruby', 'ルビー', 'cool', 'R', '#4a0a14', '#1e0409', '#a3203a', '#ff5a78', 'none', '#ffdce3', '#e0657e', '#3a0510', '#7a0f22', '#3a0610', '#ffdce3', '#ffee58', 'penta', 'serif', 1],
  ['emerald', 'エメラルド', 'cool', 'R', '#0a4a33', '#04221a', '#1fa070', '#6fe7b6', 'none', '#d9fff0', '#6fd9ac', '#04301f', '#0d6044', '#053525', '#d9fff0', '#ffcc80', 'penta', 'serif', 1],
  ['sapphire', 'サファイア', 'cool', 'R', '#0a2a6a', '#030e2e', '#2f6ad9', '#8fb4ff', 'none', '#dbe8ff', '#7aa2f0', '#04163a', '#12408f', '#061a4a', '#dbe8ff', '#ffcc80', 'penta', 'serif', 1],
  ['amber', '琥珀', 'jp', 'R', '#d98e1c', '#7a4a08', '#f0c060', '#ffe0a0', 'wood', '#fff0c8', '#f0b84a', '#4a2a02', '#8a5410', '#4a2a06', '#ffe6b0', '#b3261e', 'penta', 'serif', 0],
  ['sumi', '墨絵', 'jp', 'R', '#f3efe6', '#d6cfbd', '#7a7466', '#2b2a26', 'none', '#fffdf7', '#e6dfcc', '#111111', '#2b2a26', '#0c0c0a', '#f3efe6', '#b3261e', 'tab', 'serif', 0],
  ['urushi', '朱漆', 'jp', 'R', '#b3261e', '#5e0d0a', '#e8b04b', '#e8b04b', 'none', '#ffe9c4', '#e8b04b', '#3a0a06', '#7a1410', '#3a0806', '#ffe0a8', '#c62828', 'penta', 'serif', 0],
  ['macaron', 'マカロン', 'cute', 'R', '#f9e4f0', '#e0f3ea', '#d6a8c4', '#b07ab0', 'dots', '#fff0f8', '#f3c6e0', '#6b2a5a', '#9ad7c3', '#6bb8a0', '#0f4a3a', '#e91e63', 'round', 'round', 0],
  ['neko', 'ねこ', 'cute', 'R', '#ffe9c9', '#ffcf94', '#d99a52', '#a8652a', 'dots', '#fff8ee', '#ffe0b8', '#6b3a10', '#5a4a44', '#352a26', '#ffe0b8', '#e53935', 'tab', 'round', 0],
  ['yumekawa', 'ゆめかわ', 'cute', 'R', '#e0d4ff', '#ffd4f0', '#c9a7ff', '#ff9bd6', 'dots', '#ffffff', '#e8d9ff', '#6a3dbf', '#9a6cf0', '#6d3fd0', '#ffffff', '#ff4081', 'round', 'round', 1],
  ['galaxy', '銀河', 'special', 'SR', '#0b0a2a', '#02010f', '#3b3b9a', '#8b8bff', 'dots', '#e8e6ff', '#9a98ff', '#0b0a2a', '#1a1448', '#08051f', '#d9d7ff', '#ffd54f', 'round', 'sans', 1],
  ['aurora', 'オーロラ', 'future', 'SR', '#0a3a3a', '#2a0a4a', '#4af0c8', '#a0ffe8', 'none', '#e0fff8', '#7af0d0', '#052a2a', '#3a1a6a', '#14082e', '#c8ffee', '#ffeb3b', 'hex', 'sans', 1],
  ['thunder', '雷', 'special', 'SR', '#1a1a2e', '#0a0a14', '#f5e342', '#f5e342', 'grid', '#fffbd0', '#f5e342', '#1a1500', '#2a2a40', '#0d0d1a', '#f5e342', '#ff5252', 'oct', 'sans', 1],
  ['flame', '炎', 'special', 'SR', '#4a0a00', '#1a0300', '#ff6a00', '#ffb000', 'none', '#fff0c8', '#ff9a2e', '#3a0a00', '#6a1000', '#2a0600', '#ffd27a', '#ffee58', 'penta', 'serif', 1],
  ['hanafubuki', '桜吹雪', 'jp', 'SR', '#2a1020', '#12060e', '#ff8fb8', '#ffc2d6', 'dots', '#fff0f6', '#ffb8d2', '#5a0f32', '#4a1830', '#1f0816', '#ffd0e2', '#ff4081', 'penta', 'serif', 1],
  ['wolf', '銀狼', 'cool', 'SR', '#8a95a5', '#3a4350', '#d8dfe8', '#ffffff', 'none', '#ffffff', '#c4ccd8', '#10151c', '#1e242c', '#080b0f', '#e8edf3', '#e53935', 'oct', 'sans', 0],
  ['obsidian', '黒曜', 'cool', 'SR', '#0d0d12', '#000000', '#3a3a52', '#7a7a9a', 'none', '#cfd0e0', '#7e8098', '#000000', '#1a1a24', '#050508', '#cfd0e0', '#ff5252', 'hex', 'sans', 1],
  ['sunrise', '朝焼け', 'nature', 'SR', '#ffd6a5', '#ff8fa3', '#fff1d6', '#ffffff', 'none', '#fffaf0', '#ffe0b8', '#7a2a12', '#c25b78', '#7a2a4a', '#fff0e0', '#c62828', 'round', 'sans', 0],
  ['candy', 'キャンディポップ', 'cute', 'SR', '#ff9ed8', '#7ad7ff', '#ffffff', '#ffffff', 'checker', '#ffffff', '#ffe066', '#d6227a', '#ff4fa8', '#c01a74', '#ffffff', '#3949ab', 'round', 'round', 1],
  ['quantum', '量子', 'future', 'SR', '#05122a', '#000814', '#4cc9f0', '#b8f3ff', 'grid', '#c9f4ff', '#4cc9f0', '#02121f', '#0a1f3d', '#030a18', '#7fe3ff', '#ffd166', 'oct', 'mono', 1],
  ['crossgold', '黄金のクロスギア', 'special', 'SSR', '#2a1f08', '#0a0703', '#d9b45a', '#f5dc8a', 'checker', '#fff3c4', '#c9992e', '#1c1303', '#1d1d22', '#07070a', '#e8ecf2', '#b3261e', 'penta', 'serif', 1],
  ['rainbow', '虹色', 'special', 'SSR', '#ff6b6b', '#b86bff', '#ffffff', '#ffffff', 'none', '#ffffff', '#ffe9a8', '#3a1a6a', '#6a3dbf', '#2a1a6a', '#ffffff', '#e91e63', 'round', 'round', 1],
  ['diamond', 'ダイヤモンド', 'special', 'SSR', '#e8f7ff', '#9fd6f5', '#ffffff', '#ffffff', 'checker', '#ffffff', '#bfe7ff', '#104a73', '#3a86bb', '#1c557f', '#ffffff', '#e53935', 'hex', 'sans', 1],
  ['shogun', '将軍', 'jp', 'SSR', '#e6b84a', '#a87818', '#5a3a08', '#3a1f04', 'wood', '#fff3d0', '#e8c36a', '#2a1204', '#1a0f08', '#050302', '#f5dc8a', '#b3261e', 'penta', 'serif', 1],
  ['void', '虚無', 'special', 'SSR', '#000000', '#0a0a14', '#2a2a3a', '#ffffff', 'none', '#ffffff', '#bbbbbb', '#000000', '#000000', '#111111', '#ffffff', '#ff5252', 'oct', 'mono', 1],
];


// ---- 追加スキン（50種）[id, 名前, 分類, レア, 盤A, 盤B, 線, 枠, 先手1, 先手2, 先手字, 後手1, 後手2, 後手字, 成り色, "素材|模様|枠|飾り|文字|形|書体|発光", 模様色1?, 模様色2?]
type NRow = [string, string, Cat, Rarity, string, string, string, string, string, string, string, string, string, string, string, string, string?, string?];
const NEW_ROWS: NRow[] = [
  ['titanium', 'チタニウム', 'cool', 'N', '#59616b', '#2e343b', '#7b8591', '#c7ced8', '#e4e8ee', '#a9b1bc', '#101419', '#3a4048', '#171a1f', '#d9dfe7', '#ff5a4a', 'metal|hex|plain|bracket|engrave|oct|sans|0'],
  ['copper', '銅板', 'cool', 'N', '#b5683a', '#6b3416', '#e0a074', '#f0c9a2', '#ffd9b8', '#d08a58', '#3a1a08', '#6a3416', '#2a1206', '#ffd9b8', '#ffee58', 'metal|uroko|plain|diamond|engrave|penta|serif|0'],
  ['tuxedo', 'タキシード', 'cool', 'N', '#f4f4f4', '#cfcfcf', '#222222', '#111111', '#ffffff', '#e2e2e2', '#111111', '#1a1a1a', '#000000', '#f4f4f4', '#e53935', 'plastic|check|plain|none|ink|tab|serif|0', '#00000018', '#00000010'],
  ['bronzeage', 'ブロンズ', 'cool', 'N', '#7a5a2c', '#3a2a12', '#c49a54', '#e0b86a', '#f0d9a8', '#b88a40', '#2a1c06', '#4a3414', '#1c1206', '#e8c98a', '#ff7043', 'metal|argyle|wa|diamond|engrave|hex|serif|0'],
  ['bunny', 'うさぎ', 'cute', 'N', '#ffe6f0', '#ffc9dd', '#f3a6c4', '#ff8fb8', '#ffffff', '#ffe3ee', '#c2185b', '#ffb3cf', '#ff7aa8', '#6b0f33', '#e91e63', 'plastic|dot|cute|dots|pop|round|round|0', '#ffffffcc', '#ff9fc2aa'],
  ['starcandy', 'ほしぞら', 'cute', 'N', '#d9e4ff', '#b8c9ff', '#8fa6f0', '#6f86e0', '#ffffff', '#e1e8ff', '#2f45b8', '#6478e0', '#3a4cb8', '#ffffff', '#ff4081', 'plastic|star|cute|star|pop|round|round|0', '#ffffffcc', '#6f86e0aa'],
  ['panda', 'パンダ', 'cute', 'N', '#e8f5e0', '#bfe3a8', '#7fb069', '#2e5d2a', '#ffffff', '#e6e6e6', '#111111', '#222222', '#0a0a0a', '#ffffff', '#e53935', 'plastic|dot|cute|none|pop|round|round|0', '#2e5d2a44', '#2e5d2a33'],
  ['sakuramochi', 'さくらもち', 'cute', 'N', '#fff0f3', '#ffd1dc', '#f2a1b8', '#e08aa6', '#fff7f9', '#ffdbe5', '#9c2a55', '#c0587f', '#8c3555', '#fff0f4', '#c2185b', 'paper|sakura|cute|flower|ink|round|serif|0', '#ffb3c8aa', '#ffffffcc'],
  ['bubbletea', 'タピオカ', 'cute', 'N', '#f1dfc9', '#d8b890', '#b78a5a', '#7a5230', '#fff6e8', '#ead2b0', '#4a2c12', '#6b4a2e', '#3a2616', '#f3e1c4', '#e53935', 'plastic|bubble|cute|dots|pop|round|round|0', '#7a523055', '#ffffffaa'],
  ['nanbu', '南部鉄器', 'jp', 'N', '#2c2f33', '#121416', '#4a5058', '#8a7a5a', '#7b838c', '#4a5058', '#f2e3b8', '#2a2d31', '#0f1113', '#c9b27a', '#e0573a', 'metal|kikko|wa|diamond|gold|hex|serif|0', '#8a7a5a44', '#8a7a5a22'],
  ['washi', '和紙', 'jp', 'N', '#f6efe0', '#e2d4b8', '#a89870', '#6b5a38', '#fffaf0', '#efe2c4', '#2a1a08', '#8a7550', '#5a4a2c', '#fff6e0', '#c62828', 'paper|cloud|wa|none|ink|tab|serif|0', '#a8987066', '#a8987044'],
  ['shadowrealm', '影の国', 'fantasy', 'N', '#1c1230', '#08040f', '#4a3a78', '#8f7bd8', '#cbbff0', '#8a78c8', '#120a26', '#2a1c48', '#0c0618', '#cbbff0', '#ffd54f', 'gem|cloud|crystal|star|neon|oct|serif|1', '#8f7bd844', '#8f7bd833'],
  ['mana', 'マナの泉', 'fantasy', 'N', '#0f3a4a', '#06202c', '#2fb7c8', '#7fe8f0', '#d9fbff', '#8fe0ec', '#053a46', '#0c4a5c', '#052a38', '#a8f4ff', '#ffd54f', 'glass|bubble|crystal|dots|neon|round|sans|1', '#7fe8f066', '#7fe8f033'],
  ['matrix', 'マトリクス', 'future', 'N', '#021a0a', '#000a04', '#0fa83c', '#39ff7a', '#06240f', '#031207', '#39ff7a', '#0a1a24', '#030a10', '#7dd3fc', '#ffee58', 'plastic|circuit|neon|circuit|neon|tab|mono|1', '#39ff7a55', '#39ff7a33'],
  ['arcade', 'アーケード', 'future', 'N', '#14052e', '#07021a', '#ff2bd6', '#2bf0ff', '#1a0a3a', '#0b0422', '#ffe45e', '#0a2a3a', '#041420', '#ff6bd6', '#ffffff', 'plastic|grid|neon|bracket|neon|tab|mono|1', '#ff2bd655', '#2bf0ff44'],
  ['snowfield', '雪原', 'nature', 'N', '#eef6ff', '#cfe3f6', '#9ec0dc', '#6f9bc4', '#ffffff', '#e6f0fb', '#244a70', '#56789a', '#32506c', '#ffffff', '#e53935', 'paper|snow|plain|dots|ink|hex|sans|0', '#6f9bc466', '#9ec0dc55'],
  ['platinum', 'プラチナ', 'cool', 'R', '#c8ced6', '#7d8590', '#eef1f5', '#ffffff', '#ffffff', '#d5dbe3', '#12161b', '#4b525b', '#1c2026', '#eef1f5', '#d32f2f', 'metal|marble|gold|bracket|engrave|penta|serif|0', '#ffffff66', '#ffffff44'],
  ['rosegold', 'ローズゴールド', 'cool', 'R', '#c98a82', '#7a4540', '#f0b9b0', '#ffd6cf', '#ffe6e0', '#e2a39a', '#4a1f1a', '#6a3a36', '#2a1210', '#ffd6cf', '#ffee58', 'metal|facet|gold|diamond|engrave|oct|serif|0', '#ffffff33', '#00000022'],
  ['pearl', '真珠', 'cool', 'R', '#f8f4ee', '#e1d6cc', '#c9b8a8', '#e8d9c4', '#ffffff', '#efe6dc', '#4a3a2a', '#8a7c70', '#574c43', '#ffffff', '#c62828', 'gem|bubble|gold|dots|ink|round|serif|0', '#c9b8a866', '#ffffffcc'],
  ['hearts', 'ハートポップ', 'cute', 'R', '#ffd1e0', '#ff9fc0', '#ff6fa0', '#ffffff', '#fff0f6', '#ffc0d8', '#d81b60', '#e03a7c', '#a8104a', '#ffffff', '#ffee58', 'plastic|heart|cute|dots|pop|round|round|0', '#ffffffaa', '#d81b6055'],
  ['icecream', 'アイスクリーム', 'cute', 'R', '#fff3d6', '#ffd6e8', '#f4b6c8', '#9ed8e8', '#fffdf5', '#ffe3ef', '#7a3a2a', '#7ccfe3', '#3aa6c4', '#06323f', '#ff4081', 'plastic|dot|cute|dots|pop|round|round|0', '#9ed8e888', '#ff9fc277'],
  ['nishijin', '西陣織', 'jp', 'R', '#7a1830', '#3c0a18', '#e0b24a', '#e0b24a', '#fff0d0', '#e6c26a', '#4a0f1e', '#5a1224', '#2a0610', '#f0cf7a', '#ffee58', 'paper|asanoha|wa|diamond|gold|penta|serif|0', '#e0b24a99', '#f6d98a66'],
  ['indigo', '藍染', 'jp', 'R', '#1c3a6e', '#0c1c3a', '#7aa0e0', '#e8eefc', '#f4f8ff', '#bdd0f0', '#0c1c3a', '#1e3f7a', '#0a1a40', '#e8eefc', '#ff7043', 'paper|asanoha|wa|none|ink|tab|serif|0', '#e8eefc40', '#7aa0e044'],
  ['elven', 'エルフの森', 'fantasy', 'R', '#1c4a2a', '#0b2414', '#5fbf7a', '#d6f0a0', '#eaffd6', '#a8dc8a', '#123a1c', '#14401f', '#082410', '#d6f0a0', '#ffd54f', 'wood|maple|crystal|flower|gold|hex|serif|1', '#d6f0a044', '#5fbf7a44'],
  ['stardust', '星屑', 'fantasy', 'R', '#241a4a', '#0e0820', '#8f7bff', '#ffe08a', '#f0ecff', '#b8acf5', '#1a1040', '#2e2060', '#120a30', '#ffe08a', '#ffd54f', 'glass|star|crystal|star|neon|round|sans|1', '#ffe08a55', '#8f7bff44'],
  ['vapor', 'ヴェイパー', 'future', 'R', '#ff9ad5', '#7ad7ff', '#ffffff', '#c9a0ff', '#fff0fb', '#ffc2ec', '#5b2a9e', '#6a3fb8', '#3a1c80', '#fff0fb', '#ffee58', 'glass|check|crystal|diamond|pop|tab|round|1', '#ffffff55', '#ffffff33'],
  ['laser', 'レーザーグリッド', 'future', 'R', '#0a0a1f', '#02020a', '#ff3b6b', '#ff3b6b', '#14143a', '#080820', '#ffd0dc', '#2a0a14', '#10040a', '#ff7a9a', '#ffe066', 'plastic|grid|neon|circuit|neon|oct|mono|1', '#ff3b6b66', '#ff3b6b33'],
  ['momiji', '紅葉', 'nature', 'R', '#b33a1a', '#5a1a08', '#ffb36b', '#ffd89a', '#fff0d8', '#f0b47a', '#5a1a08', '#7a2a10', '#3a1206', '#ffd89a', '#ffee58', 'lacquer|maple|wa|flower|ink|penta|serif|0', '#ffd89a55', '#ff8a4a44'],
  ['toybox', 'おもちゃ箱', 'pop', 'R', '#ffd54f', '#ff8a65', '#ffffff', '#1e88e5', '#ffffff', '#fff3c0', '#d32f2f', '#1e88e5', '#0d47a1', '#ffeb3b', '#ffee58', 'plastic|check|cute|dots|pop|tab|round|0', '#ffffff55', '#ffffff33'],
  ['champagne', 'シャンパンクラウン', 'cool', 'SR', '#2a2418', '#0e0b06', '#a89460', '#f3e0a8', '#fff6dc', '#e0c27c', '#2a1c04', '#1b1810', '#08060a', '#f3e0a8', '#c62828', 'metal|argyle|gold|bracket|gold|penta|serif|1', '#f3e0a833', '#f3e0a822'],
  ['royalvelvet', 'ロイヤルベルベット', 'cool', 'SR', '#3a1058', '#14041f', '#b88af0', '#e8c36a', '#f3e6ff', '#c8a6f0', '#2a0a44', '#2a0a48', '#0e0220', '#e8c36a', '#ffd54f', 'lacquer|argyle|gold|diamond|gold|oct|serif|1', '#e8c36a33', '#b88af033'],
  ['cupcake', 'カップケーキ', 'cute', 'SR', '#ffe6ee', '#ffc4d6', '#ff9bbd', '#8b5a3c', '#fff8fb', '#ffd0e0', '#8b2a55', '#a0643c', '#6b3f22', '#fff0e0', '#e91e63', 'plastic|dot|cute|flower|pop|round|round|0', '#ffffffaa', '#ff9bbd77'],
  ['rainbowmilk', '虹ミルク', 'cute', 'SR', '#fff0fb', '#e8f6ff', '#d0b8f0', '#ff9bd6', '#ffffff', '#f3ecff', '#6a3dbf', '#7ad7ff', '#5aa0ff', '#0a2a5c', '#ff4081', 'glass|cloud|cute|star|pop|round|round|1', '#ffb3e6aa', '#a0d8ff99'],
  ['maki', '蒔絵', 'jp', 'SR', '#16110c', '#060403', '#8a6a2a', '#e6c36a', '#241a10', '#0c0804', '#f0cf7a', '#0e0a06', '#030201', '#e6c36a', '#ff7043', 'lacquer|seigaiha|wa|diamond|gold|penta|serif|1', '#e6c36a77', '#e6c36a44'],
  ['kiriko', '江戸切子', 'jp', 'SR', '#0c2a5a', '#041230', '#5a8ae0', '#bcd4ff', '#e8f1ff', '#8fb4f0', '#08204a', '#0e3a80', '#041a44', '#bcd4ff', '#ffd54f', 'glass|facet|crystal|diamond|ink|oct|serif|1', '#bcd4ff55', '#5a8ae044'],
  ['kutani', '九谷焼', 'jp', 'SR', '#f6f0e0', '#e6dcc4', '#a8641c', '#1e5a3c', '#fffdf4', '#f0e6cc', '#7a1c1c', '#1e5a3c', '#0e3220', '#f6e6a8', '#c62828', 'lacquer|kikko|wa|dots|ink|round|serif|0', '#7a1c1c55', '#1e5a3c55'],
  ['frostqueen', '氷晶の女王', 'fantasy', 'SR', '#cdeeff', '#7ab8e8', '#ffffff', '#e8fbff', '#ffffff', '#d4f0ff', '#0a4a78', '#2a6aa8', '#123e70', '#e8fbff', '#e53935', 'gem|facet|crystal|star|ink|hex|serif|1', '#ffffff77', '#7ab8e855'],
  ['arcane', '秘術', 'fantasy', 'SR', '#2a0a4a', '#0e0220', '#c060ff', '#ffd54f', '#f2e0ff', '#b88af0', '#2a0a4a', '#3a0a6a', '#14022e', '#ffd54f', '#ffee58', 'gem|asanoha|crystal|star|gold|oct|serif|1', '#c060ff55', '#ffd54f44'],
  ['synthwave', 'シンセウェイブ', 'future', 'SR', '#2a0a4a', '#ff3d8a', '#ffd0ff', '#2bf0ff', '#1a0a3a', '#2a0a50', '#ffd0ff', '#ff3d8a', '#a0105a', '#ffffff', '#ffee58', 'glass|stripe|neon|bracket|neon|tab|mono|1', '#2bf0ff55', '#ff3d8a44'],
  ['matsuri', '夏祭り', 'nature', 'SR', '#1c1a3a', '#0a0818', '#ff6a5a', '#ffd54f', '#fff0d8', '#ff8a65', '#5a1208', '#1a1840', '#08061c', '#ffd54f', '#ffee58', 'paper|star|wa|star|gold|round|serif|1', '#ffd54f66', '#ff6a5a55'],
  ['sushi', 'お寿司', 'pop', 'SR', '#fff5e0', '#e8d8b8', '#c9b48a', '#2a2a2a', '#ffffff', '#f3ead8', '#d32f2f', '#1a1a1a', '#050505', '#ff8a65', '#ffee58', 'paper|seigaiha|cute|dots|pop|tab|round|0', '#c9b48a66', '#d32f2f44'],
  ['blackdiamond', 'ブラックダイヤ', 'cool', 'SSR', '#0a0a10', '#000000', '#4a4a66', '#e8ecff', '#2a2a3a', '#0a0a12', '#f4f6ff', '#ffffff', '#cfd6f0', '#0a0a12', '#ff5252', 'gem|facet|crystal|diamond|gold|hex|serif|1', '#e8ecff22', '#7a7aa033'],
  ['goldleaf', '金箔', 'cool', 'SSR', '#f0d27a', '#a8761a', '#7a5410', '#fff1b8', '#fff8d8', '#f0c85a', '#4a2c02', '#2a1c06', '#0a0602', '#ffe08a', '#b3261e', 'metal|marble|gold|bracket|gold|penta|serif|1', '#fff1b8aa', '#7a541088'],
  ['raden', '螺鈿', 'jp', 'SSR', '#0e0a14', '#030206', '#6a5a9a', '#d8c8ff', '#f0e8ff', '#a8d8f0', '#140a24', '#140a24', '#05020c', '#c8f0e0', '#ff8a65', 'gem|uroko|wa|diamond|gold|penta|serif|1', '#a8d8f066', '#d8c8ff55'],
  ['dragonfire', '竜炎', 'fantasy', 'SSR', '#3a0600', '#120200', '#ff6a00', '#ffb000', '#fff0c8', '#ff9a2e', '#3a0a00', '#4a0a00', '#1a0300', '#ffd27a', '#ffee58', 'lacquer|uroko|gold|bracket|gold|oct|serif|1', '#ff6a0066', '#ffb00055'],
  ['angel', '天使', 'fantasy', 'SSR', '#fffaf0', '#f0e6d0', '#e8d4a0', '#ffe08a', '#ffffff', '#fff0c8', '#6a4a0a', '#e8d8b0', '#c0a868', '#4a3406', '#e53935', 'gem|cloud|gold|flower|gold|round|serif|1', '#ffe08a88', '#ffffffaa'],
  ['cosmos', '宇宙の王', 'fantasy', 'SSR', '#05061a', '#000008', '#3a4a9a', '#9ad0ff', '#dbe8ff', '#7a9af0', '#050a30', '#0a1040', '#02051a', '#9ad0ff', '#ffd54f', 'glass|star|crystal|star|neon|oct|sans|1', '#ffffff77', '#9ad0ff55'],
  ['phoenix', '不死鳥', 'fantasy', 'SSR', '#4a0a14', '#1a0206', '#ff5a3a', '#ffd54f', '#fff0c0', '#ff8a3a', '#3a0606', '#5a0a10', '#200206', '#ffd54f', '#ffee58', 'metal|cloud|gold|diamond|gold|penta|serif|1', '#ff8a3a66', '#ffd54f55'],
  ['sakuraemperor', '桜帝', 'nature', 'SSR', '#2a0a1c', '#0e0208', '#ff9bc0', '#ffd6e6', '#fff0f6', '#ffb8d2', '#6a0f3a', '#3a0a28', '#14020e', '#ffd6e6', '#ff4081', 'lacquer|sakura|wa|flower|gold|penta|serif|1', '#ffb8d288', '#ffffff55'],
  ['cyberqueen', 'サイバークイーン', 'future', 'SSR', '#10002a', '#04000e', '#c040ff', '#ff40d0', '#2a0a4a', '#12022a', '#ff9bf0', '#00203a', '#000a18', '#40f0ff', '#ffee58', 'gem|hex|neon|circuit|neon|oct|mono|1', '#c040ff66', '#40f0ff55'],
];

// 既存50種の作り直し: "素材|模様|枠|飾り|文字"（色と形は元のまま、質感・模様・装飾を足して立体的にする）
const OLD_EXT: Record<string, string> = {
  cg: 'metal|carbon|gold|bracket|gold', kaya: 'wood|wood|wa|none|engrave', ebony: 'wood|wood|wa|diamond|gold', tsuge: 'wood|wood|wa|none|engrave',
  sakura: 'lacquer|sakura|wa|flower|ink', tatami: 'paper|grid|plain|none|ink', mono: 'plastic|check|plain|none|ink', steel: 'metal|hex|plain|bracket|engrave',
  navy: 'lacquer|asanoha|gold|diamond|gold', carbon: 'metal|carbon|plain|none|ink', strawberry: 'plastic|dot|cute|dots|pop', soda: 'glass|bubble|cute|dots|pop',
  matcha: 'plastic|cloud|cute|flower|ink', pudding: 'plastic|dot|cute|dots|pop', forest: 'stone|cloud|plain|none|engrave', ocean: 'glass|seigaiha|plain|none|ink',
  sand: 'stone|dot|plain|none|engrave', snow: 'paper|snow|plain|dots|ink', sunset: 'plastic|cloud|plain|none|ink', blueprint: 'plastic|grid|neon|circuit|ink',
  gold: 'metal|argyle|gold|bracket|gold', neon: 'plastic|circuit|neon|circuit|neon', hologram: 'glass|hex|neon|circuit|neon', cyber: 'plastic|circuit|neon|circuit|neon',
  plasma: 'gem|star|neon|star|neon', ice: 'gem|facet|crystal|diamond|ink', ruby: 'gem|facet|gold|diamond|gold', emerald: 'gem|facet|gold|diamond|gold',
  sapphire: 'gem|facet|gold|diamond|gold', amber: 'wood|wood|wa|none|gold', sumi: 'paper|marble|wa|none|ink', urushi: 'lacquer|seigaiha|wa|diamond|gold',
  macaron: 'plastic|dot|cute|dots|ink', neko: 'plastic|paw|cute|dots|pop', yumekawa: 'glass|star|cute|star|pop', galaxy: 'glass|star|crystal|star|neon',
  aurora: 'glass|cloud|crystal|none|neon', thunder: 'metal|circuit|neon|circuit|neon', flame: 'lacquer|uroko|gold|bracket|gold', hanafubuki: 'lacquer|sakura|wa|flower|gold',
  wolf: 'metal|carbon|plain|bracket|engrave', obsidian: 'stone|facet|crystal|diamond|ink', sunrise: 'plastic|cloud|plain|none|ink', candy: 'plastic|stripe|cute|dots|pop',
  quantum: 'glass|hex|neon|circuit|neon', crossgold: 'metal|argyle|gold|bracket|gold', rainbow: 'glass|star|crystal|star|pop', diamond: 'gem|facet|crystal|diamond|ink',
  shogun: 'lacquer|asanoha|wa|diamond|gold', void: 'glass|marble|crystal|none|neon',
};
/** 標準スキン「クロスギア」は、ブラック×クロームシルバー×シャンパンゴールドの高級デザインに作り直す（IDは維持） */
const CG_REDESIGN = {
  board: { a: '#1b1d23', b: '#07080b', line: '#4a4637', frame: '#d9c28a' },
  b: ['#fbfcfe', '#a7b0bd', '#0b0d12'] as [string, string, string],
  w: ['#2c2f37', '#08090c', '#ecd69c'] as [string, string, string],
  promo: '#b3261e',
};

const toHex8 = (hex: string, a: number): string => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}`;
const lum = (hex: string): number => { const n = parseInt(hex.slice(1, 7), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
const OLD_PAT: Record<Pat, PatKey> = { none: 'none', wood: 'wood', checker: 'check', dots: 'dot', grid: 'grid' };

function parseExt(spec: string, board: Skin['board'], patC?: [string, string]): Ext {
  const [mat, pat, frame, orn, glyph] = spec.split('|');
  const dark = lum(board.a) < 0.45;
  const auto: [string, string] = dark ? [toHex8('#ffffff', 0.07), toHex8(board.frame, 0.13)] : [toHex8('#000000', 0.07), toHex8(board.line, 0.16)];
  return { mat: mat as Mat, pat: pat as PatKey, patC: patC ?? auto, frame: frame as Frame, orn: orn as OrnKey, glyph: glyph as Glyph };
}

const OLD_SKINS: Skin[] = ROWS.map((r) => {
  const base: Skin = {
    id: r[0], name: r[1], cat: r[2], rarity: r[3],
    board: { a: r[4], b: r[5], line: r[6], frame: r[7], pat: r[8], bg: r[0] === 'rainbow' ? 'linear-gradient(135deg,#ff6b6b,#ffd93d,#6bff95,#4dd2ff,#b86bff)' : undefined },
    b: [r[9], r[10], r[11]], w: [r[12], r[13], r[14]], promo: r[15], shape: r[16], font: r[17], glow: r[18] === 1,
    ext: undefined as unknown as Ext,
  };
  if (r[0] === 'cg') { // 標準スキンの作り直し
    base.board = { ...base.board, ...CG_REDESIGN.board };
    base.b = CG_REDESIGN.b; base.w = CG_REDESIGN.w; base.promo = CG_REDESIGN.promo; base.font = 'serif';
  }
  const spec = OLD_EXT[r[0]] ?? 'plastic|none|plain|none|ink';
  base.ext = parseExt(spec, base.board, r[0] === 'cg' ? ['#ffffff12', '#00000055'] : undefined);
  if (base.ext.pat === 'none' && r[8] !== 'none') base.ext.pat = OLD_PAT[r[8]];
  return base;
});

const NEW_SKINS: Skin[] = NEW_ROWS.map((r) => {
  const [mat, pat, frame, orn, glyph, shape, font, glow] = r[15].split('|');
  const board = { a: r[4], b: r[5], line: r[6], frame: r[7], pat: 'none' as Pat };
  return {
    id: r[0], name: r[1], cat: r[2], rarity: r[3], board,
    b: [r[8], r[9], r[10]], w: [r[11], r[12], r[13]], promo: r[14], shape: shape as Shape, font: font as Font, glow: glow === '1',
    ext: parseExt(`${mat}|${pat}|${frame}|${orn}|${glyph}`, board, r[16] && r[17] ? [r[16], r[17]] : undefined),
  };
});

export const SKINS: Skin[] = [...OLD_SKINS, ...NEW_SKINS];
export const skinById = (id: string): Skin => SKINS.find((s) => s.id === id) ?? SKINS[0];

// ---- 見た目の組み立て ----
const MAT: Record<Mat, { spec: number; grain: string; thick: number }> = {
  wood: { spec: 0.16, thick: 1.0, grain: 'repeating-linear-gradient(96deg, rgba(90,50,10,.13) 0 1px, transparent 1px 3.5px)' },
  lacquer: { spec: 0.4, thick: 1.2, grain: 'linear-gradient(transparent, transparent)' },
  metal: { spec: 0.36, thick: 1.1, grain: 'repeating-linear-gradient(90deg, rgba(255,255,255,.06) 0 1px, rgba(0,0,0,.04) 1px 2px)' },
  gem: { spec: 0.46, thick: 1.3, grain: 'conic-gradient(from 25deg at 32% 28%, rgba(255,255,255,.38), transparent 22%, rgba(255,255,255,.18) 48%, transparent 70%, rgba(255,255,255,.26))' },
  paper: { spec: 0.1, thick: 0.7, grain: 'radial-gradient(rgba(0,0,0,.07) .6px, transparent .8px) 0 0 / 3px 3px' },
  plastic: { spec: 0.3, thick: 1.1, grain: 'linear-gradient(transparent, transparent)' },
  glass: { spec: 0.5, thick: 1.2, grain: 'linear-gradient(115deg, transparent 38%, rgba(255,255,255,.22) 44%, transparent 52%)' },
  stone: { spec: 0.2, thick: 1.0, grain: 'radial-gradient(rgba(0,0,0,.13) .8px, transparent 1px) 0 0 / 4px 4px, radial-gradient(rgba(255,255,255,.15) .8px, transparent 1px) 2px 2px / 5px 5px' },
};
const GLYPH: Record<Glyph, { b: string; w: string }> = {
  ink: { b: '0 .15cqw 0 rgba(255,255,255,.3)', w: '0 .15cqw 0 rgba(0,0,0,.55)' },
  engrave: { b: '0 -.14cqw 0 rgba(0,0,0,.4), 0 .22cqw 0 rgba(255,255,255,.5)', w: '0 -.14cqw 0 rgba(0,0,0,.65), 0 .22cqw 0 rgba(255,255,255,.2)' },
  gold: { b: '0 .18cqw 0 rgba(0,0,0,.55), 0 0 .9cqw rgba(255,214,120,.5)', w: '0 .18cqw 0 rgba(0,0,0,.7), 0 0 1cqw rgba(255,214,120,.6)' },
  neon: { b: '0 0 .8cqw currentColor, 0 0 2cqw currentColor', w: '0 0 .8cqw currentColor, 0 0 2cqw currentColor' },
  pop: { b: '.3cqw 0 0 #fff, -.3cqw 0 0 #fff, 0 .3cqw 0 #fff, 0 -.3cqw 0 #fff', w: '.3cqw 0 0 rgba(0,0,0,.55), -.3cqw 0 0 rgba(0,0,0,.55), 0 .3cqw 0 rgba(0,0,0,.55), 0 -.3cqw 0 rgba(0,0,0,.55)' },
};
const FRAME: Record<Frame, { w: number; glow: boolean }> = {
  plain: { w: 2, glow: false }, gold: { w: 3, glow: false }, wa: { w: 4, glow: false }, neon: { w: 2, glow: true }, cute: { w: 4, glow: false }, crystal: { w: 3, glow: true },
};
const dark = (c: string, pct = 55): string => `color-mix(in srgb, ${c} ${pct}%, black)`;

function boardBackground(s: Skin): string {
  const { board: b, ext } = s;
  const layers = ['radial-gradient(120% 90% at 14% 0%, rgba(255,255,255,.16), transparent 58%)'];
  if (ext.pat === 'wood') layers.push('repeating-linear-gradient(92deg, rgba(0,0,0,.07) 0 2px, transparent 2px 8px)', 'repeating-linear-gradient(88deg, rgba(255,255,255,.05) 0 1px, transparent 1px 5px)');
  else if (ext.pat !== 'none') {
    const p = pattern(ext.pat, ext.patC![0], ext.patC![1]);
    if (p) layers.push(`${p.image} 0 0 / ${p.size}% ${p.size}%`);
  }
  layers.push(b.bg ?? `linear-gradient(135deg, ${b.a}, ${b.b})`);
  return layers.join(', ');
}

/** 盤のスキンと駒のスキンから、画面全体に当てる CSS 変数を作る */
export function skinVars(board: Skin, piece: Skin): CSSProperties {
  const bf = FRAME[board.ext.frame];
  const m = MAT[piece.ext.mat];
  const spec = (a: number) => `linear-gradient(135deg, rgba(255,255,255,${a}) 0%, rgba(255,255,255,0) 46%)`;
  const face = (c: [string, string, string]) => `${spec(m.spec)}, ${m.grain}, linear-gradient(160deg, ${c[0]}, ${c[1]} 78%)`;
  const g = GLYPH[piece.ext.glyph];
  const v: Record<string, string> = {
    '--board-bg': boardBackground(board), '--board-line': board.board.line, '--board-frame': board.board.frame,
    '--board-side': dark(board.board.frame, 38), '--bframe-w': `${bf.w}px`, '--board-inner': `${board.board.frame}88`,
    '--board-glow': bf.glow ? `0 0 14px ${board.board.frame}88, inset 0 0 12px ${board.board.frame}33` : 'none',
    '--orn': ornament(board.ext.orn, board.board.frame) ?? 'none',
    '--pface-b': face(piece.b), '--pface-w': face(piece.w),
    '--pside-b': dark(piece.b[1], 52), '--pside-w': `color-mix(in srgb, ${piece.w[1]} 72%, ${piece.w[2]})`,
    '--pbf': piece.b[2], '--pwf': piece.w[2], '--promo': piece.promo, '--shape': SHAPES[piece.shape], '--pfont': FONTS[piece.font],
    '--thick': `${m.thick}cqw`, '--gsh-b': g.b, '--gsh-w': g.w,
    '--pglowb': piece.glow ? `drop-shadow(0 0 3px ${piece.b[2]})` : 'none', '--pgloww': piece.glow ? `drop-shadow(0 0 3px ${piece.w[2]})` : 'none',
  };
  return v as CSSProperties;
}

// ---- ガチャ ----
export const COST_ONE = 100;
export const COST_TEN = 900;
const WEIGHT: Record<Rarity, number> = { N: 55, R: 28, SR: 13, SSR: 4 };
/** 持っている駒と重複したときに戻ってくるコイン */
export const REFUND: Record<Rarity, number> = { N: 20, R: 50, SR: 120, SSR: 300 };
export const RARITY_COLOR: Record<Rarity, string> = { N: '#9aa5b4', R: '#5fb0ff', SR: '#c58bff', SSR: '#ffd54f' };

export function rollSkin(rand: () => number, minRarity?: Rarity): Skin {
  const order: Rarity[] = ['N', 'R', 'SR', 'SSR'];
  const allowed = order.slice(minRarity ? order.indexOf(minRarity) : 0);
  const total = allowed.reduce((s, r) => s + WEIGHT[r], 0);
  let x = rand() * total;
  let rarity = allowed[0];
  for (const r of allowed) { if ((x -= WEIGHT[r]) < 0) { rarity = r; break; } }
  const pool = SKINS.filter((s) => s.rarity === rarity);
  return pool[Math.floor(rand() * pool.length)];
}
