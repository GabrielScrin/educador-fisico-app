import { TelaDocumentoLegal } from '@/components/documento-legal';
import { POLITICA_PRIVACIDADE } from '@/constants/legal';

export default function Privacidade() {
  return <TelaDocumentoLegal documento={POLITICA_PRIVACIDADE} />;
}
