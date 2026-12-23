import danielImg from '../assets/patients/daniel-tan.png';
import rachelImg from '../assets/patients/rachel-lim.png';
import meiImg from '../assets/patients/mei-xuan.png';
import ahmadImg from '../assets/patients/mr-ahmad-bin-yusof.png';
import faridImg from '../assets/patients/farid-rahman.png';
import sitiImg from '../assets/patients/mdm-siti.png';
import jasonImg from '../assets/patients/jason-lee.png';
import norainiImg from '../assets/patients/noraini-hassan.png';
import weimingImg from '../assets/patients/tan-wei-ming.png';

const BY_CASE: Record<string, { src: string; alt: string }> = {
  daniel: { src: danielImg, alt: 'Daniel Tan' },
  rachel: { src: rachelImg, alt: 'Rachel Lim' },
  mei: { src: meiImg, alt: 'Mei Xuan' },
  ahmad: { src: ahmadImg, alt: 'Mr Ahmad bin Yusof' },
  farid: { src: faridImg, alt: 'Farid Rahman' },
  siti: { src: sitiImg, alt: 'Mdm Siti' },
  'formal-jason': { src: jasonImg, alt: 'Mr Jason Lee' },
  'formal-noraini': { src: norainiImg, alt: 'Mdm Noraini binte Hassan' },
  'formal-weiming': { src: weimingImg, alt: 'Mr Tan Wei Ming' },
};

export const PatientPortrait = ({ caseId = 'siti' }: { caseId?: string }) => {
  const c = BY_CASE[caseId];
  if (!c) {
    // Assessment-only patients have no photo; show a neutral panel rather than another patient's photo.
    return (
      <figure style={{ margin: 0 }}>
        <div style={{ aspectRatio: '4 / 3', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 20, boxSizing: 'border-box', background: '#eef1ec', border: '1px solid #d6dbd4', borderRadius: 6, color: '#55605a', fontSize: 14, lineHeight: 1.5 }}>
          No photo for this patient. Base your appearance and behaviour findings on the setting and the observations in the interview.
        </div>
      </figure>
    );
  }
  return (
    <figure style={{ margin: 0 }}>
      <img src={c.src} alt={c.alt} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6, border: '1px solid #d6dbd4' }} />
      <figcaption style={{ fontSize: 13, color: '#55605a', marginTop: 6 }}>On admission. Use what you observe in your appearance and behaviour findings.</figcaption>
    </figure>
  );
};
