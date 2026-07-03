import type { BolGroupForManage } from '../components/BolManageModal';

export const TABLA_BOL_GROUPS: BolGroupForManage[] = [
  // LEFT
  {
    id: 'ghe_group',
    section: 'left',
    mainBol: { en: 'ghe', hi: 'घे' },
    additionalBols: [
      { en: 'ghi', hi: 'घि' },
      { en: 'ga', hi: 'ग' }
    ],
    description: 'Open/closed, index/middle hitting edge'
  },
  {
    id: 'ke_group',
    section: 'left',
    mainBol: { en: 'kat', hi: 'कत्' },
    additionalBols: [
      { en: 'ki', hi: 'कि' },
      { en: 'ke', hi: 'के' },
      { en: 'ka', hi: 'क' },
      { en: 'ta', hi: 'त' }
    ],
    description: 'Closed, drop all fingers on syahi'
  },
  // RIGHT
  {
    id: 'naa_group',
    section: 'right',
    mainBol: { en: 'naa', hi: 'ना' },
    additionalBols: [
      { en: 'taa', hi: 'ता' },
      { en: 'kaa', hi: 'का' }
    ],
    description: 'Closed, index finger on chaati'
  },
  {
    id: 'ti_group',
    section: 'right',
    mainBol: { en: 'ti', hi: 'ति' },
    additionalBols: [{ en: 'tin', hi: 'तिं' }],
    description: 'Open, index on edge'
  },
  {
    id: 'tu_group',
    section: 'right',
    mainBol: { en: 'tu', hi: 'तु' },
    additionalBols: [{ en: 'tun', hi: 'तुं' }],
    description: 'Open, index swipe on syahi'
  },
  {
    id: 'kii_group',
    section: 'right',
    mainBol: { en: 'kii', hi: 'की' },
    additionalBols: [{ en: 'te', hi: 'ते' }],
    description: 'Closed, last 3 fingers'
  },
  {
    id: 'ta_dot_group',
    section: 'right',
    mainBol: { en: 'ṭa', hi: 'ट' },
    additionalBols: [
      { en: 'ṭi', hi: 'टि' },
      { en: 'ṭe', hi: 'टे' },
      { en: 're', hi: 'रे' }
    ],

    description: 'Closed, index, middle syahi'
  },
  {
    id: 'din_group',
    section: 'right',
    mainBol: { en: 'din', hi: 'दिन्' },
    additionalBols: [],
    description: 'Open, 4 fingers'
  },
  // BOTH (SIMULTANEOUS)
  {
    id: 'dhaa_group',
    section: 'both',
    mainBol: { en: 'dhaa', hi: 'धा' },
    additionalBols: [
      { en: 'dhin', hi: 'धिं' },
      { en: 'dhir-dhir', hi: 'धिर-धिर' }
    ],
    description: 'Simultaneous'
  },
  // PHRASES
  {
    id: 'kii_ti_ta_ka_phrase',
    section: 'phrases',
    mainBol: { en: 'kii-ṭi-ta-ka', hi: 'कीटितक' },
    additionalBols: [
      { en: 'kii-ṭa ta-ki ṭa ta-kaa', hi: 'कीट तकि ट तका' }
    ],
    description: ''
  }
];

