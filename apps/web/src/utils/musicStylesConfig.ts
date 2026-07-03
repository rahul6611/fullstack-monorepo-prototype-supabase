export interface MusicType {
  typeId: string;
  typeLabel: string;
}

export interface MusicSubStyle {
  subStyleId: string;
  subStyleLabel: string;
  types: MusicType[];
}

export interface MusicStyle {
  styleId: string;
  styleLabel: string;
  subStyles: MusicSubStyle[];
}

export interface MusicStylesData {
  stylesOfMusic: MusicStyle[];
}

export const musicStylesConfig: MusicStylesData = {
  stylesOfMusic: [
    {
      styleId: "hindustani",
      styleLabel: "Hindustani",
      subStyles: [
        {
          subStyleId: "vocal_hindustani",
          subStyleLabel: "Vocal (Hindustani)",
          types: [
            { typeId: "khayal", typeLabel: "Khayal" },
            { typeId: "dhrupad", typeLabel: "Dhrupad" },
            { typeId: "thumri_dadra", typeLabel: "Thumri & Dadra" },
            { typeId: "rabindrasangeet", typeLabel: "Rabindra Sangeet" }
          ]
        },
        {
          subStyleId: "melody_instrument_hindustani",
          subStyleLabel: "Melody Instrument (Hindustani)",
          types: [
            { typeId: "sitar", typeLabel: "Sitar" },
            { typeId: "surbahar", typeLabel: "Surbahar" },
            { typeId: "rudraveena", typeLabel: "Rudra Veena" },
            { typeId: "sarod", typeLabel: "Sarod" },
            { typeId: "santoor", typeLabel: "Santoor" },
            { typeId: "bansuri", typeLabel: "Bansuri / Flute" },
            { typeId: "shehnai", typeLabel: "Shehnai" },
            { typeId: "dilruba", typeLabel: "Dilruba" },
            { typeId: "sarangi", typeLabel: "Sarangi" },
            { typeId: "esraj", typeLabel: "Esraj" },
            { typeId: "harmonium", typeLabel: "Harmonium" }
          ]
        },
        {
          subStyleId: "percussion_instrument_hindustani",
          subStyleLabel: "Percussion Instrument (Hindustani)",
          types: [
            { typeId: "tabla", typeLabel: "Tabla" },
            { typeId: "pakhawaj", typeLabel: "Pakhawaj" }
          ]
        }
      ]
    },
    {
      styleId: "carnatic",
      styleLabel: "Carnatic",
      subStyles: [
        {
          subStyleId: "vocal_carnatic",
          subStyleLabel: "Vocal (Carnatic)",
          types: [
            { typeId: "carnatic_vocal", typeLabel: "Carnatic Vocal" }
          ]
        },
        {
          subStyleId: "melody_instrument_carnatic",
          subStyleLabel: "Melody Instrument (Carnatic)",
          types: [
            { typeId: "saraswati_veena", typeLabel: "Saraswati Veena" },
            { typeId: "carnatic_violin", typeLabel: "Carnatic Violin" },
            { typeId: "saxophone", typeLabel: "Saxophone" }
          ]
        },
        {
          subStyleId: "percussion_instrument_carnatic",
          subStyleLabel: "Percussion Instrument (Carnatic)",
          types: [
            { typeId: "mridangam", typeLabel: "Mridangam" },
            { typeId: "kanjira", typeLabel: "Kanjira" },
            { typeId: "ghatam", typeLabel: "Ghatam" },
            { typeId: "konnakol", typeLabel: "Konnakol" },
            { typeId: "thavil", typeLabel: "Thavil" }
          ]
        }
      ]
    },
    {
      styleId: "western",
      styleLabel: "Western",
      subStyles: [
        {
          subStyleId: "melody_instrument_western",
          subStyleLabel: "Melody Instrument (Western)",
          types: [
            { typeId: "western_violin", typeLabel: "Western Violin" },
            { typeId: "classical_piano", typeLabel: "Classical Piano" },
            { typeId: "blues_jazz_piano", typeLabel: "Blues/Jazz Piano" },
            { typeId: "cello", typeLabel: "Cello" },
            { typeId: "guitar", typeLabel: "Guitar" }
          ]
        }
      ]
    }
  ]
};

