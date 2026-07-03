export interface ContentType {
  id: string;
  label: string;
}

export interface SubCategory {
  id: string;
  label: string;
}

export interface CategoryType {
  id: string;
  label: string;
  subCategories: SubCategory[];
}

export interface MusicStyle {
  id: string;
  label: string;
  hasSubTypes: boolean;
  categoryTypes?: CategoryType[];
}

export interface ContentManagementConfig {
  musicStyles: MusicStyle[];
  contentTypes: ContentType[];
}

export const contentManagementConfig: ContentManagementConfig = {
  musicStyles: [
    {
      id: 'hindustani',
      label: 'Hindustani',
      hasSubTypes: true,
      categoryTypes: [
        {
          id: 'vocal',
          label: 'Vocal',
          subCategories: [
            { id: 'khyal', label: 'Khyal' },
            { id: 'dhrupad', label: 'Dhrupad' },
            { id: 'dadra', label: 'Dadra' },
            { id: 'thumri', label: 'Thumri' },
            { id: 'rabindra_sangeet', label: 'Rabindra Sangeet' },
          ],
        },
        {
          id: 'melody',
          label: 'Melody',
          subCategories: [
            { id: 'sitar', label: 'Sitar' },
            { id: 'sarod', label: 'Sarod' },
            { id: 'santoor', label: 'Santoor' },
            { id: 'rudra_veena', label: 'Rudra veena' },
            { id: 'sarangee', label: 'Sarangee' },
            { id: 'flute', label: 'flute' },
          ],
        },
        {
          id: 'percussion',
          label: 'Percussion',
          subCategories: [
            { id: 'tabla', label: 'Tabla' },
            { id: 'pakhavaj', label: 'Pakhavaj' },
          ],
        },
      ],
    },
    {
      id: 'carnatic',
      label: 'Carnatic',
      hasSubTypes: true,
      categoryTypes: [
        {
          id: 'vocal',
          label: 'Vocal',
          subCategories: [
            { id: 'carnatic_vocal', label: 'Carnatic' },
          ],
        },
        {
          id: 'melody',
          label: 'Melody',
          subCategories: [
            { id: 'sarasvati_veena', label: 'Sarasvati veena' },
            { id: 'flute', label: 'flute' },
            { id: 'violin', label: 'Violin' },
            { id: "saxophone", label: "Saxophone" }
          ],
        },
        {
          id: 'percussion',
          label: 'Percussion',
          subCategories: [
            { id: 'mridangam', label: 'Mridangam' },
            { id: 'kanjira', label: 'Kanjira' },
            { id: 'ghatam', label: 'Ghatam' },
            { id: 'konnakol', label: 'Konnakol' },
            { id: 'thavil', label: 'Thavil' },
          ],
        },
      ],
    },
    {
      id: 'western',
      label: 'Western',
      hasSubTypes: true,
      categoryTypes: [
        {
          id: 'instrument',
          label: 'Instrument',
          subCategories: [
            { id: 'classical_piano', label: 'Piano' },
            { id: 'western_violin', label: 'Violin' },
            { id: 'cello', label: 'Cello' },
          ],
        },
      ],
    },
  ],
  contentTypes: [
    { id: 'exercises', label: 'Exercises' },
    { id: 'raag', label: 'Raag' },
    { id: 'songs', label: 'Songs' },
    { id: 'taal', label: 'Taal' },
    { id: 'laya', label: 'Laya' },
    { id: 'tihai', label: 'Tihai' },
    { id: 'knowledge', label: 'Knowledge' },
  ],
};
