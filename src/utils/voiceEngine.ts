/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type VoiceStyle = 'africaine' | 'standard';

export interface SpeakOptions {
  langHint?: string;
  voiceStyle?: VoiceStyle;
  forceFrenchVoice?: boolean;
  rate?: number;
  pitch?: number;
  onEnd?: () => void;
  onError?: (errorMsg?: string) => void;
  onVoiceNotFound?: (message: string) => void;
}

export interface ResolvedVoicePlan<T = SpeechSynthesisVoice> {
  langCode: string;
  targetLangCode: string;
  languageLabel: string;
  selectedVoice: T | null;
  isFrench: boolean;
  isStandardIntl: boolean;
  isLocalAfrican: boolean;
  noFrenchVoiceFound: boolean;
  noNativeVoiceFound: boolean;
  usedFallbackVoice: boolean;
  warningMessage?: string;
}

export interface MappedLanguageInfo {
  code: string;
  label: string;
  isFrench: boolean;
  isStandardIntl: boolean;
  isLocalAfrican: boolean;
}

const STANDARD_BCP47_PATTERNS: Array<{
  code: string;
  label: string;
  isFrench?: boolean;
  isStandardIntl?: boolean;
  isLocalAfrican?: boolean;
  exactTokens: string[];
  prefixTokens: string[];
  includesTokens: string[];
}> = [
  {
    code: 'fr-FR',
    label: 'français',
    isFrench: true,
    isStandardIntl: true,
    exactTokens: ['fr', 'fra', 'fre', 'french'],
    prefixTokens: ['fr-', 'fr_'],
    includesTokens: ['français', 'francais', 'french'],
  },
  {
    code: 'en-US',
    label: 'anglais',
    isStandardIntl: true,
    exactTokens: ['en', 'eng', 'english'],
    prefixTokens: ['en-', 'en_'],
    includesTokens: ['anglais', 'english'],
  },
  {
    code: 'pt-PT',
    label: 'portugais',
    isStandardIntl: true,
    exactTokens: ['pt', 'por', 'portuguese'],
    prefixTokens: ['pt-', 'pt_'],
    includesTokens: ['portugais', 'português', 'portugues', 'portuguese'],
  },
  {
    code: 'es-ES',
    label: 'espagnol',
    isStandardIntl: true,
    exactTokens: ['es', 'esp', 'spa', 'spanish'],
    prefixTokens: ['es-', 'es_'],
    includesTokens: ['espagnol', 'español', 'spanish'],
  },
  {
    code: 'shu',
    label: 'arabe tchadien',
    isLocalAfrican: true,
    exactTokens: ['shu', 'arabe tchadien', 'arabe tchadien (choa)', 'arabe choa', 'arabe véhiculaire du tchad'],
    prefixTokens: ['shu-', 'shu_'],
    includesTokens: ['arabe tchadien', 'arabe choa', 'arabiya tchadeya', 'العربية التشادية'],
  },
  {
    code: 'mey',
    label: 'hassaniya',
    isLocalAfrican: true,
    exactTokens: ['mey', 'hassaniya', 'hassaniyya', 'arabe hassaniya'],
    prefixTokens: ['mey-', 'mey_'],
    includesTokens: ['hassaniya', 'hassaniyya', 'حسانية'],
  },
  {
    code: 'ar-SA',
    label: 'arabe',
    isStandardIntl: true,
    exactTokens: ['ar', 'ara', 'arb', 'arabic'],
    prefixTokens: ['ar-', 'ar_'],
    includesTokens: ['arabe', 'arabic', 'العربية'],
  },
  {
    code: 'zh-CN',
    label: 'chinois mandarin',
    isStandardIntl: true,
    exactTokens: ['zh', 'zho', 'chi', 'cmn', 'chinese', 'mandarin'],
    prefixTokens: ['zh-', 'zh_', 'cmn-', 'cmn_'],
    includesTokens: ['chinois', 'mandarin', 'chinese'],
  },
  {
    code: 'ru-RU',
    label: 'russe',
    isStandardIntl: true,
    exactTokens: ['ru', 'rus', 'russian'],
    prefixTokens: ['ru-', 'ru_'],
    includesTokens: ['russe', 'russian'],
  },
  {
    code: 'ln',
    label: 'lingala',
    isLocalAfrican: true,
    exactTokens: ['ln', 'lin', 'lin-bz'],
    prefixTokens: ['ln-', 'ln_'],
    includesTokens: ['lingala', 'lingála', 'ngala'],
  },
  {
    code: 'kg',
    label: 'kituba / kikongo',
    isLocalAfrican: true,
    exactTokens: ['kg', 'mkw', 'kik', 'kon'],
    prefixTokens: ['kg-', 'kg_'],
    includesTokens: ['kituba', 'munukutuba', 'kikongo'],
  },
  {
    code: 'sw-KE',
    label: 'swahili',
    isLocalAfrican: true,
    exactTokens: ['sw', 'swh', 'swa'],
    prefixTokens: ['sw-', 'sw_'],
    includesTokens: ['swahili', 'kiswahili'],
  },
  {
    code: 'wo-SN',
    label: 'wolof',
    isLocalAfrican: true,
    exactTokens: ['wo', 'wol'],
    prefixTokens: ['wo-', 'wo_'],
    includesTokens: ['wolof', 'ouolof'],
  },
  {
    code: 'bm-ML',
    label: 'bambara',
    isLocalAfrican: true,
    exactTokens: ['bm', 'bam'],
    prefixTokens: ['bm-', 'bm_'],
    includesTokens: ['bambara', 'bamanankan', 'bamana'],
  },
  {
    code: 'yo-NG',
    label: 'yoruba',
    isLocalAfrican: true,
    exactTokens: ['yo', 'yor'],
    prefixTokens: ['yo-', 'yo_'],
    includesTokens: ['yoruba', 'yorùbá'],
  },
  {
    code: 'ha-NG',
    label: 'haoussa',
    isLocalAfrican: true,
    exactTokens: ['ha', 'hau'],
    prefixTokens: ['ha-', 'ha_'],
    includesTokens: ['haoussa', 'hausa'],
  },
  {
    code: 'tek',
    label: 'téké',
    isLocalAfrican: true,
    exactTokens: ['tek'],
    prefixTokens: ['tek-', 'tek_'],
    includesTokens: ['téké', 'teke'],
  },
  {
    code: 'sg',
    label: 'sango',
    isLocalAfrican: true,
    exactTokens: ['sg', 'sag', 'sango', 'sangho'],
    prefixTokens: ['sg-', 'sg_'],
    includesTokens: ['sango', 'sangho', 'sängö'],
  },
  {
    code: 'lua',
    label: 'tshiluba',
    isLocalAfrican: true,
    exactTokens: ['lua', 'tshiluba', 'ciluba'],
    prefixTokens: ['lua-', 'lua_'],
    includesTokens: ['tshiluba', 'ciluba', 'cilubà', 'luba-kasai'],
  },
  {
    code: 'rw-RW',
    label: 'kinyarwanda',
    isLocalAfrican: true,
    exactTokens: ['rw', 'kin', 'kinyarwanda'],
    prefixTokens: ['rw-', 'rw_'],
    includesTokens: ['kinyarwanda', 'ikinyarwanda'],
  },
  {
    code: 'rn-BI',
    label: 'kirundi',
    isLocalAfrican: true,
    exactTokens: ['rn', 'run', 'kirundi'],
    prefixTokens: ['rn-', 'rn_'],
    includesTokens: ['kirundi', 'ikirundi', 'rundi'],
  },
  {
    code: 'am-ET',
    label: 'amharique',
    isLocalAfrican: true,
    exactTokens: ['am', 'amh', 'amharique', 'amharic'],
    prefixTokens: ['am-', 'am_'],
    includesTokens: ['amharique', 'amharic', 'amarəñña', 'አማርኛ'],
  },
  {
    code: 'om-ET',
    label: 'oromo',
    isLocalAfrican: true,
    exactTokens: ['om', 'orm', 'oromo', 'oromiffa'],
    prefixTokens: ['om-', 'om_'],
    includesTokens: ['oromo', 'afaan oromoo', 'oromiffa'],
  },
  {
    code: 'ti-ER',
    label: 'tigrigna',
    isLocalAfrican: true,
    exactTokens: ['ti', 'tir', 'tigrigna', 'tigrinya'],
    prefixTokens: ['ti-', 'ti_'],
    includesTokens: ['tigrigna', 'tigrinya', 'təgrəñña', 'ትግርኛ'],
  },
  {
    code: 'so-SO',
    label: 'somali',
    isLocalAfrican: true,
    exactTokens: ['so', 'som', 'somali', 'somalien'],
    prefixTokens: ['so-', 'so_'],
    includesTokens: ['somali', 'af-soomaali', 'somalien'],
  },
  {
    code: 'aa-DJ',
    label: 'afar',
    isLocalAfrican: true,
    exactTokens: ['aa', 'aar', 'afar', 'danakil'],
    prefixTokens: ['aa-', 'aa_'],
    includesTokens: ['afar', 'qafar af', 'danakil'],
  },
  {
    code: 'mg-MG',
    label: 'malgache',
    isLocalAfrican: true,
    exactTokens: ['mg', 'mlg', 'malgache', 'malagasy'],
    prefixTokens: ['mg-', 'mg_'],
    includesTokens: ['malgache', 'malagasy'],
  },
  {
    code: 'zdj',
    label: 'comorien',
    isLocalAfrican: true,
    exactTokens: ['zdj', 'comorien', 'shikomori', 'shimasiwa'],
    prefixTokens: ['zdj-', 'zdj_'],
    includesTokens: ['comorien', 'shikomori', 'shimasiwa', 'shingazidja'],
  },
  {
    code: 'ny-MW',
    label: 'chichewa',
    isLocalAfrican: true,
    exactTokens: ['ny', 'nya', 'chichewa', 'chinyanja', 'nyanja'],
    prefixTokens: ['ny-', 'ny_'],
    includesTokens: ['chichewa', 'chinyanja', 'nyanja'],
  },
  {
    code: 'sn-ZW',
    label: 'shona',
    isLocalAfrican: true,
    exactTokens: ['sn', 'sna', 'shona', 'chishona'],
    prefixTokens: ['sn-', 'sn_'],
    includesTokens: ['shona', 'chishona'],
  },
  {
    code: 'nd-ZW',
    label: 'ndébélé',
    isLocalAfrican: true,
    exactTokens: ['nd', 'nde', 'ndebele', 'ndébélé'],
    prefixTokens: ['nd-', 'nd_'],
    includesTokens: ['ndébélé', 'ndebele', 'isindebele'],
  },
  {
    code: 'st-LS',
    label: 'sesotho',
    isLocalAfrican: true,
    exactTokens: ['st', 'sot', 'sesotho'],
    prefixTokens: ['st-', 'st_'],
    includesTokens: ['sesotho', 'sotho du sud'],
  },
  {
    code: 'tn-BW',
    label: 'setswana',
    isLocalAfrican: true,
    exactTokens: ['tn', 'tsn', 'setswana', 'tswana'],
    prefixTokens: ['tn-', 'tn_'],
    includesTokens: ['setswana', 'tswana'],
  },
  {
    code: 'ss-SZ',
    label: 'siswati',
    isLocalAfrican: true,
    exactTokens: ['ss', 'ssw', 'siswati', 'swazi'],
    prefixTokens: ['ss-', 'ss_'],
    includesTokens: ['siswati', 'swazi'],
  },
  {
    code: 'zu-ZA',
    label: 'isizulu',
    isLocalAfrican: true,
    exactTokens: ['zu', 'zul', 'isizulu', 'zoulou', 'zulu'],
    prefixTokens: ['zu-', 'zu_'],
    includesTokens: ['isizulu', 'zoulou', 'zulu'],
  },
  {
    code: 'xh-ZA',
    label: 'isixhosa',
    isLocalAfrican: true,
    exactTokens: ['xh', 'xho', 'isixhosa', 'xhosa'],
    prefixTokens: ['xh-', 'xh_'],
    includesTokens: ['isixhosa', 'xhosa'],
  },
  {
    code: 'nso-ZA',
    label: 'sepedi',
    isLocalAfrican: true,
    exactTokens: ['nso', 'sepedi'],
    prefixTokens: ['nso-', 'nso_'],
    includesTokens: ['sepedi', 'sesotho sa leboa', 'sotho du nord'],
  },
  {
    code: 'ts-ZA',
    label: 'xitsonga',
    isLocalAfrican: true,
    exactTokens: ['ts', 'tso', 'xitsonga', 'tsonga'],
    prefixTokens: ['ts-', 'ts_'],
    includesTokens: ['xitsonga', 'tsonga'],
  },
  {
    code: 've-ZA',
    label: 'tshivenda',
    isLocalAfrican: true,
    exactTokens: ['ve', 'ven', 'tshivenda', 'venda'],
    prefixTokens: ['ve-', 've_'],
    includesTokens: ['tshivenda', 'tshivenḓa', 'venda'],
  },
  {
    code: 'af-ZA',
    label: 'afrikaans',
    isLocalAfrican: true,
    exactTokens: ['af', 'afr', 'afrikaans'],
    prefixTokens: ['af-', 'af_'],
    includesTokens: ['afrikaans'],
  },
  {
    code: 'zgh-MA',
    label: 'amazigh',
    isLocalAfrican: true,
    exactTokens: ['zgh', 'ber', 'amazigh', 'tamazight', 'berbere', 'berbère'],
    prefixTokens: ['zgh-', 'zgh_'],
    includesTokens: ['amazigh', 'tamazight', 'berbère', 'berbere', 'ⵜⴰⵎⴰⵣⵉⵖⵜ'],
  },
  {
    code: 'sba',
    label: 'sara (ngambay)',
    isLocalAfrican: true,
    exactTokens: ['sba', 'sara', 'ngambay', 'sar', 'sara (ngambay)'],
    prefixTokens: ['sba-', 'sba_'],
    includesTokens: ['sara (ngambay)', 'ngambay', 'sara / ngambay'],
  },
  {
    code: 'ff-ML',
    label: 'peul',
    isLocalAfrican: true,
    exactTokens: ['ff', 'ful', 'peul', 'fula', 'peulh', 'fulfulde', 'pulaar'],
    prefixTokens: ['ff-', 'ff_', 'ful-', 'ful_'],
    includesTokens: ['peul', 'fulfulde', 'pulaar'],
  },
  {
    code: 'mos',
    label: 'mooré',
    isLocalAfrican: true,
    exactTokens: ['mos', 'mooré', 'moore', 'mòoré', 'mossi'],
    prefixTokens: ['mos-', 'mos_'],
    includesTokens: ['mooré', 'mòoré', 'mossi'],
  },
  {
    code: 'dyu',
    label: 'dioula',
    isLocalAfrican: true,
    exactTokens: ['dyu', 'dioula', 'jula', 'dyula'],
    prefixTokens: ['dyu-', 'dyu_'],
    includesTokens: ['dioula', 'dyula'],
  },
  {
    code: 'bib',
    label: 'bissa',
    isLocalAfrican: true,
    exactTokens: ['bib', 'bissa', 'bisa', 'bisan'],
    prefixTokens: ['bib-', 'bib_'],
    includesTokens: ['bissa', 'bisan'],
  },
  {
    code: 'snk',
    label: 'soninké',
    isLocalAfrican: true,
    exactTokens: ['snk', 'soninké', 'soninke', 'sooninkanxanne', 'sarakolé', 'sarakole'],
    prefixTokens: ['snk-', 'snk_'],
    includesTokens: ['soninké', 'soninke', 'sooninkanxanne', 'sarakolé'],
  },
  {
    code: 'taq',
    label: 'tamasheq',
    isLocalAfrican: true,
    exactTokens: ['taq', 'tamasheq', 'tamajaq', 'touareg'],
    prefixTokens: ['taq-', 'taq_'],
    includesTokens: ['tamasheq', 'tamajaq', 'touareg', 'ⵜⴰⵎⴰⵌⴰⵆ'],
  },
  {
    code: 'ses',
    label: 'songhaï',
    isLocalAfrican: true,
    exactTokens: ['ses', 'songhaï', 'songhai', 'koyraboro senni', 'zarma', 'djerma', 'sonraï', 'sonrai'],
    prefixTokens: ['ses-', 'ses_'],
    includesTokens: ['songhaï', 'songhai', 'koyraboro senni', 'zarma', 'djerma', 'sonraï'],
  },
  {
    code: 'ee-TG',
    label: 'éwé',
    isLocalAfrican: true,
    exactTokens: ['ee', 'ewe', 'éwé', 'evegbe', 'eʋegbe'],
    prefixTokens: ['ee-', 'ee_', 'ewe-'],
    includesTokens: ['éwé', 'eʋegbe', 'evegbe'],
  },
  {
    code: 'kbp',
    label: 'kabiyè',
    isLocalAfrican: true,
    exactTokens: ['kbp', 'kabiyè', 'kabiye', 'kabɩyɛ'],
    prefixTokens: ['kbp-', 'kbp_'],
    includesTokens: ['kabiyè', 'kabiye', 'kabɩyɛ'],
  },
  {
    code: 'ak-GH',
    label: 'akan',
    isLocalAfrican: true,
    exactTokens: ['ak', 'aka', 'akan', 'twi', 'fanti', 'fante'],
    prefixTokens: ['ak-', 'ak_', 'aka-'],
    includesTokens: ['akan', 'twi', 'fanti'],
  },
  {
    code: 'ig-NG',
    label: 'igbo',
    isLocalAfrican: true,
    exactTokens: ['ig', 'ibo', 'igbo', 'ibo', 'asụsụ igbo'],
    prefixTokens: ['ig-', 'ig_', 'ibo-'],
    includesTokens: ['igbo'],
  },
  {
    code: 'pov',
    label: 'créole de guinée-bissau',
    isLocalAfrican: true,
    exactTokens: ['pov', 'créole de guinée-bissau', 'kriol', 'crioulo guinéen'],
    prefixTokens: ['pov-', 'pov_'],
    includesTokens: ['créole de guinée-bissau', 'crioulo guinéen', 'kriol'],
  },
  {
    code: 'kea',
    label: 'créole cap-verdien',
    isLocalAfrican: true,
    exactTokens: ['kea', 'créole cap-verdien', 'kabuverdianu', 'crioulo'],
    prefixTokens: ['kea-', 'kea_'],
    includesTokens: ['créole cap-verdien', 'kabuverdianu'],
  },
  {
    code: 'cri',
    label: 'forro',
    isLocalAfrican: true,
    exactTokens: ['cri', 'forro', 'santomense', 'créole de são tomé'],
    prefixTokens: ['cri-', 'cri_'],
    includesTokens: ['forro', 'santomense', 'créole de são tomé'],
  },
  {
    code: 'crs',
    label: 'créole seychellois',
    isLocalAfrican: true,
    exactTokens: ['crs', 'créole seychellois', 'seselwa', 'seychellois'],
    prefixTokens: ['crs-', 'crs_'],
    includesTokens: ['créole seychellois', 'seselwa'],
  },
  {
    code: 'mfe',
    label: 'créole mauricien',
    isLocalAfrican: true,
    exactTokens: ['mfe', 'créole mauricien', 'kreol morisyen', 'morisyen'],
    prefixTokens: ['mfe-', 'mfe_'],
    includesTokens: ['créole mauricien', 'kreol morisyen', 'morisyen'],
  },
  {
    code: 'tig',
    label: 'tigré',
    isLocalAfrican: true,
    exactTokens: ['tig', 'tigré', 'tigre', 'tigrayit'],
    prefixTokens: ['tig-', 'tig_'],
    includesTokens: ['tigré', 'tigrayit', 'ትግረ'],
  },
  {
    code: 'sid',
    label: 'sidama',
    isLocalAfrican: true,
    exactTokens: ['sid', 'sidama', 'sidaamu afoo', 'sidamo'],
    prefixTokens: ['sid-', 'sid_'],
    includesTokens: ['sidama', 'sidaamu afoo', 'sidamo'],
  },
  {
    code: 'wal',
    label: 'wolaytta',
    isLocalAfrican: true,
    exactTokens: ['wal', 'wolaytta', 'wolayttattuwa', 'wolayta'],
    prefixTokens: ['wal-', 'wal_'],
    includesTokens: ['wolaytta', 'wolayttattuwa', 'wolayta'],
  },
  {
    code: 'toi',
    label: 'tonga',
    isLocalAfrican: true,
    exactTokens: ['toi', 'tonga', 'chitonga'],
    prefixTokens: ['toi-', 'toi_'],
    includesTokens: ['chitonga'],
  },
  {
    code: 'kck',
    label: 'kalanga',
    isLocalAfrican: true,
    exactTokens: ['kck', 'kalanga', 'tjikalanga', 'ikalanga'],
    prefixTokens: ['kck-', 'kck_'],
    includesTokens: ['kalanga', 'tjikalanga', 'ikalanga'],
  },
  {
    code: 'nmq',
    label: 'nambya',
    isLocalAfrican: true,
    exactTokens: ['nmq', 'nambya', 'chinambya', 'nanzwa'],
    prefixTokens: ['nmq-', 'nmq_'],
    includesTokens: ['nambya', 'chinambya', 'nanzwa'],
  },
  {
    code: 'ndc',
    label: 'ndau',
    isLocalAfrican: true,
    exactTokens: ['ndc', 'ndau', 'chindau'],
    prefixTokens: ['ndc-', 'ndc_'],
    includesTokens: ['chindau'],
  },
  {
    code: 'seh',
    label: 'chibarwe',
    isLocalAfrican: true,
    exactTokens: ['seh', 'chibarwe', 'chisena', 'sena'],
    prefixTokens: ['seh-', 'seh_'],
    includesTokens: ['chibarwe', 'chisena'],
  },
];

