/**
 * Données officielles des Fiches Pays & Zones pour le module 02. AFRI VOICE
 * et synchronisation dynamique avec la « Langue cible » sélectionnée.
 */

export interface ZoneExpressions {
  a_confirmer_terrain: boolean;
  usages: {
    salutation: string;
    reponse_polie: string;
    accueil: string;
    prix: string;
    negociation: string;
  };
  phonetics: {
    salutation?: string;
    reponse_polie?: string;
    accueil?: string;
    prix?: string;
    negociation?: string;
  };
}

export interface ZoneDefinition {
  zone_id: string;
  nom_zone: string;
  langue_code: string;
  langue_nom: string;
  exception_commerce: string;
  aliases?: string[];
}

export interface CountryFicheDefinition {
  fiche_id: number;
  pays: string;
  indicatif: string;
  sous_region: string;
  zones: ZoneDefinition[];
  expressions: Record<string, ZoneExpressions>;
}

export const VOICE_USAGES_LABELS: Record<string, string> = {
  salutation: 'Salutation',
  reponse_polie: 'Réponse polie',
  accueil: 'Accueil',
  prix: 'Prix',
  negociation: 'Négociation',
};

export const VOICE_INTERNATIONAL_LANGS = {
  fr: {
    nom: 'Français',
    usages: {
      salutation: 'Bonjour / Comment ça va ?',
      reponse_polie: 'Je vais bien, merci.',
      accueil: 'Bienvenue, comment puis-je vous aider ?',
      prix: 'Combien coûte cet article ?',
      negociation: 'Quel est votre dernier prix ?',
    },
    phonetics: {
      salutation: 'Bon-jour / Ko-man sa va ?',
      reponse_polie: 'Je vé bien, mér-si.',
      accueil: 'Bien-ve-nue, ko-man pui-je vou zé-dé ?',
      prix: 'Kon-bien koute sét ar-tikl ?',
      negociation: 'Kél é vo-tre dér-nié pri ?',
    },
  },
  en: {
    nom: 'Anglais',
    usages: {
      salutation: 'Hello / How are you?',
      reponse_polie: "I'm fine, thank you.",
      accueil: 'Welcome, how can I help you?',
      prix: 'How much does this item cost?',
      negociation: 'What is your final price?',
    },
    phonetics: {
      salutation: 'Hél-lo / Haou ar you ?',
      reponse_polie: 'Aïm faïne, sénk you.',
      accueil: 'Wél-kom, haou kane aï hélp you ?',
      prix: 'Haou match daz ziss aï-tém kost ?',
      negociation: 'Ouat iz yor faï-nal praïss ?',
    },
  },
  ar: {
    nom: 'Arabe standard',
    usages: {
      salutation: 'Assalamu alaykum / Kayfa haluka?',
      reponse_polie: 'Ana bikhayr, shukran.',
      accueil: "Ahlan wa sahlan, kayfa yumkinuni musa'adatuka?",
      prix: "Kam si'ru hadha al-muntaj?",
      negociation: "Ma huwa akhir si'r?",
    },
    phonetics: {
      salutation: 'As-sa-la-mou a-laï-koum / Kaï-fa ha-lou-ka ?',
      reponse_polie: 'A-na bi-khaïr, chouk-rane.',
      accueil: 'Ah-lane wa sah-lane, kaï-fa youm-ki-nou-ni mou-sa-a-da-tou-ka ?',
      prix: 'Kam si-rou ha-za al-moun-tadj ?',
      negociation: 'Ma hou-wa a-khir si-r ?',
    },
  },
  pt: {
    nom: 'Portugais',
    usages: {
      salutation: 'Olá / Como está?',
      reponse_polie: 'Estou bem, obrigado(a).',
      accueil: 'Bem-vindo(a), como posso ajudar?',
      prix: 'Quanto custa este item?',
      negociation: 'Qual é o seu último preço?',
    },
    phonetics: {
      salutation: 'O-lá / Ko-mo és-tá ?',
      reponse_polie: 'És-tou bém, o-bri-ga-do.',
      accueil: 'Bém-vin-do, ko-mo po-so a-jou-dar ?',
      prix: 'Kouan-to kous-ta és-té i-tém ?',
      negociation: 'Koual é o sé-ou oul-ti-mo pré-so ?',
    },
  },
  es: {
    nom: 'Espagnol',
    usages: {
      salutation: 'Hola / ¿Cómo estás?',
      reponse_polie: 'Estoy bien, gracias.',
      accueil: 'Bienvenido(a), ¿en qué puedo ayudarle?',
      prix: '¿Cuánto cuesta este artículo?',
      negociation: '¿Cuál es su último precio?',
    },
    phonetics: {
      salutation: 'O-la / Ko-mo és-tass ?',
      reponse_polie: 'És-toï bién, gra-siass.',
      accueil: 'Bién-vé-ni-do, én ké poué-do a-you-dar-lé ?',
      prix: 'Kouan-to koués-ta és-té ar-ti-kou-lo ?',
      negociation: 'Koual éss sou oul-ti-mo pré-sio ?',
    },
  },
  zh: {
    nom: 'Chinois (Mandarin)',
    usages: {
      salutation: 'Nǐ hǎo / Nǐ hǎo ma?',
      reponse_polie: 'Wǒ hěn hǎo, xièxie.',
      accueil: 'Huānyíng, wǒ zěnme néng bāng nǐ?',
      prix: 'Zhège dōngxi duōshǎo qián?',
      negociation: 'Zuìhòu jiàgé shì duōshǎo?',
    },
    phonetics: {
      salutation: 'Ni hao / Ni hao ma ?',
      reponse_polie: 'Wo héne hao, sié-sié.',
      accueil: 'Houa-nying, wo zéne-meu néng bang ni ?',
      prix: 'Djé-geu dong-si douo-chao tsién ?',
      negociation: 'Zouï-ho dja-geu cheu douo-chao ?',
    },
  },
  ru: {
    nom: 'Russe',
    usages: {
      salutation: 'Zdravstvuyte / Kak dela?',
      reponse_polie: 'Khorosho, spasibo.',
      accueil: "Dobro pozhalovat', chem ya mogu vam pomoch'?",
      prix: "Skol'ko stoit etot tovar?",
      negociation: 'Kakaya vasha poslednyaya tsena?',
    },
    phonetics: {
      salutation: 'Zdrast-vouï-tié / Kak dié-la ?',
      reponse_polie: 'Kha-ra-cho, spa-si-ba.',
      accueil: 'Da-bro pa-ja-la-vat, tchiém ya ma-gou vam pa-motch ?',
      prix: 'Skol-ka sto-it é-tat ta-var ?',
      negociation: 'Ka-ka-ya va-cha pas-liéd-nia-ya tsé-na ?',
    },
  },
};

