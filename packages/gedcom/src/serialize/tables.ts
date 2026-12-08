/**
 * Cross-version projection and spelling tables used by the serializers.
 * See the Serialization section of the README for the rules.
 */

import type { NameTypeEnum } from '../enumerations';

/** GEDCOM 5.5.1 media-type to MULTIMEDIA_FORMAT mapping (reverse table). */
export const MEDIA_TYPE_TO_551: ReadonlyMap<string, string> = new Map([
  ['image/bmp', 'bmp'],
  ['image/gif', 'gif'],
  ['image/jpeg', 'jpg'],
  ['image/tiff', 'tif'],
  ['image/x-tiff', 'tif'],
  ['audio/wav', 'wav'],
  ['audio/x-wav', 'wav'],
  ['audio/vnd.wave', 'wav'],
  // The GEDCOM 5.5.5 format spellings JPEG and TIFF name the same
  // formats as the 5.5.1 JPG and TIF (5.5.5 p.94–95 keeps both
  // spellings precisely so old readers can map them); they project onto
  // the 5.5.1 equivalents instead of being dropped.
  ['jpeg', 'jpg'],
  ['tiff', 'tif'],
]);

/** BCP 47 primary subtag to the 5.5.1 LANGUAGE_ID name. */
export const LANGUAGE_TO_551: ReadonlyMap<string, string> = new Map([
  ['af', 'Afrikaans'],
  ['sq', 'Albanian'],
  ['ang', 'Anglo-Saxon'],
  ['ca', 'Catalan'],
  ['cs', 'Czech'],
  ['da', 'Danish'],
  ['nl', 'Dutch'],
  ['en', 'English'],
  ['eo', 'Esperanto'],
  ['et', 'Estonian'],
  ['fo', 'Faroese'],
  ['fi', 'Finnish'],
  ['fr', 'French'],
  ['de', 'German'],
  ['haw', 'Hawaiian'],
  ['hu', 'Hungarian'],
  ['is', 'Icelandic'],
  ['id', 'Indonesian'],
  ['it', 'Italian'],
  ['lv', 'Latvian'],
  ['lt', 'Lithuanian'],
  ['nv', 'Navaho'],
  ['no', 'Norwegian'],
  ['nb', 'Norwegian'],
  ['nn', 'Norwegian'],
  ['pl', 'Polish'],
  ['pt', 'Portuguese'],
  ['ro', 'Romanian'],
  ['sh', 'Serbo_Croa'],
  ['sk', 'Slovak'],
  ['sl', 'Slovene'],
  ['es', 'Spanish'],
  ['sv', 'Swedish'],
  ['tr', 'Turkish'],
  ['wen', 'Wendic'],
  ['hsb', 'Wendic'],
  ['dsb', 'Wendic'],
  ['am', 'Amharic'],
  ['ar', 'Arabic'],
  ['hy', 'Armenian'],
  ['as', 'Assamese'],
  ['be', 'Belorusian'],
  ['bn', 'Bengali'],
  ['bg', 'Bulgarian'],
  ['my', 'Burmese'],
  ['yue', 'Cantonese'],
  ['cu', 'Church-Slavic'],
  ['ka', 'Georgian'],
  ['el', 'Greek'],
  ['gu', 'Gujarati'],
  ['he', 'Hebrew'],
  ['hi', 'Hindi'],
  ['ja', 'Japanese'],
  ['kn', 'Kannada'],
  ['km', 'Khmer'],
  ['ko', 'Korean'],
  ['lo', 'Lao'],
  ['mk', 'Macedonian'],
  ['ml', 'Malayalam'],
  ['zh', 'Mandarin'],
  ['mr', 'Marathi'],
  ['ne', 'Nepali'],
  ['or', 'Oriya'],
  ['pa', 'Panjabi'],
  ['fa', 'Persian'],
  ['ru', 'Russian'],
  ['sa', 'Sanskrit'],
  ['sr', 'Serb'],
  ['tl', 'Tagalog'],
  ['ta', 'Tamil'],
  ['te', 'Telugu'],
  ['th', 'Thai'],
  ['bo', 'Tibetan'],
  ['uk', 'Ukrainian'],
  ['ur', 'Urdu'],
  ['vi', 'Vietnamese'],
  ['yi', 'Yiddish'],
]);

// Cross-version projection tables: the 5.5.1 phonetic/romanized methods and
// the 7.0 TRAN languages name the same five writing systems; associations and
// source-event roles are free text in 5.5.1, so the 7.0 enums are spelled out.
export const METHOD_TO_LANGUAGE_70 = new Map<string, string>([
  ['kana', 'ja-Kana'],
  ['hangul', 'ko-Hang'],
  ['pinyin', 'zh-Latn'],
  ['romaji', 'ja-Latn'],
  ['wadegiles', 'zh-Latn-wadegile'],
]);

export const LANGUAGE_TO_METHOD_551 = new Map<string, string>([
  ['ja-kana', 'kana'],
  ['ko-hang', 'hangul'],
  ['zh-latn', 'pinyin'],
  ['ja-latn', 'romaji'],
  ['zh-latn-wadegile', 'wadegiles'],
]);

/** The 5.5.1 age keyword → 7.0 numeric bound projection (see the
 *  AgeStructure payload in primitives.ts); the keyword itself is kept in
 *  the PHRASE (see emitAge). */
export const AGE_KEYWORD_TO_70: Readonly<Record<'CHILD' | 'INFANT' | 'STILLBORN', string>> = {
  CHILD: '< 8y',
  INFANT: '< 1y',
  STILLBORN: '0y',
};

/**
 * The 7.0 NAME-TYPE spelling → 5.5.1 NAME_TYPE spelling. The five
 * shared values use the lowercase 5.5.1 spelling (GEDCOM 5.5.1 §2 p.56);
 * OTHER and PROFESSIONAL have no enum value there and are written as
 * user-defined 5.5.1 values. A phrase-bearing OTHER is written as its
 * phrase instead of the bare `other` (see emitNameType).
 */
export const NAME_TYPE_TO_551: Readonly<Partial<Record<NameTypeEnum, string>>> = {
  AKA: 'aka',
  BIRTH: 'birth',
  IMMIGRANT: 'immigrant',
  MAIDEN: 'maiden',
  MARRIED: 'married',
  OTHER: 'other',
  PROFESSIONAL: 'professional',
};

export const ROLE_TO_RELA_551 = new Map<string, string>([
  ['CHIL', 'Child'],
  ['CLERGY', 'Clergy'],
  ['FATH', 'Father'],
  ['FRIEND', 'Friend'],
  ['GODP', 'Godparent'],
  ['HUSB', 'Husband'],
  ['MOTH', 'Mother'],
  ['MULTIPLE', 'Multiple-birth sibling'],
  ['NGHBR', 'Neighbor'],
  ['OFFICIATOR', 'Officiator'],
  ['PARENT', 'Parent'],
  ['SPOU', 'Spouse'],
  ['WIFE', 'Wife'],
  ['WITN', 'Witness'],
  ['OTHER', 'Other'],
]);
