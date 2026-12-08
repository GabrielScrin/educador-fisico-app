import { File } from 'expo-file-system';
import { Platform } from 'react-native';

// Abre o seletor de arquivos e devolve o conteúdo em texto; null se a pessoa desistiu.
// Na web o expo-file-system não tem seletor, então usa o do próprio navegador.
export async function escolherArquivoDeTexto(): Promise<string | null> {
  if (Platform.OS !== 'web') {
    const escolha = await File.pickFileAsync({ mimeTypes: ['text/csv', 'text/comma-separated-values', 'text/plain'] });
    return escolha.canceled ? null : escolha.result.text();
  }
  return new Promise((resolve) => {
    const campo = document.createElement('input');
    campo.type = 'file';
    campo.accept = '.csv,text/csv';
    campo.onchange = () => resolve(campo.files?.[0]?.text() ?? null);
    campo.oncancel = () => resolve(null);
    campo.click();
  });
}