export const VOICE_FICHES_DATA: CountryFicheDefinition[] = [
  {
    fiche_id: 1,
    pays: 'République du Congo',
    indicatif: '+242',
    sous_region: 'Afrique Centrale',
    zones: [
      {
        zone_id: 'CG-NORD',
        nom_zone: 'Nord Congo / Brazzaville & Cuvette, Sangha, Likouala',
        langue_code: 'lin',
        langue_nom: 'Lingala',
        aliases: ['lingala', 'lingala de brazzaville', 'lingala urbain', 'ngala', 'ln', 'lin'],
        exception_commerce:
          "Ajout systématique du Français (contrats, administration, commerce structuré et logistique), du Lingala comme langue d'échange commerciale et de liaison vers Brazzaville, des langues locales du Nord — notamment le Mboshi, le Koyo (Kouyou) et le Lika dans la Cuvette et ses abords — et des langues internationales selon le partenaire étranger.",
      },
      {
        zone_id: 'CG-SUD',
        nom_zone: 'Pointe-Noire / Sud Congo, Niari, Bouenza & Lékoumou',
        langue_code: 'mkw',
        langue_nom: 'Kituba (Munukutuba)',
        aliases: ['kituba', 'munukutuba', 'kituba (munukutuba)', 'kikongo ya leta', 'mkw'],
        exception_commerce:
          "Ajout systématique du Français (contrats, administration, commerce structuré, port, pétrole, logistique), du Lingala (échanges commerciaux et liaisons avec Brazzaville), des langues de proximité terrain — Vili (notamment sur la zone côtière) et Kikongo — et des langues internationales selon le partenaire.",
      },
      {
        zone_id: 'CG-PLATEAUX',
        nom_zone: 'Plateaux & Centre',
        langue_code: 'tek',
        langue_nom: 'Téké (variantes locales)',
        aliases: ['teke', 'téké', 'tek'],
        exception_commerce:
          "Variantes Téké à confirmer sur le terrain (appui possible sur AFRI VOICE pour tester et prononcer les expressions de base). Ajout systématique du Lingala, du Français et du Kituba sur les marchés routiers (RN2) et l'approvisionnement vers Brazzaville.",
      },
      {
        zone_id: 'CG-POOL',
        nom_zone: 'Pool & Bouenza rurale',
        langue_code: 'kik',
        langue_nom: 'Kikongo',
        aliases: ['kikongo', 'kikongo traditionnel', 'kik', 'kon'],
        exception_commerce:
          'Utilisation du Kikongo dans les échanges villageois et marchés du Pool, en complémentarité avec le Kituba et le Français.',
      },
    ],
    expressions: {
      lin: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Mbote / Sango nini ?',
          reponse_polie: 'Nazali malamu, matondo.',
          accueil: 'Boyei malamu, nakoki kosalisa yo ndenge nini ?',
          prix: 'Eloko oyo ezali talo boni ?',
          negociation: 'Talo ya suka ezali boni ?',
        },
        phonetics: {
          salutation: 'Mbo-té / San-go ni-ni ?',
          reponse_polie: 'Na-za-li ma-la-mou, ma-ton-do.',
          accueil: 'Bo-yé-i ma-la-mou, na-ko-ki ko-sa-li-sa yo ndén-gué ni-ni ?',
          prix: 'É-lo-ko o-yo é-za-li ta-lo bo-ni ?',
          negociation: 'Ta-lo ya sou-ka é-za-li bo-ni ?',
        },
      },
      mkw: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Mbote / Inki mutindu ?',
          reponse_polie: 'Munu kele mbote, matondo.',
          accueil: 'Kwisa mbote, inki mutindu munu lenda sadisa nge ?',
          prix: 'Kima yayi kele ntalu ikwa ?',
          negociation: 'Ntalu ya nsuka kele ikwa ?',
        },
        phonetics: {
          salutation: 'Mbo-té / In-ki mou-tin-dou ?',
          reponse_polie: 'Mou-nou ké-lé mbo-té, ma-ton-do.',
          accueil: 'Koui-sa mbo-té, in-ki mou-tin-dou mou-nou lén-da sa-di-sa ngué ?',
          prix: 'Ki-ma ya-yi ké-lé nta-lou i-kwa ?',
          negociation: 'Nta-lou ya nsou-ka ké-lé i-kwa ?',
        },
      },
      tek: {
        a_confirmer_terrain: true,
        usages: {
          salutation: 'Mbote / Ndé ?',
          reponse_polie: 'Mbote, matondo.',
          accueil: 'Kwisa mbote, nki i salisa ?',
          prix: 'Ntalu ikwa ?',
          negociation: 'Ntalu ya suka ikwa ?',
        },
        phonetics: {
          salutation: 'Mbo-té / Ndé ?',
          reponse_polie: 'Mbo-té, ma-ton-do.',
          accueil: 'Koui-sa mbo-té, nki i sa-li-sa ?',
          prix: 'Nta-lou i-kwa ?',
          negociation: 'Nta-lou ya sou-ka i-kwa ?',
        },
      },
      kik: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Mbote / Nki mpila ?',
          reponse_polie: 'Mbote kaka, matondo.',
          accueil: 'Wiza mbote, aweyi ndenda kusadisa ?',
          prix: 'Kima kiaki ntalu kwa ?',
          negociation: 'Ntalu ya nsuka kwa ?',
        },
        phonetics: {
          salutation: 'Mbo-té / Nki mpi-la ?',
          reponse_polie: 'Mbo-té ka-ka, ma-ton-do.',
          accueil: 'Oui-za mbo-té, a-wé-yi ndén-da kou-sa-di-sa ?',
          prix: 'Ki-ma kia-ki nta-lou kwa ?',
          negociation: 'Nta-lou ya nsou-ka kwa ?',
        },
      },
    },
  },
  {
    fiche_id: 2,
    pays: 'Mali',
    indicatif: '+223',
    sous_region: "Afrique de l'Ouest",
    zones: [
      {
        zone_id: 'ML-BKO',
        nom_zone: 'Bamako, Koulikoro, Sikasso & Ségou',
        langue_code: 'bam',
        langue_nom: 'Bambara (Bamanankan)',
        aliases: ['bambara', 'bamanankan', 'bamana', 'bm', 'bam'],
        exception_commerce:
          "Le Bambara (Bamanankan) est la grande langue véhiculaire des marchés du Mali (Bamako, Ségou, Sikasso, Kayes), complétée par le Français pour les documents administratifs et contrats commerciaux.",
      },
    ],
    expressions: {
      bam: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'I ni sogoma / Ka kɛnɛ wa ?',
          reponse_polie: 'Tɔɔrɔ tɛ, a ni ce.',
          accueil: 'Bisimila, n bɛ se ka i dɛmɛ cogo di ?',
          prix: 'Nin sɔngɔ ye joli ye ?',
          negociation: 'A laban sɔngɔ ye joli ye ?',
        },
        phonetics: {
          salutation: 'I ni so-go-ma / Ka ké-né wa ?',
          reponse_polie: 'Tô-rô té, a ni tché.',
          accueil: 'Bi-si-mi-la, n bé sé ka i dé-mé tcho-go di ?',
          prix: 'Nin son-gô yé djo-li yé ?',
          negociation: 'A la-ban son-gô yé djo-li yé ?',
        },
      },
    },
  },
  {
    fiche_id: 3,
    pays: 'Sénégal',
    indicatif: '+221',
    sous_region: "Afrique de l'Ouest",
    zones: [
      {
        zone_id: 'SN-DKR',
        nom_zone: 'Dakar, Thiès, Saint-Louis & Touba',
        langue_code: 'wol',
        langue_nom: 'Wolof',
        aliases: ['wolof', 'ouolof', 'wo', 'wol'],
        exception_commerce:
          'Le Wolof domine les échanges commerciaux à Dakar, Thiès, Touba et sur la côte sénégalaise, avec le Français pour les contrats et démarches officielles.',
      },
    ],
    expressions: {
      wol: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Salam aleekum / Nanga def ?',
          reponse_polie: 'Maa ngi fi rekk, jërëjëf.',
          accueil: 'Dalal ak jàmm, nan laa la mëna dimbalé ?',
          prix: 'Lii ñaata lay jar ?',
          negociation: 'Ñaata mooy mujj gi ?',
        },
        phonetics: {
          salutation: 'Sa-lam a-lé-koum / Nan-ga déf ?',
          reponse_polie: 'Mân-gui fi rék, djé-ré-djéf.',
          accueil: 'Da-lal ak djam, nan lâ la mé-na dim-ba-lé ?',
          prix: 'Li nia-ta laï djar ?',
          negociation: 'Nia-ta moï moudj gui ?',
        },
      },
    },
  },
  {
    fiche_id: 4,
    pays: "Afrique de l'Est (Kenya · Tanzanie)",
    indicatif: '+254 / +255',
    sous_region: "Afrique de l'Est & Grands Lacs",
    zones: [
      {
        zone_id: 'EA-SWH',
        nom_zone: 'Nairobi, Mombasa, Dar es Salaam & Zanzibar',
        langue_code: 'swh',
        langue_nom: 'Swahili (Kiswahili)',
        aliases: ['swahili', 'kiswahili', 'sw', 'swh', 'swa'],
        exception_commerce:
          "Le Kiswahili est la langue officielle et commerciale majeure en Tanzanie, au Kenya, en Ouganda et dans l'Est de la RDC, souvent accompagné de l'Anglais ou du Français selon le partenaire.",
      },
    ],
    expressions: {
      swh: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Jambo / Habari gani ?',
          reponse_polie: 'Nzuri sana, asante.',
          accueil: 'Karibu, naweza kukusaidia vipi ?',
          prix: 'Hii ni shilingi ngapi ?',
          negociation: 'Bei ya mwisho ni ngapi ?',
        },
        phonetics: {
          salutation: 'Djam-bo / Ha-ba-ri ga-ni ?',
          reponse_polie: 'Nzou-ri sa-na, a-san-té.',
          accueil: 'Ka-ri-bou, na-wé-za kou-kou-sa-ï-di-a vi-pi ?',
          prix: 'Hi-i ni chi-lin-gui nga-pi ?',
          negociation: 'Bé-ï ya moui-cho ni nga-pi ?',
        },
      },
    },
  },
  {
    fiche_id: 5,
    pays: 'Nigeria & Bénin',
    indicatif: '+234 / +229',
    sous_region: "Afrique de l'Ouest",
    zones: [
      {
        zone_id: 'NG-YOR',
        nom_zone: 'Lagos, Ibadan, Abeokuta & Porto-Novo',
        langue_code: 'yor',
        langue_nom: 'Yoruba (Èdè Yorùbá)',
        aliases: ['yoruba', 'yorùbá', 'ede yoruba', 'yo', 'yor'],
        exception_commerce:
          "Le Yoruba structure les grands marchés du Sud-Ouest du Nigeria (Lagos, Ibadan) et du Bénin, complété par l'Anglais au Nigeria et le Français au Bénin.",
      },
    ],
    expressions: {
      yor: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'E kaaro / Bawo ni ?',
          reponse_polie: 'Mo wa dada, e se.',
          accueil: 'E kaabo, bawo ni mo se le ran yin lowo ?',
          prix: 'Elo ni eleyi ?',
          negociation: 'Elo ni owo ikeyin ?',
        },
        phonetics: {
          salutation: 'É kâ-ro / Ba-wo ni ?',
          reponse_polie: 'Mo wa da-da, é ché.',
          accueil: 'É kâ-bo, ba-wo ni mo ché lé ran yin lo-wo ?',
          prix: 'É-lo ni é-lé-yi ?',
          negociation: 'É-lo ni o-wo i-ké-yin ?',
        },
      },
    },
  },
  {
    fiche_id: 6,
    pays: 'Niger & Nord Nigeria',
    indicatif: '+227 / +234',
    sous_region: "Afrique de l'Ouest & Sahel",
    zones: [
      {
        zone_id: 'NE-HAU',
        nom_zone: 'Niamey, Zinder, Kano & Katsina',
        langue_code: 'hau',
        langue_nom: 'Haoussa (Hausa)',
        aliases: ['haoussa', 'hausa', 'harshen hausa', 'ha', 'hau'],
        exception_commerce:
          "Le Haoussa est la grande langue commerciale du Sahel et d'Afrique de l'Ouest (Niger, Nord Nigeria, Tchad, Nord Cameroun), appuyée par le Français ou l'Anglais selon le pays.",
      },
    ],
    expressions: {
      hau: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Sannu / Yaya aiki ?',
          reponse_polie: 'Lafiya lau, na gode.',
          accueil: 'Barka da zuwa, ta yaya zan taimake ka ?',
          prix: 'Nawa ne kudin wannan ?',
          negociation: 'Nawa ne farashin karshe ?',
        },
        phonetics: {
          salutation: 'San-nou / Ya-ya a-ï-ki ?',
          reponse_polie: 'La-fi-ya laou, na go-dé.',
          accueil: 'Bar-ka da zou-wa, ta ya-ya zan ta-ï-ma-ké ka ?',
          prix: 'Na-wa né kou-din wan-nan ?',
          negociation: 'Na-wa né fa-ra-chin kar-ché ?',
        },
      },
    },
  },
  {
    fiche_id: 7,
    pays: 'Espace Francophone (Afrique & Monde)',
    indicatif: '+242 / +225 / +221',
    sous_region: 'Francophonie',
    zones: [
      {
        zone_id: 'FR-INT',
        nom_zone: "Afrique Centrale & de l'Ouest · International",
        langue_code: 'fra',
        langue_nom: 'Français',
        aliases: ['français', 'francais', 'french', 'fr', 'fra'],
        exception_commerce:
          "Langue de travail administrative, juridique et commerciale dans les pays francophones d'Afrique, complétée par les langues nationales sur les marchés locaux.",
      },
    ],
    expressions: {
      fra: {
        a_confirmer_terrain: false,
        usages: VOICE_INTERNATIONAL_LANGS.fr.usages,
        phonetics: VOICE_INTERNATIONAL_LANGS.fr.phonetics,
      },
    },
  },
  {
    fiche_id: 8,
    pays: 'Espace Anglophone (Afrique & Monde)',
    indicatif: '+234 / +233 / +254',
    sous_region: 'Afrique anglophone & International',
    zones: [
      {
        zone_id: 'EN-INT',
        nom_zone: 'Nigeria, Ghana, Kenya, Afrique du Sud & International',
        langue_code: 'eng',
        langue_nom: 'Anglais',
        aliases: ['anglais', 'english', 'en', 'eng'],
        exception_commerce:
          "Langue commerciale et technologique majeure en Afrique de l'Est, australe et anglophone de l'Ouest, indispensable pour les échanges internationaux.",
      },
    ],
    expressions: {
      eng: {
        a_confirmer_terrain: false,
        usages: VOICE_INTERNATIONAL_LANGS.en.usages,
        phonetics: VOICE_INTERNATIONAL_LANGS.en.phonetics,
      },
    },
  },
  {
    fiche_id: 9,
    pays: 'Angola & Mozambique (Espace Lusophone)',
    indicatif: '+244 / +258',
    sous_region: 'Afrique Australe & Centrale',
    zones: [
      {
        zone_id: 'PT-AFR',
        nom_zone: 'Luanda, Cabinda & Maputo',
        langue_code: 'por',
        langue_nom: 'Portugais',
        aliases: ['portugais', 'português', 'portugues', 'portuguese', 'pt', 'por'],
        exception_commerce:
          'Langue officielle en Angola (notamment le Cabinda frontalier du Congo) et au Mozambique pour les échanges portuaires, pétroliers et commerciaux.',
      },
    ],
    expressions: {
      por: {
        a_confirmer_terrain: false,
        usages: VOICE_INTERNATIONAL_LANGS.pt.usages,
        phonetics: VOICE_INTERNATIONAL_LANGS.pt.phonetics,
      },
    },
  },
  {
    fiche_id: 10,
    pays: 'Afrique du Nord & Monde Arabe',
    indicatif: '+212 / +213 / +20',
    sous_region: 'Afrique du Nord & Sahel',
    zones: [
      {
        zone_id: 'AR-AFR',
        nom_zone: 'Maghreb, Égypte & Tchad',
        langue_code: 'arb',
        langue_nom: 'Arabe standard',
        aliases: ['arabe', 'arabe standard', 'arabic', 'ar', 'arb'],
        exception_commerce:
          "Langue officielle des échanges commerciaux en Afrique du Nord, souvent complétée par le Français ou l'Anglais dans les contrats internationaux.",
      },
    ],
    expressions: {
      arb: {
        a_confirmer_terrain: false,
        usages: VOICE_INTERNATIONAL_LANGS.ar.usages,
        phonetics: VOICE_INTERNATIONAL_LANGS.ar.phonetics,
      },
    },
  },
  {
    fiche_id: 11,
    pays: 'Tchad',
    indicatif: '+235',
    sous_region: 'Afrique Centrale',
    zones: [
      {
        zone_id: 'TD-NDJ',
        nom_zone: "N'Djaména, Abéché & Centre",
        langue_code: 'shu',
        langue_nom: 'Arabe tchadien (Choa)',
        aliases: [
          'arabe tchadien',
          'arabe tchadien (choa)',
          'arabe choa',
          'arabe véhiculaire du tchad',
          'arabiya tchadeya',
          'choa',
          'shu',
        ],
        exception_commerce:
          "Arabe tchadien & Sara dominants dans le commerce quotidien (complétés par le Français et l'Arabe standard pour l'administration et les contrats officiels).",
      },
      {
        zone_id: 'TD-SUD',
        nom_zone: 'Moundou, Sarh & Sud',
        langue_code: 'sba',
        langue_nom: 'Sara (Ngambay)',
        aliases: ['sara (ngambay)', 'sara', 'ngambay', 'sar', 'sara / ngambay', 'sba'],
        exception_commerce:
          "Arabe tchadien & Sara dominants dans le commerce quotidien (complétés par le Français et l'Arabe standard pour l'administration et les contrats officiels).",
      },
    ],
    expressions: {
      shu: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Salaam alekoum / Lalêkou / Inta afé ?',
          reponse_polie: 'Alekoum salaam, ana afé, shukkran.',
          accueil: "Marhaban, kef ana nagdar ni'aawinak ?",
          prix: 'Da bekam ?',
          negociation: 'Naggis al-taman chiya, min fadlak.',
        },
        phonetics: {
          salutation: 'Sa-lam a-lé-koum, la-lé-kou, in-ta a-fé ?',
          reponse_polie: 'A-lé-koum sa-lam, a-na a-fé, chouk-rane.',
          accueil: 'Mar-ha-bane, kéf a-na nag-dar ni-a-wi-nak ?',
          prix: 'Da bé-kam ?',
          negociation: 'Nag-guiss al-ta-mane chi-ya, mine fad-lak.',
        },
      },
      sba: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Lale / I bi kɔɔ ?',
          reponse_polie: 'M-bi kɔɔ, m-gèè rɔɔ.',
          accueil: 'Lale, m-a dɔɔ i ɓa ?',
          prix: 'Gɔɔ ne ɓa ?',
          negociation: 'Tɔɔ gɔɔ ne tɔ.',
        },
        phonetics: {
          salutation: 'La-lé, i bi kô ?',
          reponse_polie: 'M-bi kô, m-gué rô.',
          accueil: 'La-lé, m-a dô i ba ?',
          prix: 'Gô né ba ?',
          negociation: 'Tô gô né tô.',
        },
      },
    },
  },
  {
    fiche_id: 12,
    pays: 'République Centrafricaine',
    indicatif: '+236',
    sous_region: 'Afrique Centrale (CEMAC)',
    zones: [
      {
        zone_id: 'CF-BGF',
        nom_zone: 'Bangui & Fleuve Oubangui',
        langue_code: 'sag',
        langue_nom: 'Sango',
        aliases: ['sango', 'sangho', 'sängö', 'sg', 'sag'],
        exception_commerce:
          'Le Sango est la langue nationale de République Centrafricaine, très utilisée dans les échanges fluviaux et commerciaux entre Bangui et Brazzaville avec le Français.',
      },
    ],
    expressions: {
      sag: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Bara ala / Tene ti mo ?',
          reponse_polie: 'Mbi yeke nzoni, singila.',
          accueil: 'Gue nzoni, mbi lingbi ti mû maboko na mo tongana nyen ?',
          prix: 'Ngere ni yeke oke ?',
          negociation: 'Ndangba ngere ni yeke oke ?',
        },
        phonetics: {
          salutation: 'Ba-ra a-la / Té-né ti mo ?',
          reponse_polie: 'Mbi yé-ké nzo-ni, sin-gui-la.',
          accueil: 'Gué nzo-ni, mbi lin-gbi ti mou ma-bo-ko na mo ton-ga-na nyén ?',
          prix: 'Ngué-ré ni yé-ké o-ké ?',
          negociation: 'Ndan-gba ngué-ré ni yé-ké o-ké ?',
        },
      },
    },
  },
  {
    fiche_id: 13,
    pays: 'Guinée équatoriale & Espace Hispanophone',
    indicatif: '+240',
    sous_region: 'Afrique Centrale (CEMAC) & Monde',
    zones: [
      {
        zone_id: 'ES-INT',
        nom_zone: 'Malabo, Bata & International',
        langue_code: 'esp',
        langue_nom: 'Espagnol',
        aliases: ['espagnol', 'español', 'spanish', 'es', 'esp'],
        exception_commerce:
          "Langue officielle en Guinée équatoriale (CEMAC) et partenaire international important, souvent accompagnée du Français dans la sous-région.",
      },
    ],
    expressions: {
      esp: {
        a_confirmer_terrain: false,
        usages: VOICE_INTERNATIONAL_LANGS.es.usages,
        phonetics: VOICE_INTERNATIONAL_LANGS.es.phonetics,
      },
    },
  },
  {
    fiche_id: 14,
    pays: 'République Démocratique du Congo',
    indicatif: '+243',
    sous_region: 'Afrique Centrale',
    zones: [
      {
        zone_id: 'CD-KSA',
        nom_zone: 'Kasaï & Centre RDC (Mbuji-Mayi, Kananga)',
        langue_code: 'lua',
        langue_nom: 'Tshiluba',
        aliases: ['tshiluba', 'ciluba', 'cilubà', 'luba-kasai', 'lua'],
        exception_commerce:
          'Le Tshiluba est langue nationale officielle en RDC avec le Lingala, le Kikongo et le Swahili, complété par le Français pour les contrats et actes administratifs.',
      },
    ],
    expressions: {
      lua: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Moyo / Bikole munyi ?',
          reponse_polie: 'Bimpe, tuasakidila.',
          accueil: 'Tuasakidila, mbiyi munyi mu kukwambuluisha ?',
          prix: 'Bintu ebi mushinga wabi bishi ?',
          negociation: 'Mushinga wa ndekelu mbishi ?',
        },
        phonetics: {
          salutation: 'Mo-yo / Bi-ko-lé mou-nyi ?',
          reponse_polie: 'Bim-pé, tou-a-sa-ki-di-la.',
          accueil: 'Tou-a-sa-ki-di-la, mbi-yi mou-nyi mou kou-kwam-bou-lou-i-cha ?',
          prix: 'Bin-tou é-bi mou-chin-ga wa-bi bi-chi ?',
          negociation: 'Mou-chin-ga wa ndé-ké-lou mbi-chi ?',
        },
      },
    },
  },
  {
    fiche_id: 15,
    pays: 'Rwanda',
    indicatif: '+250',
    sous_region: 'Afrique Centrale & Grands Lacs',
    zones: [
      {
        zone_id: 'RW-KGL',
        nom_zone: 'Kigali, Butare, Gisenyi & Rubavu',
        langue_code: 'kin',
        langue_nom: 'Kinyarwanda',
        aliases: ['kinyarwanda', 'ikinyarwanda', 'rwanda', 'rw', 'kin'],
        exception_commerce:
          "Le Kinyarwanda est la langue officielle et nationale du Rwanda, utilisée avec l'Anglais, le Français et le Kiswahili sur les corridors commerciaux des Grands Lacs.",
      },
    ],
    expressions: {
      kin: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Muraho / Amakuru ?',
          reponse_polie: 'Ni meza, murakoze.',
          accueil: 'Murakaza neza, nabafasha nte ?',
          prix: 'Iki kigura angahe ?',
          negociation: 'Igiciro cya nyuma ni angahe ?',
        },
        phonetics: {
          salutation: 'Mou-ra-ho / A-ma-kou-rou ?',
          reponse_polie: 'Ni mé-za, mou-ra-ko-zé.',
          accueil: 'Mou-ra-ka-za né-za, na-ba-fa-cha nté ?',
          prix: 'I-ki ki-gou-ra an-ga-hé ?',
          negociation: 'I-gui-tchi-ro tcha nyou-ma ni an-ga-hé ?',
        },
      },
    },
  },
  {
    fiche_id: 16,
    pays: 'Burundi',
    indicatif: '+257',
    sous_region: 'Afrique Centrale & Grands Lacs',
    zones: [
      {
        zone_id: 'BI-BJM',
        nom_zone: 'Bujumbura, Gitega & Lac Tanganyika',
        langue_code: 'run',
        langue_nom: 'Kirundi',
        aliases: ['kirundi', 'ikirundi', 'rundi', 'rn', 'run'],
        exception_commerce:
          'Le Kirundi est langue officielle nationale au Burundi avec le Français, très présent dans les échanges commerciaux du bassin du lac Tanganyika.',
      },
    ],
    expressions: {
      run: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Bwakeye / Amakuru ?',
          reponse_polie: 'Ni meza, murakoze.',
          accueil: 'Kaze, nobafasha iki ?',
          prix: 'Iki kigura angahe ?',
          negociation: 'Igiciro ca nyuma ni angahe ?',
        },
        phonetics: {
          salutation: 'Bou-a-ké-yé / A-ma-kou-rou ?',
          reponse_polie: 'Ni mé-za, mou-ra-ko-zé.',
          accueil: 'Ka-zé, no-ba-fa-cha i-ki ?',
          prix: 'I-ki ki-gou-ra an-ga-hé ?',
          negociation: 'I-gui-tchi-ro tcha nyou-ma ni an-ga-hé ?',
        },
      },
    },
  },
  {
    fiche_id: 17,
    pays: 'Éthiopie',
    indicatif: '+251',
    sous_region: "Afrique de l'Est & Corne de l'Afrique",
    zones: [
      {
        zone_id: 'ET-AMH',
        nom_zone: 'Addis-Abeba & Hauts Plateaux',
        langue_code: 'amh',
        langue_nom: 'Amharique',
        aliases: ['amharique', 'amharic', 'amarəñña', 'amarenna', 'am', 'amh'],
        exception_commerce:
          "L'Amharique est langue de travail officielle fédérale en Éthiopie, complétée par l'Oromo, le Tigrigna et l'Anglais des affaires à Addis-Abeba.",
      },
      {
        zone_id: 'ET-ORM',
        nom_zone: 'Oromia, Adama & Jimma',
        langue_code: 'orm',
        langue_nom: 'Oromo',
        aliases: ['oromo', 'afaan oromoo', 'oromiffa', 'om', 'orm'],
        exception_commerce:
          "L'Oromo (Afaan Oromoo) est une langue officielle régionale majeure en Éthiopie, incontournable sur les marchés agricoles et corridors vers le Kenya.",
      },
    ],
    expressions: {
      amh: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'ሰላም / እንደምን ነህ ? (Selam / Endemin neh ?)',
          reponse_polie: 'ደህና ነኝ፣ አመሰግናለሁ። (Dehna negn, ameseginalehu.)',
          accueil: 'እንኳን ደህና መጡ፣ ምን ልርዳዎ ? (Enkwan dehna metu, min lirdawo ?)',
          prix: 'ይህ ስንት ነው ? (Yih sint new ?)',
          negociation: 'የመጨረሻው ዋጋ ስንት ነው ? (Yemechereshaw waga sint new ?)',
        },
        phonetics: {
          salutation: 'Sé-lam / Én-dé-min néh ?',
          reponse_polie: 'Déh-na négn, a-mé-sé-gui-na-lé-hou.',
          accueil: 'Én-kwan déh-na mé-tou, min lir-da-wo ?',
          prix: 'Yih sint néw ?',
          negociation: 'Yé-mé-tché-ré-chaou wa-ga sint néw ?',
        },
      },
      orm: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Akkam / Nagaa dhaa ?',
          reponse_polie: 'Nagaadha, galatoomi.',
          accueil: 'Baga nagaan dhuftan, maal isin gargaaru ?',
          prix: 'Kuni meeqa ?',
          negociation: 'Gatiin isa dhumaa meeqa ?',
        },
        phonetics: {
          salutation: 'Ak-kam / Na-gâ dhâ ?',
          reponse_polie: 'Na-gâ-dha, ga-la-tô-mi.',
          accueil: 'Ba-ga na-gân dhouf-tane, mâl i-sine gar-gâ-rou ?',
          prix: 'Kou-ni mé-ka ?',
          negociation: 'Ga-tine i-sa dhou-mâ mé-ka ?',
        },
      },
    },
  },
  {
    fiche_id: 18,
    pays: 'Érythrée & Éthiopie (Tigré)',
    indicatif: '+291 / +251',
    sous_region: "Corne de l'Afrique",
    zones: [
      {
        zone_id: 'ER-TIR',
        nom_zone: 'Asmara, Massawa & Mekele',
        langue_code: 'tir',
        langue_nom: 'Tigrigna',
        aliases: ['tigrigna', 'tigrinya', 'təgrəñña', 'tegrenna', 'ti', 'tir'],
        exception_commerce:
          "Le Tigrigna est langue officielle en Érythrée et dans le nord de l'Éthiopie, accompagnée de l'Arabe et de l'Anglais pour les échanges portuaires en mer Rouge.",
      },
    ],
    expressions: {
      tir: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'ሰላም / ከመይ ኣለኻ ? (Selam / Kemey alekha ?)',
          reponse_polie: 'ጽቡቕ፣ የቐንየለይ። (Tsibuq, yeqenyeley.)',
          accueil: 'እንቋዕ ብደሓን መጻእኩም፣ እንታይ ክሕግዘኩም ? (Enkwae bidehan metsakum, entay kihigizekum ?)',
          prix: 'እዚ ክንደይ እዩ ? (Ezi kindey iyu ?)',
          negociation: 'ናይ መወዳእታ ዋጋ ክንደይ እዩ ? (Nay mewedaeta waga kindey iyu ?)',
        },
        phonetics: {
          salutation: 'Sé-lam / Ké-méï a-lé-kha ?',
          reponse_polie: 'Tsi-bouk, yé-ké-nyé-léï.',
          accueil: 'Én-kwa-é bi-dé-hane mé-tsa-koum, én-taï ki-hi-gui-zé-koum ?',
          prix: 'É-zi kin-déï i-you ?',
          negociation: 'Naï mé-wé-da-é-ta wa-ga kin-déï i-you ?',
        },
      },
    },
  },
  {
    fiche_id: 19,
    pays: 'Somalie · Djibouti · Éthiopie',
    indicatif: '+252 / +253',
    sous_region: "Corne de l'Afrique",
    zones: [
      {
        zone_id: 'SO-SOM',
        nom_zone: 'Mogadiscio, Hargeisa & Djibouti-Ville',
        langue_code: 'som',
        langue_nom: 'Somali',
        aliases: ['somali', 'af-soomaali', 'somalien', 'so', 'som'],
        exception_commerce:
          "Le Somali est langue officielle en Somalie et langue nationale à Djibouti et en Éthiopie (région Somali), complétée par l'Arabe, le Français à Djibouti et l'Anglais.",
      },
      {
        zone_id: 'DJ-AAR',
        nom_zone: 'Tadjourah, Obock, Assab & Afar',
        langue_code: 'aar',
        langue_nom: 'Afar',
        aliases: ['afar', 'qafar af', 'danakil', 'aa', 'aar'],
        exception_commerce:
          "L'Afar est langue officielle nationale à Djibouti, en Érythrée et en Éthiopie, essentielle pour le négoce maritime et les corridors logistiques Djibouti–Addis-Abeba.",
      },
    ],
    expressions: {
      som: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Salaamu calaykum / Sidee tahay ?',
          reponse_polie: 'Waan fiicanahay, mahadsanid.',
          accueil: 'Soo dhawoow, sideen kuu caawin karaa ?',
          prix: 'Kani waa imisa ?',
          negociation: 'Qiimaha ugu dambeeya waa imisa ?',
        },
        phonetics: {
          salutation: 'Sa-lâ-mou a-laï-koum / Si-dé ta-haï ?',
          reponse_polie: 'Wân fî-tcha-na-haï, ma-had-sa-nid.',
          accueil: 'Sô dha-wôw, si-déne kou â-wine ka-râ ?',
          prix: 'Ka-ni wâ i-mi-sa ?',
          negociation: 'Kî-ma-ha ou-gou dam-bé-ya wâ i-mi-sa ?',
        },
      },
      aar: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Nagaata / Maqanay ?',
          reponse_polie: 'Meqe, gadda gey.',
          accueil: 'Arciba, maca kok cato ?',
          prix: 'Taha magidey ?',
          negociation: 'Ellekabo limo magidey ?',
        },
        phonetics: {
          salutation: 'Na-gâ-ta / Ma-ka-naï ?',
          reponse_polie: 'Mé-ké, gad-da guéï.',
          accueil: 'Ar-tchi-ba, ma-a kok tcha-to ?',
          prix: 'Ta-ha ma-gui-déï ?',
          negociation: 'Él-lé-ka-bo li-mo ma-gui-déï ?',
        },
      },
    },
  },
  {
    fiche_id: 20,
    pays: 'Madagascar',
    indicatif: '+261',
    sous_region: 'Afrique Australe & Océan Indien',
    zones: [
      {
        zone_id: 'MG-TNR',
        nom_zone: 'Antananarivo, Toamasina & Mahajanga',
        langue_code: 'mlg',
        langue_nom: 'Malgache',
        aliases: ['malgache', 'malagasy', 'mg', 'mlg'],
        exception_commerce:
          'Le Malgache est langue officielle et nationale de Madagascar avec le Français pour les contrats commerciaux, portuaires et administratifs.',
      },
    ],
    expressions: {
      mlg: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Salama / Manao ahoana ianao ?',
          reponse_polie: 'Tsara fa misaotra.',
          accueil: 'Tonga soa, inona no azoko anampiana anao ?',
          prix: 'Ohatrinona ity ?',
          negociation: 'Ohatrinona ny vidiny farany ?',
        },
        phonetics: {
          salutation: 'Sa-la-ma / Ma-nao a-hoa-na i-a-nao ?',
          reponse_polie: 'Tsa-ra fa mi-sao-tra.',
          accueil: 'Ton-ga soa, i-no-na no a-zo-ko a-nam-pia-na a-nao ?',
          prix: 'O-ha-tri-no-na i-ti ?',
          negociation: 'O-ha-tri-no-na ni vi-di-ni fa-ra-ni ?',
        },
      },
    },
  },
  {
    fiche_id: 21,
    pays: 'Comores',
    indicatif: '+269',
    sous_region: 'Afrique Australe & Océan Indien',
    zones: [
      {
        zone_id: 'KM-MOR',
        nom_zone: 'Moroni, Mutsamudu & Fomboni',
        langue_code: 'zdj',
        langue_nom: 'Comorien',
        aliases: ['comorien', 'shikomori', 'shimasiwa', 'shingazidja', 'zdj'],
        exception_commerce:
          "Le Comorien (Shikomori) est langue officielle de l'Union des Comores avec le Français et l'Arabe.",
      },
    ],
    expressions: {
      zdj: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Bariza / Jeje ?',
          reponse_polie: 'Ndjema, marahaba.',
          accueil: 'Karibu, ngamjo husaidiaje ?',
          prix: 'Yinu ya pesa ngapi ?',
          negociation: 'Bei ya mwisho ni ngapi ?',
        },
        phonetics: {
          salutation: 'Ba-ri-za / Djé-djé ?',
          reponse_polie: 'Ndjé-ma, ma-ra-ha-ba.',
          accueil: 'Ka-ri-bou, ngam-djo hou-sa-ï-dia-djé ?',
          prix: 'Yi-nou ya pé-sa nga-pi ?',
          negociation: 'Bé-ï ya moui-cho ni nga-pi ?',
        },
      },
    },
  },
  {
    fiche_id: 22,
    pays: 'Malawi · Zimbabwe · Zambie',
    indicatif: '+265 / +263 / +260',
    sous_region: 'Afrique Australe',
    zones: [
      {
        zone_id: 'MW-NYA',
        nom_zone: 'Lilongwe, Blantyre & Lusaka',
        langue_code: 'nya',
        langue_nom: 'Chichewa',
        aliases: ['chichewa', 'chinyanja', 'nyanja', 'ny', 'nya'],
        exception_commerce:
          "Le Chichewa (Chinyanja) est langue officielle au Malawi, en Zambie et au Zimbabwe, complétée par l'Anglais sur les corridors SADC.",
      },
      {
        zone_id: 'ZW-SNA',
        nom_zone: 'Harare, Mutare & Masvingo',
        langue_code: 'sna',
        langue_nom: 'Shona',
        aliases: ['shona', 'chishona', 'sn', 'sna'],
        exception_commerce:
          "Le Shona est langue officielle constitutionnelle du Zimbabwe, utilisée au quotidien avec l'Anglais et le Ndébélé.",
      },
      {
        zone_id: 'ZW-NDE',
        nom_zone: 'Bulawayo & Matabeleland',
        langue_code: 'nde',
        langue_nom: 'Ndébélé',
        aliases: ['ndebele', 'ndébélé', 'isindebele', 'nd', 'nde'],
        exception_commerce:
          "Le Ndébélé (IsiNdebele) est langue officielle au Zimbabwe et en Afrique du Sud, facilitant les échanges transfrontaliers.",
      },
    ],
    expressions: {
      nya: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Moni / Muli bwanji ?',
          reponse_polie: 'Ndili bwino, zikomo.',
          accueil: 'Takulandirani, ndingakuthandizeni bwanji ?',
          prix: 'Ichi ndi ndalama zingati ?',
          negociation: 'Mtengo womaliza ndi wotani ?',
        },
        phonetics: {
          salutation: 'Mo-ni / Mou-li bwan-dji ?',
          reponse_polie: 'Ndi-li bwi-no, zi-ko-mo.',
          accueil: 'Ta-kou-lan-di-ra-ni, ndin-ga-kou-than-di-zé-ni bwan-dji ?',
          prix: 'I-tchi ndi nda-la-ma zin-ga-ti ?',
          negociation: 'Mtén-go wo-ma-li-za ndi wo-ta-ni ?',
        },
      },
      sna: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Mhoro / Makadii ?',
          reponse_polie: 'Ndiripo zvangu, maita basa.',
          accueil: 'Mauya, ndingakubatsirai sei ?',
          prix: 'Ichi chinoita marii ?',
          negociation: 'Mutengo wekupedzisira ndewupi ?',
        },
        phonetics: {
          salutation: 'Mho-ro / Ma-ka-di-i ?',
          reponse_polie: 'Ndi-ri-po zvan-gou, ma-ï-ta ba-sa.',
          accueil: 'Ma-ou-ya, ndin-ga-kou-ba-tsi-ra-ï sé-ï ?',
          prix: 'I-tchi tchi-no-ï-ta ma-ri-i ?',
          negociation: 'Mou-tén-go wé-kou-pé-dzi-si-ra ndé-wou-pi ?',
        },
      },
      nde: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Salibonani / Linjani ?',
          reponse_polie: 'Sikhona, siyabonga.',
          accueil: 'Wamukelekile, ngingakusiza ngani ?',
          prix: 'Lokhu kubiza malini ?',
          negociation: 'Intengo yokucina yimalini ?',
        },
        phonetics: {
          salutation: 'Sa-li-bo-na-ni / Lin-dja-ni ?',
          reponse_polie: 'Si-kho-na, si-ya-bon-ga.',
          accueil: 'Wa-mou-ké-lé-ki-lé, ngin-ga-kou-si-za nga-ni ?',
          prix: 'Lo-khou kou-bi-za ma-li-ni ?',
          negociation: 'In-tén-go yo-kou-tchi-na yi-ma-li-ni ?',
        },
      },
    },
  },
  {
    fiche_id: 23,
    pays: 'Lesotho & Botswana',
    indicatif: '+266 / +267',
    sous_region: 'Afrique Australe',
    zones: [
      {
        zone_id: 'LS-SOT',
        nom_zone: 'Maseru & État Libre',
        langue_code: 'sot',
        langue_nom: 'Sesotho',
        aliases: ['sesotho', 'sotho du sud', 'st', 'sot'],
        exception_commerce:
          "Le Sesotho est langue officielle au Lesotho, en Afrique du Sud et au Zimbabwe, courante dans les échanges régionaux avec l'Anglais.",
      },
      {
        zone_id: 'BW-TSN',
        nom_zone: 'Gaborone, Francistown & Nord-Ouest',
        langue_code: 'tsn',
        langue_nom: 'Setswana',
        aliases: ['setswana', 'tswana', 'tn', 'tsn'],
        exception_commerce:
          "Le Setswana est langue officielle nationale du Botswana et langue officielle en Afrique du Sud.",
      },
    ],
    expressions: {
      sot: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Dumela / O phela joang ?',
          reponse_polie: 'Ke phela hantle, kea leboha.',
          accueil: 'Rea u amohela, nka u thusa joang ?',
          prix: 'Nthwena ke bokae ?',
          negociation: 'Theko ya ho qetela ke bokae ?',
        },
        phonetics: {
          salutation: 'Dou-mé-la / O phé-la djwang ?',
          reponse_polie: 'Ké phé-la han-tlé, ké-a lé-bo-ha.',
          accueil: 'Ré-a ou a-mo-hé-la, nka ou thou-sa djwang ?',
          prix: 'Nthwé-na ké bo-ka-é ?',
          negociation: 'Thé-ko ya ho ké-té-la ké bo-ka-é ?',
        },
      },
      tsn: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Dumela / O tsogile jang ?',
          reponse_polie: 'Ke tsogile sentle, ke a leboga.',
          accueil: 'O amogelesegile, nka go thusa jang ?',
          prix: 'Se ke bokae ?',
          negociation: 'Tlhotlhwa ya bofelo ke bokae ?',
        },
        phonetics: {
          salutation: 'Dou-mé-la / O tso-gui-lé djang ?',
          reponse_polie: 'Ké tso-gui-lé sén-tlé, ké a lé-bo-ga.',
          accueil: 'O a-mo-gué-lé-sé-gui-lé, nka go thou-sa djang ?',
          prix: 'Sé ké bo-ka-é ?',
          negociation: 'Tlho-tlhwa ya bo-fé-lo ké bo-ka-é ?',
        },
      },
    },
  },
  {
    fiche_id: 24,
    pays: 'Eswatini',
    indicatif: '+268',
    sous_region: 'Afrique Australe',
    zones: [
      {
        zone_id: 'SZ-SSW',
        nom_zone: 'Mbabane, Manzini & Mpumalanga',
        langue_code: 'ssw',
        langue_nom: 'Siswati',
        aliases: ['siswati', 'swazi', 'ss', 'ssw'],
        exception_commerce:
          "Le Siswati est langue officielle d'Eswatini et d'Afrique du Sud, utilisée dans les affaires locales aux côtés de l'Anglais.",
      },
    ],
    expressions: {
      ssw: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Sawubona / Unjani ?',
          reponse_polie: 'Ngikhona, ngiyabonga.',
          accueil: 'Wemukelekile, ngingakusita ngani ?',
          prix: 'Loku kubita malini ?',
          negociation: 'Intengo yekugcina yimalini ?',
        },
        phonetics: {
          salutation: 'Sa-wou-bo-na / Oun-dja-ni ?',
          reponse_polie: 'Ngi-kho-na, ngi-ya-bon-ga.',
          accueil: 'Wé-mou-ké-lé-ki-lé, ngin-ga-kou-si-ta nga-ni ?',
          prix: 'Lo-kou kou-bi-ta ma-li-ni ?',
          negociation: 'In-tén-go yé-koug-tchi-na yi-ma-li-ni ?',
        },
      },
    },
  },
  {
    fiche_id: 25,
    pays: 'Afrique du Sud & Namibie',
    indicatif: '+27 / +264',
    sous_region: 'Afrique Australe',
    zones: [
      {
        zone_id: 'ZA-ZUL',
        nom_zone: 'KwaZulu-Natal, Durban & Johannesburg',
        langue_code: 'zul',
        langue_nom: 'IsiZulu',
        aliases: ['isizulu', 'zulu', 'zoulou', 'zu', 'zul'],
        exception_commerce:
          "L'IsiZulu est la langue maternelle la plus parlée et officielle d'Afrique du Sud, incontournable sur les marchés de Durban et Johannesburg.",
      },
      {
        zone_id: 'ZA-XHO',
        nom_zone: 'Cap-Oriental, Port Elizabeth & Le Cap',
        langue_code: 'xho',
        langue_nom: 'IsiXhosa',
        aliases: ['isixhosa', 'xhosa', 'xh', 'xho'],
        exception_commerce:
          "L'IsiXhosa est langue officielle d'Afrique du Sud, largement utilisée dans le commerce régional avec l'Anglais et l'Afrikaans.",
      },
      {
        zone_id: 'ZA-NSO',
        nom_zone: 'Limpopo & Polokwane',
        langue_code: 'nso',
        langue_nom: 'Sepedi',
        aliases: ['sepedi', 'sesotho sa leboa', 'sotho du nord', 'nso'],
        exception_commerce:
          "Le Sepedi (Sesotho sa Leboa) est langue officielle d'Afrique du Sud, très répandue dans le nord du pays et les échanges miniers et agricoles.",
      },
      {
        zone_id: 'ZA-TSO',
        nom_zone: 'Limpopo Est & Sud Mozambique',
        langue_code: 'tso',
        langue_nom: 'Xitsonga',
        aliases: ['xitsonga', 'tsonga', 'ts', 'tso'],
        exception_commerce:
          'Le Xitsonga est langue officielle en Afrique du Sud et parlée au sud du Mozambique, facilitant le négoce transfrontalier vers Maputo.',
      },
      {
        zone_id: 'ZA-VEN',
        nom_zone: 'Vhembe & Limpopo Nord',
        langue_code: 'ven',
        langue_nom: 'Tshivenda',
        aliases: ['tshivenda', 'tshivenḓa', 'venda', 've', 'ven'],
        exception_commerce:
          "Le Tshivenda est langue officielle constitutionnelle d'Afrique du Sud dans la province du Limpopo, aux côtés de l'Anglais.",
      },
      {
        zone_id: 'ZA-AFR',
        nom_zone: 'Cap-Occidental, Pretoria & Windhoek',
        langue_code: 'afr',
        langue_nom: 'Afrikaans',
        aliases: ['afrikaans', 'af', 'afr'],
        exception_commerce:
          "L'Afrikaans est langue officielle en Afrique du Sud et langue nationale en Namibie, utilisée dans l'agro-industrie et la logistique australe.",
      },
    ],
    expressions: {
      zul: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Sawubona / Unjani ?',
          reponse_polie: 'Ngikhona, ngiyabonga.',
          accueil: 'Wamukelekile, ngingakusiza ngani ?',
          prix: 'Lokhu kubiza malini ?',
          negociation: 'Intengo yokugcina yimalini ?',
        },
        phonetics: {
          salutation: 'Sa-wou-bo-na / Oun-dja-ni ?',
          reponse_polie: 'Ngi-kho-na, ngi-ya-bon-ga.',
          accueil: 'Wa-mou-ké-lé-ki-lé, ngin-ga-kou-si-za nga-ni ?',
          prix: 'Lo-khou kou-bi-za ma-li-ni ?',
          negociation: 'In-tén-go yo-koug-tchi-na yi-ma-li-ni ?',
        },
      },
      xho: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Molo / Unjani ?',
          reponse_polie: 'Ndiphilile, enkosi.',
          accueil: 'Wamkelekile, ndingakunceda njani ?',
          prix: 'Yimalini le nto ?',
          negociation: 'Leliphi ixabiso lokugqibela ?',
        },
        phonetics: {
          salutation: 'Mo-lo / Oun-dja-ni ?',
          reponse_polie: 'Ndi-phi-li-lé, én-ko-si.',
          accueil: 'Wam-ké-lé-ki-lé, ndin-ga-kou-nké-da ndja-ni ?',
          prix: 'Yi-ma-li-ni lé nto ?',
          negociation: 'Lé-li-phi i-xa-bi-so lo-kou-kwi-bé-la ?',
        },
      },
      nso: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Thobela / Le kae ?',
          reponse_polie: 'Ke gona, ke a leboga.',
          accueil: 'O amogetswe, nka go thuša bjang ?',
          prix: 'Se ke bokae ?',
          negociation: 'Theko ya mafelelo ke bokae ?',
        },
        phonetics: {
          salutation: 'Tho-bé-la / Lé ka-é ?',
          reponse_polie: 'Ké go-na, ké a lé-bo-ga.',
          accueil: 'O a-mo-gué-tswé, nka go thou-cha bjang ?',
          prix: 'Sé ké bo-ka-é ?',
          negociation: 'Thé-ko ya ma-fé-lé-lo ké bo-ka-é ?',
        },
      },
      tso: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Avuxeni / Ku njhani ?',
          reponse_polie: 'Ndzi kona, ndza khensa.',
          accueil: 'Mi amukeriwile, ndzi nga mi pfuna njhani ?',
          prix: 'Xilo lexi i mali muni ?',
          negociation: 'Nxavo wo hetelela i mali muni ?',
        },
        phonetics: {
          salutation: 'A-vou-ché-ni / Kou ndjha-ni ?',
          reponse_polie: 'Ndzi ko-na, ndza khén-sa.',
          accueil: 'Mi a-mou-ké-ri-wi-lé, ndzi nga mi pfou-na ndjha-ni ?',
          prix: 'Chi-lo lé-chi i ma-li mou-ni ?',
          negociation: 'Nxa-vo wo hé-té-lé-la i ma-li mou-ni ?',
        },
      },
      ven: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Ndaa / Vho vuwa hani ?',
          reponse_polie: 'Ndi hone, ndo livhuwa.',
          accueil: 'Vho ṱanganedzwa, ndi nga vha thusa hani ?',
          prix: 'Ichi tshi ita vhugai ?',
          negociation: 'Mutengo wa u fhedzisela ndi vhugai ?',
        },
        phonetics: {
          salutation: 'Ndâ / Vho vou-wa ha-ni ?',
          reponse_polie: 'Ndi ho-né, ndo li-vou-wa.',
          accueil: 'Vho ta-nga-néd-zwa, ndi nga va thou-sa ha-ni ?',
          prix: 'I-tchi tchi i-ta vou-ga-ï ?',
          negociation: 'Mou-tén-go wa ou fhé-dzi-sé-la ndi vou-ga-ï ?',
        },
      },
      afr: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Hallo / Hoe gaan dit ?',
          reponse_polie: 'Dit gaan goed, dankie.',
          accueil: 'Welkom, hoe kan ek u help ?',
          prix: 'Hoeveel kos hierdie item ?',
          negociation: 'Wat is die finale prys ?',
        },
        phonetics: {
          salutation: 'Ha-lo / Hou gân dit ?',
          reponse_polie: 'Dit gân gout, dan-ki.',
          accueil: 'Wél-kom, hou kane ék ou hélp ?',
          prix: 'Hou-fil kos hir-di aï-tém ?',
          negociation: 'Vat is di fi-na-lé praïs ?',
        },
      },
    },
  },
  {
    fiche_id: 26,
    pays: 'Maroc & Algérie',
    indicatif: '+212 / +213',
    sous_region: 'Afrique du Nord',
    zones: [
      {
        zone_id: 'MA-ZGH',
        nom_zone: 'Rabat, Agadir, Tizi Ouzou & Kabylie',
        langue_code: 'zgh',
        langue_nom: 'Amazigh',
        aliases: ['amazigh', 'tamazight', 'berbere', 'berbère', 'zgh', 'ber'],
        exception_commerce:
          "L'Amazigh (Tamazight) est langue officielle constitutionnelle au Maroc et en Algérie, utilisée dans les échanges commerciaux aux côtés de l'Arabe et du Français.",
      },
    ],
    expressions: {
      zgh: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'ⴰⵣⵓⵍ / ⵎⴰⵎⵛ ⵜⵍⵍⵉⴷ ? (Azul / Mamc tellid ?)',
          reponse_polie: 'ⵍⴰⴱⴰⵙ، ⵜⴰⵏⵎⵎⵉⵔⵜ. (Labas, tanmmirt.)',
          accueil: 'ⴰⵏⵙⵓⴼ, ⵎⴰⵜⵜⴰ ⵣⵎⵔⵖ ⴰⴷ ⴰⴽ ⴰⵡⵙⵖ ? (Ansuf, matta zemregh ad ak awsegh ?)',
          prix: 'ⵎⵛⵃⴰⵍ ⴰⵢⴰ ? (Mchhal aya ?)',
          negociation: 'ⴰⵜⵉⴳ ⴰⵏⴳⴳⴰⵔⵓ ⵎⵛⵃⴰⵍ ? (Atig aneggaru mchhal ?)',
        },
        phonetics: {
          salutation: 'A-zoul / Mamch tél-lid ?',
          reponse_polie: 'La-bass, tan-mirt.',
          accueil: 'An-souf, ma-ta zém-régh ad ak aou-ségh ?',
          prix: 'Mtch-hal a-ya ?',
          negociation: 'A-tig a-né-ga-rou mtch-hal ?',
        },
      },
    },
  },
  {
    fiche_id: 27,
    pays: 'Mali & Sahel (Langues officielles)',
    indicatif: '+223 / +227',
    sous_region: "Afrique de l'Ouest & Sahel",
    zones: [
      {
        zone_id: 'ML-FUL',
        nom_zone: 'Mopti, Macina, Fouta & Sahel',
        langue_code: 'ful',
        langue_nom: 'Peul (Fulfulde / Pulaar)',
        aliases: ['peul', 'fulfulde', 'pulaar', 'fula', 'peulh', 'ful'],
        exception_commerce:
          'Le Peul (Fulfulde / Pulaar) est langue officielle/nationale majeure du Sahel et de l’Afrique de l’Ouest (Mali, Sénégal, Guinée, Burkina, Niger, Cameroun).',
      },
      {
        zone_id: 'ML-SNK',
        nom_zone: 'Kayes, Nioro & Guidimakha',
        langue_code: 'snk',
        langue_nom: 'Soninké',
        aliases: ['soninké', 'soninke', 'sooninkanxanne', 'sarakolé', 'sarakole', 'snk'],
        exception_commerce:
          'Le Soninké est langue officielle au Mali et langue nationale en Mauritanie et au Sénégal, pilier des échanges commerciaux transfrontaliers.',
      },
      {
        zone_id: 'ML-TAQ',
        nom_zone: 'Tombouctou, Gao, Kidal & Agadez',
        langue_code: 'taq',
        langue_nom: 'Tamasheq',
        aliases: ['tamasheq', 'tamajaq', 'touareg', 'taq'],
        exception_commerce:
          'Le Tamasheq est langue officielle au Mali et langue nationale au Niger pour le commerce transsaharien.',
      },
      {
        zone_id: 'ML-SES',
        nom_zone: 'Gao, Tombouctou & Niamey',
        langue_code: 'ses',
        langue_nom: 'Songhaï',
        aliases: ['songhaï', 'songhai', 'koyraboro senni', 'zarma', 'djerma', 'sonraï', 'sonrai', 'ses'],
        exception_commerce:
          'Le Songhaï (Koyraboro Senni / Zarma) est langue officielle au Mali et langue nationale majeure au Niger.',
      },
    ],
    expressions: {
      ful: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Jam waali / Mbele aɗa selli ?',
          reponse_polie: 'Jam tan, a jaaraama.',
          accueil: 'Bisimilla, hol no mbaaw-mi wallude ma ?',
          prix: 'Foti ɗum waawi ?',
          negociation: 'Hol no coggu cakkitiingu nguu foti ?',
        },
        phonetics: {
          salutation: 'Djam wâ-li / Mbé-lé a-da sél-li ?',
          reponse_polie: 'Djam tane, a djâ-râ-ma.',
          accueil: 'Bi-si-mil-la, hol no mbâou-mi wal-lou-dé ma ?',
          prix: 'Fo-ti doum wâ-wi ?',
          negociation: 'Hol no tchog-gou tchak-ki-tin-gou ngou fo-ti ?',
        },
      },
      snk: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'An suxuba / Xaamu na ?',
          reponse_polie: 'Xaamu ntɛ, nawaari.',
          accueil: 'Bisimilla, n ga da i deema ko ?',
          prix: 'Ke xaalisu na minni ?',
          negociation: 'A labante xaalisu na minni ?',
        },
        phonetics: {
          salutation: 'Ane sou-khou-ba / Khâ-mou na ?',
          reponse_polie: 'Khâ-mou nté, na-wâ-ri.',
          accueil: 'Bi-si-mil-la, n ga da i dé-ma ko ?',
          prix: 'Ké khâ-li-sou na min-ni ?',
          negociation: 'A la-ban-té khâ-li-sou na min-ni ?',
        },
      },
      taq: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Mani tufat / Alxer ghas ?',
          reponse_polie: 'Alhamdulillah, tanmirt.',
          accueil: 'Marhaba, manmek is ak awsegh ?',
          prix: 'Mani imlas n wa ?',
          negociation: 'Atig n tgara mani ?',
        },
        phonetics: {
          salutation: 'Ma-ni tou-fat / Al-khér ghass ?',
          reponse_polie: 'Al-ham-dou-li-lah, tan-mirt.',
          accueil: 'Mar-ha-ba, man-mék iss ak aou-ségh ?',
          prix: 'Ma-ni im-lass n wa ?',
          negociation: 'A-tig n tga-ra ma-ni ?',
        },
      },
      ses: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Mate ni kani / Baani sami ?',
          reponse_polie: 'Baani samay, foofo.',
          accueil: 'Kubayni, mate no ay ga hin ka ni gaa ?',
          prix: 'Woone nooru merge ?',
          negociation: 'Nooru kokoranta merge ?',
        },
        phonetics: {
          salutation: 'Ma-té ni ka-ni / Bâ-ni sa-mi ?',
          reponse_polie: 'Bâ-ni sa-maï, fô-fo.',
          accueil: 'Kou-baï-ni, ma-té no aï ga hine ka ni gâ ?',
          prix: 'Wô-né nô-rou mér-gué ?',
          negociation: 'Nô-rou ko-ko-ran-ta mér-gué ?',
        },
      },
    },
  },
  {
    fiche_id: 28,
    pays: 'Burkina Faso & Côte d’Ivoire',
    indicatif: '+226 / +225',
    sous_region: "Afrique de l'Ouest",
    zones: [
      {
        zone_id: 'BF-MOS',
        nom_zone: 'Ouagadougou, Koudougou & Plateau Central',
        langue_code: 'mos',
        langue_nom: 'Mooré',
        aliases: ['mooré', 'moore', 'mòoré', 'mossi', 'mos'],
        exception_commerce:
          'Le Mooré est langue officielle du Burkina Faso et principale langue commerciale de Ouagadougou, complétée par le Français et le Dioula.',
      },
      {
        zone_id: 'BF-DYU',
        nom_zone: 'Bobo-Dioulasso, Bouaké & Abidjan',
        langue_code: 'dyu',
        langue_nom: 'Dioula',
        aliases: ['dioula', 'jula', 'dyula', 'dyu'],
        exception_commerce:
          'Le Dioula est langue officielle du Burkina Faso et grande langue véhiculaire des marchés ivoiriens et de l’espace UEMOA.',
      },
      {
        zone_id: 'BF-BIB',
        nom_zone: 'Tenkodogo, Garango & Nord-Est Ghana',
        langue_code: 'bib',
        langue_nom: 'Bissa',
        aliases: ['bissa', 'bisa', 'bisan', 'bib'],
        exception_commerce:
          'Le Bissa est langue officielle du Burkina Faso, parlée sur les axes commerciaux vers le Ghana et le Togo.',
      },
    ],
    expressions: {
      mos: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Ne y yibeogo / Kibare ?',
          reponse_polie: 'Laafi bala, barka.',
          accueil: 'Ne y waongo, mam na n sõng-y wãn to ?',
          prix: 'Yãnda ligd yaa a wãna ?',
          negociation: 'Yaoolem ligdã yaa a wãna ?',
        },
        phonetics: {
          salutation: 'Né y yi-bé-o-go / Ki-ba-ré ?',
          reponse_polie: 'Lâ-fi ba-la, bar-ka.',
          accueil: 'Né y waon-go, mam na n son-y wan to ?',
          prix: 'Yan-da ligd yâ a wa-na ?',
          negociation: 'Ya-o-lém lig-dan yâ a wa-na ?',
        },
      },
      dyu: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'I ni sɔgɔma / Hɛɛrɛ bɛ wa ?',
          reponse_polie: 'Hɛɛrɛ dɔrɔn, i ni barika.',
          accueil: 'I dansɛ, n bɛ se ka i dɛmɛ cogo di ?',
          prix: 'Nin sɔngɔ ye joli ?',
          negociation: 'Sɔngɔ laban ye joli ?',
        },
        phonetics: {
          salutation: 'I ni sô-gô-ma / Hé-ré bé wa ?',
          reponse_polie: 'Hé-ré dô-rôn, i ni ba-ri-ka.',
          accueil: 'I dan-sé, n bé sé ka i dé-mé tcho-go di ?',
          prix: 'Nin son-gô yé djo-li ?',
          negociation: 'Son-gô la-ban yé djo-li ?',
        },
      },
      bib: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'I bɛɛrɛ / Laafi wɛɛ ?',
          reponse_polie: 'Laafi baa, barka.',
          accueil: 'I kɛrɛ, n na i tɔɔra wɛɛ ?',
          prix: 'Nyiin kɔɔ wɛɛ ?',
          negociation: 'Kɔɔ pɛɛlɛɛ wɛɛ ?',
        },
        phonetics: {
          salutation: 'I bé-ré / Lâ-fi wé ?',
          reponse_polie: 'Lâ-fi bâ, bar-ka.',
          accueil: 'I ké-ré, n na i tô-ra wé ?',
          prix: 'Nyine kô wé ?',
          negociation: 'Kô pé-lé wé ?',
        },
      },
    },
  },
  {
    fiche_id: 29,
    pays: 'Mauritanie & Mali Ouest',
    indicatif: '+222 / +223',
    sous_region: "Afrique de l'Ouest & Maghreb",
    zones: [
      {
        zone_id: 'MR-MEY',
        nom_zone: 'Nouakchott, Nouadhibou & Néma',
        langue_code: 'mey',
        langue_nom: 'Hassaniya',
        aliases: ['hassaniya', 'hassaniyya', 'arabe hassaniya', 'mey'],
        exception_commerce:
          'L’Arabe hassaniya est la langue véhiculaire nationale de Mauritanie et langue officielle au Mali, complétée par l’Arabe standard et le Français.',
      },
    ],
    expressions: {
      mey: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'السلام عليكم / شحالك ؟ (Salam alaykum / Shhalak ?)',
          reponse_polie: 'لاباس، الحمد لله، شكرا. (Labas, alhamdulillah, shukran.)',
          accueil: "مرحبا بك، باش نقدر نعاونك ؟ (Marhaba bik, bash negdar n'aawnak ?)",
          prix: 'بشحال هذا ؟ (Bishhal hada ?)',
          negociation: 'شنو هو آخر ثمن ؟ (Shnu huwa akhir thaman ?)',
        },
        phonetics: {
          salutation: 'As-sa-lam a-laï-koum / Ch-ha-lak ?',
          reponse_polie: 'La-bass, al-ham-dou-li-lah, chouk-rane.',
          accueil: 'Mar-ha-ba bik, bach nég-dar na-aou-nak ?',
          prix: 'Bich-hal ha-da ?',
          negociation: 'Chnou hou-wa a-khir ta-mane ?',
        },
      },
    },
  },
  {
    fiche_id: 30,
    pays: 'Togo · Ghana · Côte d’Ivoire',
    indicatif: '+228 / +233 / +225',
    sous_region: "Afrique de l'Ouest",
    zones: [
      {
        zone_id: 'TG-EWE',
        nom_zone: 'Lomé, Kpalimé & Région Volta',
        langue_code: 'ewe',
        langue_nom: 'Éwé',
        aliases: ['éwé', 'ewe', 'evegbe', 'eʋegbe', 'ee', 'ewe'],
        exception_commerce:
          'L’Éwé est langue nationale officielle du Togo et langue majeure au Ghana, omniprésente sur les grands marchés côtiers de Lomé.',
      },
      {
        zone_id: 'TG-KBP',
        nom_zone: 'Kara, Sokodé & Nord Togo',
        langue_code: 'kbp',
        langue_nom: 'Kabiyè',
        aliases: ['kabiyè', 'kabiye', 'kabɩyɛ', 'kbp'],
        exception_commerce:
          'Le Kabiyè est langue nationale officielle du Togo avec l’Éwé et le Français.',
      },
      {
        zone_id: 'GH-AKA',
        nom_zone: 'Accra, Kumasi, Takoradi & Est Côte d’Ivoire',
        langue_code: 'aka',
        langue_nom: 'Akan (Twi / Fanti)',
        aliases: ['akan', 'twi', 'fanti', 'fante', 'ak', 'aka'],
        exception_commerce:
          'L’Akan (Twi / Fanti) est la langue commerciale la plus parlée au Ghana et dans l’est ivoirien, complétée par l’Anglais ou le Français.',
      },
    ],
    expressions: {
      ewe: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Ŋdi / Efɔ̃a ?',
          reponse_polie: 'Mefɔ̃ nyuie, akpe.',
          accueil: 'Wòezɔ, aleke mate ŋu akpe ɖe ŋuwò ?',
          prix: 'Esia xɔa ga neni ?',
          negociation: 'Ga mamlɛtɔa ɖe ?',
        },
        phonetics: {
          salutation: 'Ndi / É-fôn-a ?',
          reponse_polie: 'Mé-fôn nyou-ï-é, ak-pé.',
          accueil: 'Wé-zô, a-lé-ké ma-té ngou ak-pé dé ngou-wô ?',
          prix: 'É-sia khô-a ga né-ni ?',
          negociation: 'Ga mam-lé-tô-a dé ?',
        },
      },
      kbp: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Ñaŋ sɩŋ / Ŋwɛ laafɩ ?',
          reponse_polie: 'Mɛnwɛ laafɩ, ɛsɔɔlɩ.',
          accueil: 'Ñaŋ kɔɔ, ɛzɩma mʋpɩzɩɣ mʋsɩnɩ-ŋ ?',
          prix: 'Pʋtʋ yɔɔ liidiye ɛzɩma ?',
          negociation: 'Liidiye tɛtɛɛ ñɩndɛ kɛ ɛzɩma ?',
        },
        phonetics: {
          salutation: 'Nyang sin / Ngwé lâ-fi ?',
          reponse_polie: 'Mén-wé lâ-fi, é-sô-li.',
          accueil: 'Nyang kô, é-zi-ma mou-pi-zi mou-si-ni-ng ?',
          prix: 'Pou-tou yô lî-di-yé é-zi-ma ?',
          negociation: 'Lî-di-yé té-té nyin-dé ké é-zi-ma ?',
        },
      },
      aka: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Maakye / Wo ho te sɛn ?',
          reponse_polie: 'Me ho yɛ, medaase.',
          accueil: 'Akwaaba, sɛn na mɛtumi aboa wo ?',
          prix: 'Eyi boɔ yɛ sɛn ?',
          negociation: 'Boɔ a ɛtwa toɔ yɛ sɛn ?',
        },
        phonetics: {
          salutation: 'Mâ-tché / Wo ho té séne ?',
          reponse_polie: 'Mé ho yé, mé-dâ-sé.',
          accueil: 'A-kwâ-ba, séne na mé-tou-mi a-bo-a wo ?',
          prix: 'É-yi bo-ô yé séne ?',
          negociation: 'Bo-ô a é-twa to-ô yé séne ?',
        },
      },
    },
  },
  {
    fiche_id: 31,
    pays: 'Nigeria Sud-Est & Guinée Équatoriale',
    indicatif: '+234 / +240',
    sous_region: "Afrique de l'Ouest & Centrale",
    zones: [
      {
        zone_id: 'NG-IBO',
        nom_zone: 'Enugu, Onitsha, Aba & Bioko',
        langue_code: 'ibo',
        langue_nom: 'Igbo',
        aliases: ['igbo', 'asụsụ igbo', 'ibo', 'ig'],
        exception_commerce:
          'L’Igbo est l’une des trois grandes langues nationales du Nigeria (grands pôles commerciaux d’Onitsha et Aba) et reconnue en Guinée Équatoriale.',
      },
    ],
    expressions: {
      ibo: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Ụtụtụ ọma / Kedu ka i mere ?',
          reponse_polie: 'Adị m mma, daalụ.',
          accueil: 'Nnọọ, kedu ka m ga-esi nyere gị aka ?',
          prix: 'Ego ole ka nke a bụ ?',
          negociation: 'Ego ole bụ nke ikpeazụ ?',
        },
        phonetics: {
          salutation: 'Ou-tou-tou ô-ma / Ké-dou ka i mé-ré ?',
          reponse_polie: 'A-di m ma, dâ-lou.',
          accueil: 'Nnô, ké-dou ka m ga-é-si nyé-ré gui a-ka ?',
          prix: 'É-go o-lé ka nké a bou ?',
          negociation: 'É-go o-lé bou nké ik-pé-a-zou ?',
        },
      },
    },
  },
  {
    fiche_id: 32,
    pays: 'Guinée-Bissau & Cap-Vert',
    indicatif: '+245 / +238',
    sous_region: "Afrique de l'Ouest Atlantique",
    zones: [
      {
        zone_id: 'GW-POV',
        nom_zone: 'Bissau, Bafatá & Gabú',
        langue_code: 'pov',
        langue_nom: 'Créole de Guinée-Bissau',
        aliases: ['créole de guinée-bissau', 'kriol', 'crioulo guinéen', 'pov'],
        exception_commerce:
          'Le Kriol est la langue véhiculaire nationale de Guinée-Bissau aux côtés du Portugais officiel.',
      },
      {
        zone_id: 'CV-KEA',
        nom_zone: 'Praia, Mindelo & Sal',
        langue_code: 'kea',
        langue_nom: 'Créole cap-verdien',
        aliases: ['créole cap-verdien', 'kabuverdianu', 'crioulo', 'kea'],
        exception_commerce:
          'Le Kabuverdianu est langue nationale du Cap-Vert avec le Portugais pour les actes officiels et portuaires.',
      },
    ],
    expressions: {
      pov: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Bon dia / Kuma ku bu sta ?',
          reponse_polie: 'N sta bon, obrigadu.',
          accueil: 'Bin-bindu, kuma ku n pudi juda-u ?',
          prix: 'Kal ki balur di es kusa ?',
          negociation: 'Kal ki ultimu presu ?',
        },
        phonetics: {
          salutation: 'Bon dia / Kou-ma kou bou sta ?',
          reponse_polie: 'N sta bon, o-bri-ga-dou.',
          accueil: 'Bine-bine-dou, kou-ma kou n pou-di djou-da-ou ?',
          prix: 'Kal ki ba-lour di éss kou-sa ?',
          negociation: 'Kal ki oul-ti-mou pré-sou ?',
        },
      },
      kea: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Bon dia / Modi ki bu sta ?',
          reponse_polie: 'N sta dretu, obrigadu.',
          accueil: 'Ben-vindu, modi ki n pode djuda-u ?',
          prix: 'Kantu ki es kusa ta kusta ?',
          negociation: 'Kal ki é ultimu presu ?',
        },
        phonetics: {
          salutation: 'Bon dia / Mo-di ki bou sta ?',
          reponse_polie: 'N sta dré-tou, o-bri-ga-dou.',
          accueil: 'Bén-vine-dou, mo-di ki n po-dé djou-da-ou ?',
          prix: 'Kan-tou ki éss kou-sa ta kous-ta ?',
          negociation: 'Kal ki é oul-ti-mou pré-sou ?',
        },
      },
    },
  },
  {
    fiche_id: 33,
    pays: 'São Tomé-et-Príncipe',
    indicatif: '+239',
    sous_region: 'Afrique Centrale (Golfe de Guinée)',
    zones: [
      {
        zone_id: 'ST-CRI',
        nom_zone: 'São Tomé & Príncipe',
        langue_code: 'cri',
        langue_nom: 'Forro',
        aliases: ['forro', 'santomense', 'créole de são tomé', 'cri'],
        exception_commerce:
          'Le Forro (Santomense) est la langue nationale principale de São Tomé-et-Príncipe avec le Portugais.',
      },
    ],
    expressions: {
      cri: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Bon dja / Kuma ku bô sa ?',
          reponse_polie: 'N sa bliga, obrigadu.',
          accueil: 'Bin-vindu, kuma ku n pô djuda bô ?',
          prix: 'Kantu sa kuza se ?',
          negociation: 'Kal sa presu fin ?',
        },
        phonetics: {
          salutation: 'Bon dja / Kou-ma kou bô sa ?',
          reponse_polie: 'N sa bli-ga, o-bri-ga-dou.',
          accueil: 'Bine-vine-dou, kou-ma kou n pô djou-da bô ?',
          prix: 'Kan-tou sa kou-za sé ?',
          negociation: 'Kal sa pré-sou fine ?',
        },
      },
    },
  },
  {
    fiche_id: 34,
    pays: 'Seychelles & Maurice',
    indicatif: '+248 / +230',
    sous_region: 'Îles de l’Océan Indien',
    zones: [
      {
        zone_id: 'SC-CRS',
        nom_zone: 'Victoria, Mahé & Praslin',
        langue_code: 'crs',
        langue_nom: 'Créole seychellois',
        aliases: ['créole seychellois', 'seselwa', 'seychellois', 'crs'],
        exception_commerce:
          'Le Seselwa est langue officielle constitutionnelle des Seychelles avec l’Anglais et le Français.',
      },
      {
        zone_id: 'MU-MFE',
        nom_zone: 'Port-Louis, Curepipe & Rodrigues',
        langue_code: 'mfe',
        langue_nom: 'Créole mauricien',
        aliases: ['créole mauricien', 'kreol morisyen', 'morisyen', 'mfe'],
        exception_commerce:
          'Le Kreol Morisyen est la langue véhiculaire nationale de Maurice aux côtés de l’Anglais et du Français.',
      },
    ],
    expressions: {
      crs: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Bonzour / Ki mannyer ?',
          reponse_polie: 'Mon byen, mersi.',
          accueil: 'Byenveni, ki mannyer mon kapab ed ou ?',
          prix: 'Konbyen sa i koute ?',
          negociation: 'Ki ou dernyen pri ?',
        },
        phonetics: {
          salutation: 'Bon-zour / Ki ma-nyér ?',
          reponse_polie: 'Mon bién, mér-si.',
          accueil: 'Bién-vé-ni, ki ma-nyér mon ka-pab éd ou ?',
          prix: 'Kon-bién sa i kou-té ?',
          negociation: 'Ki ou dér-nyén pri ?',
        },
      },
      mfe: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Bonzour / Ki manier ?',
          reponse_polie: 'Mo bien, mersi.',
          accueil: 'Bienveni, kouma mo kapav ed ou ?',
          prix: 'Komie sa koute ?',
          negociation: 'Ki ou dernie pri ?',
        },
        phonetics: {
          salutation: 'Bon-zour / Ki ma-niér ?',
          reponse_polie: 'Mo bién, mér-si.',
          accueil: 'Bién-vé-ni, kou-ma mo ka-pav éd ou ?',
          prix: 'Ko-mié sa kou-té ?',
          negociation: 'Ki ou dér-nié pri ?',
        },
      },
    },
  },
  {
    fiche_id: 35,
    pays: 'Érythrée · Soudan · Éthiopie (Régional)',
    indicatif: '+291 / +249 / +251',
    sous_region: "Afrique de l'Est & Corne de l'Afrique",
    zones: [
      {
        zone_id: 'ER-TIG',
        nom_zone: 'Keren, Massawa & Kassala',
        langue_code: 'tig',
        langue_nom: 'Tigré',
        aliases: ['tigré', 'tigre', 'tigrayit', 'tig'],
        exception_commerce:
          'Le Tigré est langue de travail officielle en Érythrée et parlée à l’est du Soudan (distincte du Tigrigna).',
      },
      {
        zone_id: 'ET-SID',
        nom_zone: 'Hawassa & Région Sidama',
        langue_code: 'sid',
        langue_nom: 'Sidama',
        aliases: ['sidama', 'sidaamu afoo', 'sidamo', 'sid'],
        exception_commerce:
          'Le Sidama est langue régionale officielle d’Éthiopie, majeure dans la filière café et le commerce du Sud.',
      },
      {
        zone_id: 'ET-WAL',
        nom_zone: 'Wolayta Sodo & Sud Éthiopie',
        langue_code: 'wal',
        langue_nom: 'Wolaytta',
        aliases: ['wolaytta', 'wolayttattuwa', 'wolayta', 'wal'],
        exception_commerce:
          'Le Wolaytta est langue régionale officielle d’Éthiopie dans les échanges agricoles du Sud.',
      },
    ],
    expressions: {
      tig: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'ሰላም / ከፎ ሃሌካ ? (Selam / Kefo haleka ?)',
          reponse_polie: 'ሰላም ቱ፣ ሹክራን። (Selam tu, shukran.)',
          accueil: 'መርሐባ፣ ከፎ እግል ሰዓድካ እቀድር ? (Marhaba, kefo egil saadka eqedir ?)',
          prix: 'እሊ ክም ቱ ? (Eli kim tu ?)',
          negociation: 'ናይ ደንጎባ ሰዓር ክም ቱ ? (Nay dengoba sear kim tu ?)',
        },
        phonetics: {
          salutation: 'Sé-lam / Ké-fo ha-lé-ka ?',
          reponse_polie: 'Sé-lam tou, chouk-rane.',
          accueil: 'Mar-ha-ba, ké-fo é-guil sa-ad-ka é-ké-dir ?',
          prix: 'É-li kim tou ?',
          negociation: 'Naï dén-go-ba sé-ar kim tou ?',
        },
      },
      sid: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Keere / Keeruni nootto ?',
          reponse_polie: 'Keerunni noommo, galateemmohe.',
          accueil: "Baga keerenna dayitto, maayira kaa'loommoha ?",
          prix: "Kuni me'eeti ?",
          negociation: "Jeefote waagi me'eeti ?",
        },
        phonetics: {
          salutation: 'Ké-ré / Ké-rou-ni nô-to ?',
          reponse_polie: 'Ké-roun-ni nôm-mo, ga-la-tém-mo-hé.',
          accueil: 'Ba-ga ké-ré-na da-yi-to, mâ-yi-ra kâ-lôm-mo-ha ?',
          prix: 'Kou-ni mé-é-ti ?',
          negociation: 'Djé-fo-té wâ-gui mé-é-ti ?',
        },
      },
      wal: {
        a_confirmer_terrain: false,
        usages: {
          salutation: "Saro / Waani de'ay ?",
          reponse_polie: "Saro de'ays, galatays.",
          accueil: 'Saruwan yideta, waata maaddoo ?',
          prix: 'Hage woyssi ?',
          negociation: 'Wurssetta gatiyoy woyssi ?',
        },
        phonetics: {
          salutation: 'Sa-ro / Wâ-ni dé-aï ?',
          reponse_polie: 'Sa-ro dé-aïss, ga-la-taïss.',
          accueil: 'Sa-rou-wane yi-dé-ta, wâ-ta mâd-dô ?',
          prix: 'Ha-gué woï-si ?',
          negociation: 'Wour-sé-ta ga-ti-yoï woï-si ?',
        },
      },
    },
  },
  {
    fiche_id: 36,
    pays: 'Zimbabwe · Zambie · Mozambique (Constitutionnelles)',
    indicatif: '+263 / +260 / +258',
    sous_region: 'Afrique Australe',
    zones: [
      {
        zone_id: 'ZW-TOI',
        nom_zone: 'Binga, Kariba & Sud Zambie',
        langue_code: 'toi',
        langue_nom: 'Tonga',
        aliases: ['tonga', 'chitonga', 'toi'],
        exception_commerce:
          'Le Tonga (ChiTonga) est langue officielle au Zimbabwe et en Zambie sur le corridor du Zambèze.',
      },
      {
        zone_id: 'ZW-KCK',
        nom_zone: 'Plumtree, Francistown & Matabeleland Sud',
        langue_code: 'kck',
        langue_nom: 'Kalanga',
        aliases: ['kalanga', 'tjikalanga', 'ikalanga', 'kck'],
        exception_commerce:
          'Le Kalanga est langue officielle constitutionnelle du Zimbabwe et parlée au Botswana.',
      },
      {
        zone_id: 'ZW-NMQ',
        nom_zone: 'Hwange & Victoria Falls',
        langue_code: 'nmq',
        langue_nom: 'Nambya',
        aliases: ['nambya', 'chinambya', 'nanzwa', 'nmq'],
        exception_commerce:
          'Le Nambya est langue officielle constitutionnelle du Zimbabwe dans la zone touristique et minière de Hwange.',
      },
      {
        zone_id: 'ZW-NDC',
        nom_zone: 'Chipinge, Chimanimani & Sofala',
        langue_code: 'ndc',
        langue_nom: 'Ndau',
        aliases: ['ndau', 'chindau', 'ndc'],
        exception_commerce:
          'Le Ndau est langue officielle constitutionnelle du Zimbabwe et parlée au centre du Mozambique.',
      },
      {
        zone_id: 'ZW-SEH',
        nom_zone: 'Vallée du Zambèze, Tete & Beira',
        langue_code: 'seh',
        langue_nom: 'Chibarwe',
        aliases: ['chibarwe', 'chisena', 'sena', 'seh'],
        exception_commerce:
          'Le Chibarwe (Chisena) est langue officielle constitutionnelle du Zimbabwe et langue majeure du centre du Mozambique.',
      },
    ],
    expressions: {
      toi: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Mwabuka buti / Mulibotu ?',
          reponse_polie: 'Ndili kabotu, twalumba.',
          accueil: 'Mwabonwa, inga ndamugwasya buti ?',
          prix: 'Echi chilita mali nzi ?',
          negociation: 'Muulo wamamanino mali nzi ?',
        },
        phonetics: {
          salutation: 'Mwa-bou-ka bou-ti / Mou-li-bo-tou ?',
          reponse_polie: 'Ndi-li ka-bo-tou, twa-loum-ba.',
          accueil: 'Mwa-bon-wa, in-ga nda-mou-gwa-sya bou-ti ?',
          prix: 'É-tchi tchi-li-ta ma-li nzi ?',
          negociation: 'Mou-lo wa-ma-ma-ni-no ma-li nzi ?',
        },
      },
      kck: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Dumilani / Makamuka chini ?',
          reponse_polie: 'Ndakamuka zwibuya, ndaboka.',
          accueil: 'Amukelani, ndingamubatsila chini ?',
          prix: 'Ichichi chinoita mali ngapi ?',
          negociation: 'Ntengo wekupedzisa ndi ngapi ?',
        },
        phonetics: {
          salutation: 'Dou-mi-la-ni / Ma-ka-mou-ka tchi-ni ?',
          reponse_polie: 'Nda-ka-mou-ka zwi-bou-ya, nda-bo-ka.',
          accueil: 'A-mou-ké-la-ni, ndin-ga-mou-ba-tsi-la tchi-ni ?',
          prix: 'I-tchi-tchi tchi-no-ï-ta ma-li nga-pi ?',
          negociation: 'Ntén-go wé-kou-pé-dzi-sa ndi nga-pi ?',
        },
      },
      nmq: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Mwabuka buti / Mulikabotu ?',
          reponse_polie: 'Ndilikabotu, twalumba.',
          accueil: 'Mwabuya, ndingamugwasya buti ?',
          prix: 'Ichi chinoita mali ngapi ?',
          negociation: 'Ntengo wekugumisila ndi ngapi ?',
        },
        phonetics: {
          salutation: 'Mwa-bou-ka bou-ti / Mou-li-ka-bo-tou ?',
          reponse_polie: 'Ndi-li-ka-bo-tou, twa-loum-ba.',
          accueil: 'Mwa-bou-ya, ndin-ga-mou-gwa-sya bou-ti ?',
          prix: 'I-tchi tchi-no-ï-ta ma-li nga-pi ?',
          negociation: 'Ntén-go wé-kou-gou-mi-si-la ndi nga-pi ?',
        },
      },
      ndc: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Mwaara / Makadini ?',
          reponse_polie: 'Ndiripo, ndatenda.',
          accueil: 'Mauya, ndingamubatsira sei ?',
          prix: 'Ichi chinoita marii ?',
          negociation: 'Mutengo wekupejisira ndewupi ?',
        },
        phonetics: {
          salutation: 'Mwa-a-ra / Ma-ka-di-ni ?',
          reponse_polie: 'Ndi-ri-po, nda-tén-da.',
          accueil: 'Ma-ou-ya, ndin-ga-mou-ba-tsi-ra sé-i ?',
          prix: 'I-tchi tchi-no-ï-ta ma-ri-i ?',
          negociation: 'Mou-tén-go wé-kou-pé-dji-si-ra ndé-wou-pi ?',
        },
      },
      seh: {
        a_confirmer_terrain: false,
        usages: {
          salutation: 'Mwadzuka tani / Muli bwino ?',
          reponse_polie: 'Ndili bwino, takhuta.',
          accueil: 'Mwapita, ndingakuphedzani tani ?',
          prix: 'Ichi chiita kobiri ngapi ?',
          negociation: 'Ntengo wakumalisira ndi ngapi ?',
        },
        phonetics: {
          salutation: 'Mwa-dzou-ka ta-ni / Mou-li bwi-no ?',
          reponse_polie: 'Ndi-li bwi-no, ta-khou-ta.',
          accueil: 'Mwa-pi-ta, ndin-ga-kou-phé-dza-ni ta-ni ?',
          prix: 'I-tchi tchi-i-ta ko-bi-ri nga-pi ?',
          negociation: 'Ntén-go wa-kou-ma-li-si-ra ndi nga-pi ?',
        },
      },
    },
  },
];

