import { TelaDocumentoLegal } from '@/components/documento-legal';
import { TERMOS_DE_USO } from '@/constants/legal';

export default function Termos() {
  return <TelaDocumentoLegal documento={TERMOS_DE_USO} />;
}