/**
 * Mappe explicitement un nom de langue ou un code vers le code BCP-47 standard.
 */
export function mapLanguageToStandardCode(langHint?: string): MappedLanguageInfo {
  const rawHint = (langHint || 'fr-FR').trim();
  const lowerHint = rawHint.toLowerCase();

  for (const entry of STANDARD_BCP47_PATTERNS) {
    const matched =
      entry.exactTokens.includes(lowerHint) ||
      entry.prefixTokens.some((p) => lowerHint.startsWith(p)) ||
      entry.includesTokens.some((inc) => lowerHint.includes(inc));

    if (matched) {
      return {
        code: entry.code,
        label: entry.label,
        isFrench: Boolean(entry.isFrench),
        isStandardIntl: Boolean(entry.isStandardIntl),
        isLocalAfrican: Boolean(entry.isLocalAfrican),
      };
    }
  }

  // Si l'entrée ressemble à un code BCP-47 explicite (ex. it-IT, de-DE)
  if (/^[a-z]{2,3}([-_][a-z0-9]{2,4})?$/i.test(rawHint)) {
    const parts = rawHint.replace('_', '-').split('-');
    const normalized =
      parts.length === 2 ? `${parts[0].toLowerCase()}-${parts[1].toUpperCase()}` : parts[0].toLowerCase();
    return {
      code: normalized,
      label: rawHint,
      isFrench: normalized.toLowerCase().startsWith('fr'),
      isStandardIntl: false,
      isLocalAfrican: false,
    };
  }

  return {
    code: rawHint || 'fr-FR',
    label: rawHint || 'langue sélectionnée',
    isFrench: false,
    isStandardIntl: false,
    isLocalAfrican: true,
  };
}