export interface UnifiedOfflineSamplePhrase {
  fr: string;
  local: string;
  phonetic: string;
  context: string;
}

const CATALOG_ID_TO_ZONE_LANG_CODE: Record<string, string> = {
  fra: 'fra',
  lin: 'lin',
  'lin-bz': 'lin',
  mkw: 'mkw',
  kik: 'kik',
  swh: 'swh',
  eng: 'eng',
  por: 'por',
  esp: 'esp',
  arb: 'arb',
  wol: 'wol',
  bam: 'bam',
  yor: 'yor',
  hau: 'hau',
  sag: 'sag',
  lua: 'lua',
  kin: 'kin',
  run: 'run',
  amh: 'amh',
  orm: 'orm',
  tir: 'tir',
  som: 'som',
  aar: 'aar',
  mlg: 'mlg',
  zdj: 'zdj',
  nya: 'nya',
  sna: 'sna',
  nde: 'nde',
  sot: 'sot',
  tsn: 'tsn',
  ssw: 'ssw',
  zul: 'zul',
  xho: 'xho',
  nso: 'nso',
  tso: 'tso',
  ven: 'ven',
  afr: 'afr',
  zgh: 'zgh',
  shu: 'shu',
  sba: 'sba',
  ful: 'ful',
  mos: 'mos',
  dyu: 'dyu',
  bib: 'bib',
  snk: 'snk',
  taq: 'taq',
  ses: 'ses',
  mey: 'mey',
  ewe: 'ewe',
  kbp: 'kbp',
  aka: 'aka',
  ibo: 'ibo',
  pov: 'pov',
  kea: 'kea',
  cri: 'cri',
  crs: 'crs',
  mfe: 'mfe',
  tig: 'tig',
  sid: 'sid',
  wal: 'wal',
  toi: 'toi',
  kck: 'kck',
  nmq: 'nmq',
  ndc: 'ndc',
  seh: 'seh',
};