export const PAKHAVAJ_BOL_GROUPS: BolGroupForManage[] = [
  // LEFT
  {
    id: 'dha_group',
    section: 'left',
    mainBol: { en: 'dha', hi: 'ध' },
    additionalBols: [
      { en: 'ga', hi: 'ग' },
      { en: 'ge', hi: 'गे' },
      { en: 'ghe', hi: 'घे' },
      { en: 'thuu', hi: 'थू' },
      { en: 'thun', hi: 'थून' },
      { en: 'dhuu', hi: 'धू' },
    ],
    description: 'Open, 4 fingers, top part'
  },
  {
    id: 'ta_group',
    section: 'left',
    mainBol: { en: 'ta', hi: 'त' },
    additionalBols: [{ en: 'kat', hi: 'कत्' }],
    description: 'Closed, 4 fingers, bottom'
  },
  // RIGHT
  {
    id: 'taa_group',
    section: 'right',
    mainBol: { en: 'taa', hi: 'ता' },
    additionalBols: [
      { en: 'kaa', hi: 'का' },
      { en: 'ka', hi: 'क' }
    ],
    description: 'Open, edge'
  },
  {
    id: 'di_group',
    section: 'right',
    mainBol: { en: 'di', hi: 'दी' },
    additionalBols: [
      { en: 'din', hi: 'दिं' },
      { en: 'ma', hi: 'म' }
    ],
    description: 'Open, all fingers'
  },
  {
    id: 'na_group',
    section: 'right',
    mainBol: { en: 'na', hi: 'न' },
    additionalBols: [{ en: 'ang', hi: 'गूँ' }],
    description: 'Softer di'
  },
  {
    id: 'naa_group',
    section: 'right',
    mainBol: { en: 'naa', hi: 'ना' },
    additionalBols: [],
    description: 'Closed, index, chaati'
  },
  {
    id: 'ki_group',
    section: 'right',
    mainBol: { en: 'ki', hi: 'कि' },
    additionalBols: [
      { en: 'ti', hi: 'ति' },
      { en: 'tit', hi: 'तित्' }
    ],
    description: 'Closed, 3 fingers'
  },
  {
    id: 'ta_dot_group',
    section: 'right',
    mainBol: { en: 'ṭa', hi: 'ट' },
    additionalBols: [
      { en: 'ṭi', hi: 'टि' },
      { en: 'ṭe', hi: 'टे' }
    ],

    description: 'Closed, index'
  },
  {
    id: 'tun_group',
    section: 'right',
    mainBol: { en: 'tun', hi: 'तुं' },
    additionalBols: [{ en: 'laa', hi: 'ला' }],
    description: 'Open, index'
  },
  // BOTH (SIMULTANEOUS)
  {
    id: 'dhaa_group',
    section: 'both',
    mainBol: { en: 'dhaa', hi: 'धा' },
    additionalBols: [{ en: 'dhi', hi: 'धि' }],
    description: 'Simultaneous'
  },
  // PHRASES
  {
    id: 'phrases_1',
    section: 'phrases',
    mainBol: { en: 'ki-ṭa', hi: 'कि-ट' },
    additionalBols: [
      { en: 'ta-ka', hi: 'त-क' },
      { en: 'dhi-ṭa', hi: 'धि-ट' },
      { en: 'dha-di-ga-na', hi: 'ध-दि-ग-न' },
      { en: 'ki-ṭi-ta-ka', hi: 'कि-टि-त-क' }
    ],
    description: ''
  },
  {
    id: 'phrases_2',
    section: 'phrases',
    mainBol: { en: 'dhit-taa', hi: 'धित्-ता' },
    additionalBols: [
      { en: 'dhi-ki-ṭa', hi: 'धि-कि-ट' },
      { en: 'dhuu-ma', hi: 'धू-म' },
      { en: 'dhi-la-ang', hi: 'धि-ल-आंग' }
    ],
    description: ''
  }
];

export const MRIDANGAM_BOL_GROUPS: BolGroupForManage[] = [
  // Minimal set for now as no image provided
  {
    id: 'left_group',
    section: 'left',
    mainBol: { en: 'Thom', hi: 'थोम' },
    additionalBols: [],
    description: ''
  },
  {
    id: 'right_group',
    section: 'right',
    mainBol: { en: 'Nam', hi: 'नम्' },
    additionalBols: [],
    description: ''
  },
  {
    id: 'both_group',
    section: 'both',
    mainBol: { en: 'Tha', hi: 'था' },
    additionalBols: [{ en: 'Dhi', hi: 'धी' }],
    description: ''
  },
];