const STRICT_INTL_PREFIXES = new Set(['fr', 'pt', 'es', 'en', 'ar', 'zh', 'ru']);

function findFrenchVoice<T extends { lang?: string; name?: string }>(voices: T[]): T | null {
  return (
    voices.find(
      (v) =>
        Boolean(
          v.lang &&
            (v.lang.toLowerCase() === 'fr-fr' || v.lang.toLowerCase() === 'fr_fr')
        )
    ) ||
    voices.find((v) => {
      if (!v.lang) return false;
      const norm = v.lang.replace('_', '-').toLowerCase();
      return norm === 'fr' || norm.startsWith('fr-');
    }) ||
    null
  );
}

function findMatchingNativeVoice<T extends { lang?: string; name?: string }>(
  voices: T[],
  targetLangCode: string
): T | null {
  const normalizedTarget = targetLangCode.replace('_', '-').toLowerCase();
  const baseCode = normalizedTarget.split('-')[0];

  // 1. Correspondance exacte (ex: pt-PT, es-ES, ar-SA, zh-CN, ru-RU, en-US, ln, sw-KE)
  const exactMatch = voices.find((v) => {
    if (!v.lang) return false;
    return v.lang.replace('_', '-').toLowerCase() === normalizedTarget;
  });
  if (exactMatch) return exactMatch;

  // 2. Filtrage strict sur le préfixe de langue demandé (ex: pt-, es-, en-, ar-, zh-, ru-, ln-)
  const baseMatch = voices.find((v) => {
    if (!v.lang) return false;
    const vLang = v.lang.replace('_', '-').toLowerCase();
    return vLang === baseCode || vLang.startsWith(`${baseCode}-`);
  });
  if (baseMatch) return baseMatch;

  // 3. Alias explicites de code système pour le mandarin (cmn) et les langues locales africaines
  if (baseCode === 'zh') {
    const zhAlias = voices.find((v) => {
      const vLang = (v.lang || '').replace('_', '-').toLowerCase();
      return vLang === 'cmn' || vLang.startsWith('cmn-');
    });
    if (zhAlias) return zhAlias;
    return null;
  }

  // Pour les autres langues standard strictes (fr, pt, es, en, ar, ru), aucun repli hors préfixe
  if (STRICT_INTL_PREFIXES.has(baseCode)) {
    return null;
  }

  if (baseCode === 'ln') {
    return (
      voices.find((v) => {
        const vLang = (v.lang || '').toLowerCase();
        const vName = (v.name || '').toLowerCase();
        return vLang === 'lin' || vName.includes('lingala');
      }) || null
    );
  }

  if (baseCode === 'kg') {
    return (
      voices.find((v) => {
        const vLang = (v.lang || '').toLowerCase();
        const vName = (v.name || '').toLowerCase();
        return (
          vLang === 'mkw' ||
          vLang === 'kon' ||
          vName.includes('kituba') ||
          vName.includes('kikongo')
        );
      }) || null
    );
  }

  if (baseCode === 'sw') {
    return (
      voices.find((v) => (v.name || '').toLowerCase().includes('swahili')) || null
    );
  }

  if (baseCode === 'af') {
    return (
      voices.find((v) => {
        const vLang = (v.lang || '').replace('_', '-').toLowerCase();
        const vName = (v.name || '').toLowerCase();
        return vLang === 'nl-nl' || vLang.startsWith('nl-') || vName.includes('afrikaans');
      }) || null
    );
  }

  return null;
}

