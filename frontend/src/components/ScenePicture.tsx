import type { PatientKind } from '../scenarios';
import danielImg from '../assets/patients/daniel-tan.png';
import rachelImg from '../assets/patients/rachel-lim.png';
import meiImg from '../assets/patients/mei-xuan.png';
import ahmadImg from '../assets/patients/mr-ahmad-bin-yusof.png';
import faridImg from '../assets/patients/farid-rahman.png';

const BY_KIND: Record<PatientKind, { src: string; alt: string }> = {
  adult_male: { src: danielImg, alt: 'Daniel Tan' },
  adult_female: { src: rachelImg, alt: 'Rachel Lim' },
  child_female: { src: meiImg, alt: 'Mei Xuan' },
  elderly_male: { src: ahmadImg, alt: 'Mr Ahmad bin Yusof' },
  forensic_male: { src: faridImg, alt: 'Farid Rahman' },
};

export const ScenePicture = ({ kind = 'adult_male' as PatientKind }: { kind?: PatientKind }) => {
  const img = BY_KIND[kind] || BY_KIND.adult_male;
  return <img src={img.src} alt={img.alt} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6, border: '1px solid #d6dbd4' }} />;
};