export const USAGE_KEYS_ORDER: Array<keyof ZoneExpressions['usages']> = [
  'salutation',
  'reponse_polie',
  'accueil',
  'prix',
  'negociation',
];

export function getZoneLangCodeForCatalogId(catalogLangId: string): string {
  return CATALOG_ID_TO_ZONE_LANG_CODE[catalogLangId] || catalogLangId;
}

/**
 * Source unique unifiée pour le « Lexique hors-ligne » : génère les phrases et la
 * phonétique 100 % francophone directement depuis VOICE_FICHES_DATA afin de garantir
 * une correspondance exacte avec « Fiche Pays & Zones ».
 */
export function getUnifiedOfflineSamplePhrases(catalogLangId: string): UnifiedOfflineSamplePhrase[] {
  const zoneLangCode = CATALOG_ID_TO_ZONE_LANG_CODE[catalogLangId] || catalogLangId;
  for (const fiche of VOICE_FICHES_DATA) {
    const expr = fiche.expressions[zoneLangCode];
    if (!expr) continue;
    return USAGE_KEYS_ORDER.map((key) => ({
      fr: VOICE_INTERNATIONAL_LANGS.fr.usages[key],
      local: expr.usages[key],
      phonetic: expr.phonetics[key] || expr.usages[key],
      context: VOICE_USAGES_LABELS[key] || key,
    }));
  }
  return [];
}

function normalizeZoneMatchToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface ZoneSelectionMatch {
  ficheId: number;
  zoneId: string;
}

/**
 * Résout automatiquement le Pays/Territoire et la Zone géographique correspondant
 * à la « Langue cible » choisie par l'utilisateur dans AFRI VOICE.
 */
export function resolveZoneSelectionForTargetLanguage(targetLang?: string): ZoneSelectionMatch | null {
  const token = normalizeZoneMatchToken(targetLang || '');
  if (!token) {
    return { ficheId: 1, zoneId: 'CG-NORD' };
  }

  for (const fiche of VOICE_FICHES_DATA) {
    for (const zone of fiche.zones) {
      const candidates = [zone.langue_nom, zone.langue_code, ...(zone.aliases || [])];
      if (candidates.some((c) => normalizeZoneMatchToken(c) === token)) {
        return { ficheId: fiche.fiche_id, zoneId: zone.zone_id };
      }
    }
  }

  // Correspondance souple par inclusion pour les saisies libres ("Autre langue", ex: "Kituba", "Swahili", etc.)
  if (token.length >= 3) {
    for (const fiche of VOICE_FICHES_DATA) {
      for (const zone of fiche.zones) {
        const candidates = [zone.langue_nom, ...(zone.aliases || [])];
        if (
          candidates.some((c) => {
            const norm = normalizeZoneMatchToken(c);
            return norm.includes(token) || token.includes(norm);
          })
        ) {
          return { ficheId: fiche.fiche_id, zoneId: zone.zone_id };
        }
      }
    }
  }

  return null;
}