/**
 * Indique si l'appareil possède une voix système native pour la langue demandée
 * (ou une voix française pour le français).
 */
export function hasNativeVoiceForLanguage<T extends { lang?: string; name?: string }>(
  voices: T[],
  langHint?: string
): boolean {
  const mapped = mapLanguageToStandardCode(langHint);
  if (mapped.isFrench) {
    return findFrenchVoice(voices) !== null;
  }
  return findMatchingNativeVoice(voices, mapped.code) !== null;
}

/**
 * Résolution universelle de la voix et du code langue de synthèse vocale (AFRI VOICE) :
 * 1. Mappe explicitement les codes langues standards (fr-FR, ln, en-US, pt-PT, es-ES, ar-SA, zh-CN, ru-RU, etc.).
 * 2. Utilise la voix native de la langue cible si elle est installée sur l'appareil.
 * 3. Sinon, bascule automatiquement et silencieusement sur la voix française par défaut (fr-FR, rate = 0.85)
 *    pour lire la ligne « Prononciation » sans jamais afficher d'erreur « Aucune voix installée ».
 */
export function resolveVoicePlan<T extends { lang?: string; name?: string }>(
  voices: T[],
  langHint?: string,
  _voiceStyle: VoiceStyle = 'africaine'
): ResolvedVoicePlan<T> {
  const mapped = mapLanguageToStandardCode(langHint);

  if (mapped.isFrench) {
    const frenchVoice = findFrenchVoice(voices);
    return {
      langCode: frenchVoice?.lang || 'fr-FR',
      targetLangCode: 'fr-FR',
      languageLabel: mapped.label,
      selectedVoice: frenchVoice,
      isFrench: true,
      isStandardIntl: true,
      isLocalAfrican: false,
      noFrenchVoiceFound: !frenchVoice,
      noNativeVoiceFound: !frenchVoice,
      usedFallbackVoice: false,
    };
  }

  const nativeVoice = findMatchingNativeVoice(voices, mapped.code);
  if (nativeVoice) {
    return {
      langCode: nativeVoice.lang || mapped.code,
      targetLangCode: mapped.code,
      languageLabel: mapped.label,
      selectedVoice: nativeVoice,
      isFrench: false,
      isStandardIntl: mapped.isStandardIntl,
      isLocalAfrican: mapped.isLocalAfrican,
      noFrenchVoiceFound: false,
      noNativeVoiceFound: false,
      usedFallbackVoice: false,
    };
  }

  // Repli universel automatique vers la voix française par défaut (lang = "fr-FR", rate = 0.85)
  const frenchFallback = findFrenchVoice(voices);
  return {
    langCode: frenchFallback?.lang || 'fr-FR',
    targetLangCode: mapped.code,
    languageLabel: mapped.label,
    selectedVoice: frenchFallback,
    isFrench: false,
    isStandardIntl: mapped.isStandardIntl,
    isLocalAfrican: mapped.isLocalAfrican,
    noFrenchVoiceFound: false,
    noNativeVoiceFound: true,
    usedFallbackVoice: true,
  };
}

