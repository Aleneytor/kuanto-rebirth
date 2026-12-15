/** Ruta de fuentes de datos (deep links); delega en el componente modal compartido. */
import { router } from 'expo-router';
import SourcesModal from '../components/SourcesModal';

export { SourcesModal };

export default function SourcesScreen() {
  return <SourcesModal visible onClose={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />;
}