let activeSpeakRequestId = 0;

export function cancelActiveSpeech(): void {
  activeSpeakRequestId += 1;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }
  } catch {
    // ignore speechSynthesis cancel errors
  }
}

/**
 * Vérifie s'il s'agit d'une erreur d'interruption bénigne (annulation ou clic rapide)
 * qui ne doit pas être affichée comme erreur bloquante à l'utilisateur.
 */
export function isBenignSpeechError(errorCode?: string): boolean {
  return errorCode === 'interrupted' || errorCode === 'canceled';
}

export function isVoiceUnavailableSpeechError(errorCode?: string): boolean {
  return errorCode === 'language-unavailable' || errorCode === 'voice-unavailable';
}

export function computeSpeechParams(
  plan: Pick<ResolvedVoicePlan, 'isFrench' | 'isStandardIntl' | 'isLocalAfrican' | 'usedFallbackVoice'>,
  options: Pick<SpeakOptions, 'rate' | 'pitch'> = {},
  voiceStyle: VoiceStyle = 'africaine'
): { rate: number; pitch: number } {
  if (plan.isLocalAfrican || plan.usedFallbackVoice) {
    return {
      rate: options.rate !== undefined ? options.rate : 0.82,
      pitch: options.pitch !== undefined ? options.pitch : plan.usedFallbackVoice ? 1.0 : 0.96,
    };
  }
  if (plan.isFrench) {
    return {
      rate: options.rate !== undefined ? options.rate : 0.82,
      pitch: options.pitch !== undefined ? options.pitch : 1.0,
    };
  }
  if (plan.isStandardIntl) {
    return {
      rate: options.rate !== undefined ? options.rate : 1.0,
      pitch: options.pitch !== undefined ? options.pitch : 1.0,
    };
  }
  if (voiceStyle === 'africaine') {
    return {
      rate: options.rate !== undefined ? options.rate : 0.82,
      pitch: options.pitch !== undefined ? options.pitch : 0.96,
    };
  }
  return {
    rate: options.rate !== undefined ? options.rate : 1.0,
    pitch: options.pitch !== undefined ? options.pitch : 1.0,
  };
}

/**
 * Dictionnaire phonétique audio (utilisé uniquement pour la lecture vocale, sans modifier l'affichage) :
 * - Remplace "Brazzaville" (et ses variantes avec tirets) par "Brazaville" (un seul mot, un seul z).
 * - Remplace "Mbote" / "mbote" par "M'boté" / "m'boté".
 * - Remplace "Sango" / "sango" par "San'go" / "san'go" (évite que la voix française prononce "songo").
 * - Remplace "ndenge" / "Ndenge" par "n'déngué" / "N'déngué".
 * - Remplace "ntalu" / "Ntalu" par "n'talou" / "N'talou".
 */
export function applyAudioPhoneticDictionary(text: string): string {
  if (!text) return '';
  return text
    .replace(/\bbraz+a[- ]?vil+[eé](?![A-Za-zÀ-ÖØ-öø-ÿ])/gi, 'Brazaville')
    .replace(/\b([Mm])[- ]?bo[- ]?t[eé](?![A-Za-zÀ-ÖØ-öø-ÿ])/g, (_m, first: string) => `${first}'boté`)
    .replace(/(^|[^A-Za-zÀ-ÖØ-öø-ÿ])([Mm])['’]?bot[eé](?![A-Za-zÀ-ÖØ-öø-ÿ])/g, "$1$2'boté")
    .replace(/(^|[^A-Za-zÀ-ÖØ-öø-ÿ])([Ss])an[-'’]?go(?![A-Za-zÀ-ÖØ-öø-ÿ])/g, "$1$2an'go")
    .replace(
      /(^|[^A-Za-zÀ-ÖØ-öø-ÿ])([Nn])[-'’]?d[eé]n[- ]?gu?[eé](?![A-Za-zÀ-ÖØ-öø-ÿ])/g,
      "$1$2'déngué"
    )
    .replace(/(^|[^A-Za-zÀ-ÖØ-öø-ÿ])([Nn])[-'’]?ta[- ]?lo?u(?![A-Za-zÀ-ÖØ-öø-ÿ])/g, "$1$2'talou");
}

/**
 * Filtre phonétique automatique avant la synthèse vocale (TTS) pour les langues africaines :
 * 1. Remplace "/" par "," et supprime tous les tirets (-) entre syllabes et isolés pour une lecture d'une seule traite.
 * 2. Applique le dictionnaire phonétique audio (Brazzaville -> Brazaville, Mbote -> M'boté, Sango -> San'go, ndenge -> n'déngué, ntalu -> n'talou).
 * 3. Remplace les "u" par "ou" (sauf après "o" ou digrammes français gu/qu + e/é/i/y).
 * 4. Insère une apostrophe après la première lettre pour les nasales en début de mot (Mb, Mp, Nd, Ng, Ns, Nt, Nz).
 * 5. Assure le "g" dur devant e/é/i, le "é" devant n/m+consonne et les "e" finaux en "é".
 */
export function formatForAfricanTTS(text: string): string {
  if (!text) return '';

  const collapsed = text
    .replace(/\s*\/\s*/g, ', ')
    .replace(/([A-Za-zÀ-ÖØ-öø-ÿ])-(?=[A-Za-zÀ-ÖØ-öø-ÿ])/g, '$1')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const withDict = applyAudioPhoneticDictionary(collapsed);

  const formatted = withDict
    .replace(/(?<![oO])u(?!(?<=[gqGQ]u)[eéèêiîy])/g, 'ou')
    .replace(/(?<![oO])U(?!(?<=[gqGQ]U)[EÉÈÊIÎYeéèêiîy])/g, 'Ou')
    .replace(/([A-Za-zÀ-ÖØ-öø-ÿ])g(?=[eéèêiî])/gi, '$1gu')
    .replace(/e(?=[mn][bcdfghjklmnpqrstvwxz])/gi, (m) => (m === 'E' ? 'É' : 'é'))
    .replace(/(^|[^A-Za-zÀ-ÖØ-öø-ÿ'’])([Mm])([bpBP])/g, "$1$2'$3")
    .replace(/(^|[^A-Za-zÀ-ÖØ-öø-ÿ'’])([Nn])([dgsztkDGSZTK])/g, "$1$2'$3")
    .replace(/([A-Za-zÀ-ÖØ-öø-ÿ])e(?=$|[^A-Za-zÀ-ÖØ-öø-ÿ])/g, '$1é');

  return applyAudioPhoneticDictionary(formatted).replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Prépare le texte envoyé à speechSynthesis (sans modifier le texte affiché à l'écran) :
 * 1. Supprime tous les tirets (-) et remplace "/" par "," pour éviter toute coupure vocale tout en gardant les tirets à l'écran.
 * 2. Applique formatForAfricanTTS pour les langues locales africaines, et le dictionnaire phonétique audio
 *    pour la lecture en français / repli fr-FR.
 * 3. Ajoute une pause douce / léger espace en fin de chaîne si le texte est un mot isolé ou très court.
 */
export function prepareTextForSpeech(
  text: string,
  plan: Pick<ResolvedVoicePlan, 'isLocalAfrican'> &
    Partial<Pick<ResolvedVoicePlan, 'isFrench' | 'usedFallbackVoice'>>
): string {
  let prepared = text.trim();
  if (!prepared) return '';

  if (plan.isLocalAfrican) {
    prepared = formatForAfricanTTS(prepared);
  } else if (plan.usedFallbackVoice) {
    prepared = applyAudioPhoneticDictionary(
      prepared
        .replace(/\s*\/\s*/g, ', ')
        .replace(/([A-Za-zÀ-ÖØ-öø-ÿ])-(?=[A-Za-zÀ-ÖØ-öø-ÿ])/g, '$1')
        .replace(/-/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
  } else if (plan.isFrench) {
    prepared = applyAudioPhoneticDictionary(prepared)
      .replace(/\s*\/\s*/g, ', ')
      .replace(/-/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  } else {
    prepared = prepared
      .replace(/\s*\/\s*/g, ', ')
      .replace(/-/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const wordTokens = prepared
    .replace(/[.,!?;:…/«»"()]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const compactLength = prepared.replace(/[\s.,!?;:…/«»"()]+/g, '').length;

  const isShortOrIsolated = wordTokens.length <= 1 || (wordTokens.length <= 2 && compactLength <= 8);

  if (isShortOrIsolated) {
    if (/[.,!?;:…]$/.test(prepared)) {
      return `${prepared} `;
    }
    return `${prepared}, `;
  }

  return prepared;
}

/**
 * Enhanced text-to-speech engine for AFRINEXIA:
 * Uses browser speech synthesis optimized for Bantu/African phonetics to ensure zero quota limits (429).
 */
export async function speakWithGeminiOrFallback(text: string, options: SpeakOptions = {}): Promise<void> {
  if (!text.trim()) return;
  await speakEnhancedTextAsync(text, options);
}

export function speakEnhancedText(text: string, options: SpeakOptions = {}): SpeechSynthesisUtterance | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  speakEnhancedTextAsync(text, options).catch(() => {});
  return utterance;
}

async function getVoicesReady(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  let voices = window.speechSynthesis.getVoices() || [];
  if (voices.length > 0) return voices;

  return new Promise((resolve) => {
    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        try {
          window.speechSynthesis.removeEventListener('voiceschanged', handleVoicesChanged);
        } catch {
          window.speechSynthesis.onvoiceschanged = null;
        }
        resolve(window.speechSynthesis.getVoices() || []);
      }
    }, 300);

    const handleVoicesChanged = () => {
      if (!resolved) {
        const loaded = window.speechSynthesis.getVoices() || [];
        if (loaded.length > 0) {
          resolved = true;
          clearTimeout(timeout);
          try {
            window.speechSynthesis.removeEventListener('voiceschanged', handleVoicesChanged);
          } catch {
            window.speechSynthesis.onvoiceschanged = null;
          }
          resolve(loaded);
        }
      }
    };

    try {
      window.speechSynthesis.addEventListener('voiceschanged', handleVoicesChanged);
    } catch {
      window.speechSynthesis.onvoiceschanged = handleVoicesChanged;
    }
  });
}

function dispatchUtterance(
  text: string,
  voices: SpeechSynthesisVoice[],
  options: SpeakOptions,
  requestId: number
): SpeechSynthesisUtterance {
  const synth = window.speechSynthesis;

  // N'appeler cancel() que s'il y a réellement une lecture active ou en attente
  if (synth.speaking || synth.pending) {
    synth.cancel();
  }

  const voiceStyle = options.voiceStyle || 'africaine';
  const basePlan = resolveVoicePlan(voices, options.langHint, voiceStyle);
  const frenchVoice = findFrenchVoice(voices);
  const plan = options.forceFrenchVoice
    ? {
        ...basePlan,
        langCode: 'fr-FR',
        selectedVoice: frenchVoice || basePlan.selectedVoice,
        isFrench: true,
      }
    : basePlan;

  const preparedText = prepareTextForSpeech(text, plan);
  const utterance = new SpeechSynthesisUtterance(preparedText);

  utterance.lang = options.forceFrenchVoice ? 'fr-FR' : plan.langCode;
  if (plan.selectedVoice) {
    try {
      utterance.voice = plan.selectedVoice;
    } catch {
      // Fallback: keep utterance.lang = plan.langCode even if voice binding fails
    }
  }

  const speechParams = computeSpeechParams(plan, options, voiceStyle);
  utterance.rate = options.forceFrenchVoice
    ? options.rate !== undefined
      ? options.rate
      : 0.82
    : speechParams.rate;
  utterance.pitch = speechParams.pitch;

  utterance.onend = () => {
    if (requestId === activeSpeakRequestId && options.onEnd) {
      options.onEnd();
    }
  };

  utterance.onerror = (ev) => {
    if (requestId !== activeSpeakRequestId) return;
    const errorCode = (ev as SpeechSynthesisErrorEvent | undefined)?.error;
    // Ne jamais afficher "interrupted", "canceled" ou absence de voix native comme erreur bloquante :
    // si la voix native échoue au moment de parler, relancer aussitôt en fr-FR posé (rate = 0.82).
    if (isBenignSpeechError(errorCode)) {
      if (options.onEnd) {
        options.onEnd();
      }
      return;
    }

    if (isVoiceUnavailableSpeechError(errorCode) && plan.langCode !== 'fr-FR') {
      const frenchVoice = findFrenchVoice(voices);
      const retryUtterance = new SpeechSynthesisUtterance(
        prepareTextForSpeech(text, { isLocalAfrican: plan.isLocalAfrican, usedFallbackVoice: true })
      );
      retryUtterance.lang = frenchVoice?.lang || 'fr-FR';
      if (frenchVoice) {
        try {
          retryUtterance.voice = frenchVoice;
        } catch {
          // keep fr-FR lang code
        }
      }
      retryUtterance.rate = options.rate !== undefined ? options.rate : 0.82;
      retryUtterance.pitch = options.pitch !== undefined ? options.pitch : 1.0;
      retryUtterance.onend = () => {
        if (requestId === activeSpeakRequestId && options.onEnd) {
          options.onEnd();
        }
      };
      retryUtterance.onerror = () => {
        if (requestId === activeSpeakRequestId && options.onEnd) {
          options.onEnd();
        }
      };
      try {
        synth.speak(retryUtterance);
        return;
      } catch {
        // finish cleanly below
      }
    }

    if (options.onEnd) {
      options.onEnd();
    }
  };

  try {
    synth.speak(utterance);
  } catch {
    if (requestId === activeSpeakRequestId) {
      options.onEnd?.();
    }
  }

  return utterance;
}

export async function speakEnhancedTextAsync(
  text: string,
  options: SpeakOptions = {}
): Promise<SpeechSynthesisUtterance | null> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }

  const requestId = ++activeSpeakRequestId;
  let initialVoices: SpeechSynthesisVoice[] = [];
  try {
    initialVoices = window.speechSynthesis.getVoices() || [];
  } catch {
    initialVoices = [];
  }

  if (initialVoices.length > 0) {
    return dispatchUtterance(text, initialVoices, options, requestId);
  }

  const loadedVoices = await getVoicesReady();
  if (requestId !== activeSpeakRequestId) {
    return null;
  }
  return dispatchUtterance(text, loadedVoices, options, requestId);
}
